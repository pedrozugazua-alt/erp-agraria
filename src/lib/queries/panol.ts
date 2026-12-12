import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { createAdminClient } from "@/lib/supabase/admin"

// Pañol: herramientas, insumos, limpieza y combustible. El stock no se guarda:
// sale de sumar los movimientos (alta, compra, devolución, ajuste − retiro, baja).
// Al combustible además se le restan las cargas a vehículos (Flota) desde que
// se dio de alta en el pañol.

export type CategoriaPanol = "herramienta" | "insumo" | "limpieza" | "combustible"

export interface ItemPanol {
  id: string
  nombre: string
  categoria: CategoriaPanol
  unidad: string
  retornable: boolean
  estado: string | null
  stockMinimo: number | null
  ubicacion: string | null
  activo: boolean
  motivoBaja: string | null
  observaciones: string | null
  /** Disponible en el pañol ahora. */
  disponible: number
  /** Retirado y sin devolver (solo retornables). */
  prestado: number
  /** Último precio de compra. */
  precio: number | null
}

export interface MovPanol {
  id: string
  itemId: string
  itemNombre: string
  unidad: string
  fecha: string
  tipo: "alta" | "compra" | "retiro" | "devolucion" | "ajuste" | "baja"
  cantidad: number
  persona: string | null
  entornoNombre: string | null
  retiroId: string | null
  estadoDevolucion: string | null
  precio: number | null
  proveedor: string | null
  observaciones: string | null
  /** Retiro de algo retornable: cuánto falta devolver. */
  pendiente: number
}

export interface PedidoPanol {
  id: string
  solicitanteId: string | null
  solicitante: string
  entornoNombre: string | null
  entornoId: string | null
  fechaNecesaria: string | null
  motivo: string | null
  estado: "pendiente" | "aprobado" | "rechazado" | "entregado"
  respuesta: string | null
  creado: string
  items: { itemId: string | null; descripcion: string; cantidad: number; unidad: string | null }[]
}

export interface PanolData {
  /** false = falta correr supabase/migrations/20261201_panol.sql */
  listo: boolean
  items: ItemPanol[]
  movimientos: MovPanol[]
  pedidos: PedidoPanol[]
  entornos: { id: string; nombre: string }[]
  personas: { id: string; nombre: string }[]
}

const SUMA: Record<string, number> = { alta: 1, compra: 1, devolucion: 1, ajuste: 1, retiro: -1, baja: -1 }

export async function getPanol(escuelaId: string): Promise<PanolData> {
  const sb = await createClient()
  const vacio: PanolData = { listo: false, items: [], movimientos: [], pedidos: [], entornos: [], personas: [] }
  const it = await sb.from("panol_items").select("*").eq("escuela_id", escuelaId).order("nombre")
  if (it.error) return vacio

  type RawMov = {
    id: string; item_id: string; fecha: string; tipo: MovPanol["tipo"]; cantidad: number; persona: string | null
    entorno_id: string | null; retiro_id: string | null; estado_devolucion: string | null; precio_unitario: number | null
    proveedor: string | null; observaciones: string | null
  }
  const [movs, ped, ent, cargas, roles] = await Promise.all([
    fetchAll<RawMov>((a, b) => sb.from("panol_movimientos").select("id, item_id, fecha, tipo, cantidad, persona, entorno_id, retiro_id, estado_devolucion, precio_unitario, proveedor, observaciones").eq("escuela_id", escuelaId).order("fecha", { ascending: false }).range(a, b)),
    sb.from("panol_pedidos").select("*, panol_pedido_items(item_id, descripcion, cantidad, unidad)").eq("escuela_id", escuelaId).order("created_at", { ascending: false }).limit(300),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).order("nombre"),
    fetchAll<{ fecha: string; tipo: string; litros: number }>((a, b) => sb.from("combustible_cargas").select("fecha, tipo, litros").eq("escuela_id", escuelaId).range(a, b)),
    // Con el cliente del usuario RLS solo devuelve su propio perfil: la lista de
    // personas que pueden retirar se arma con el cliente de servicio, por escuela.
    createAdminClient().from("user_roles").select("user_id, profiles(nombre, apellido)").eq("escuela_id", escuelaId).eq("activo", true),
  ])

  type RawItem = {
    id: string; nombre: string; categoria: CategoriaPanol; unidad: string; retornable: boolean; estado: string | null
    stock_minimo: number | null; ubicacion: string | null; activo: boolean; motivo_baja: string | null; observaciones: string | null; created_at: string
  }
  const rawItems = (it.data ?? []) as RawItem[]
  const porItem = new Map(rawItems.map((i) => [i.id, i]))
  const nombreEntorno = new Map(((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => [e.id, e.nombre]))

  // Saldo, préstamos y último precio por ítem
  const saldo = new Map<string, number>()
  const devueltoPorRetiro = new Map<string, number>()
  const precio = new Map<string, { fecha: string; p: number }>()
  for (const m of movs) {
    saldo.set(m.item_id, (saldo.get(m.item_id) ?? 0) + (SUMA[m.tipo] ?? 0) * Number(m.cantidad))
    if (m.tipo === "devolucion" && m.retiro_id) devueltoPorRetiro.set(m.retiro_id, (devueltoPorRetiro.get(m.retiro_id) ?? 0) + Number(m.cantidad))
    if (m.tipo === "compra" && m.precio_unitario != null) {
      const prev = precio.get(m.item_id)
      if (!prev || m.fecha > prev.fecha) precio.set(m.item_id, { fecha: m.fecha, p: Number(m.precio_unitario) })
    }
  }
  const prestado = new Map<string, number>()
  const movimientos: MovPanol[] = movs.map((m) => {
    const item = porItem.get(m.item_id)
    const pendiente = m.tipo === "retiro" && item?.retornable ? Math.max(0, Number(m.cantidad) - (devueltoPorRetiro.get(m.id) ?? 0)) : 0
    if (pendiente > 0) prestado.set(m.item_id, (prestado.get(m.item_id) ?? 0) + pendiente)
    return {
      id: m.id, itemId: m.item_id, itemNombre: item?.nombre ?? "—", unidad: item?.unidad ?? "", fecha: m.fecha, tipo: m.tipo,
      cantidad: Number(m.cantidad), persona: m.persona, entornoNombre: m.entorno_id ? nombreEntorno.get(m.entorno_id) ?? null : null,
      retiroId: m.retiro_id, estadoDevolucion: m.estado_devolucion, precio: m.precio_unitario != null ? Number(m.precio_unitario) : null,
      proveedor: m.proveedor, observaciones: m.observaciones, pendiente,
    }
  })

  // Combustible: lo cargado a vehículos sale del pañol (desde el alta del ítem)
  const tipoCombustible = (nombre: string) => { const n = nombre.toLowerCase(); return n.includes("gasoil") || n.includes("diesel") ? "gasoil" : n.includes("nafta") ? "nafta" : null }
  const items: ItemPanol[] = rawItems.map((i) => {
    let disponible = saldo.get(i.id) ?? 0
    const tc = i.categoria === "combustible" ? tipoCombustible(i.nombre) : null
    if (tc) {
      const desde = i.created_at.slice(0, 10)
      disponible -= cargas.filter((c) => c.tipo === tc && c.fecha >= desde).reduce((s, c) => s + Number(c.litros), 0)
    }
    return {
      id: i.id, nombre: i.nombre, categoria: i.categoria, unidad: i.unidad, retornable: i.retornable, estado: i.estado,
      stockMinimo: i.stock_minimo != null ? Number(i.stock_minimo) : null, ubicacion: i.ubicacion, activo: i.activo,
      motivoBaja: i.motivo_baja, observaciones: i.observaciones,
      disponible: Math.round(disponible * 1000) / 1000, prestado: prestado.get(i.id) ?? 0, precio: precio.get(i.id)?.p ?? null,
    }
  })

  type RawPed = {
    id: string; solicitante_id: string | null; solicitante_nombre: string | null; entorno_id: string | null; fecha_necesaria: string | null
    motivo: string | null; estado: PedidoPanol["estado"]; respuesta: string | null; created_at: string
    panol_pedido_items: { item_id: string | null; descripcion: string; cantidad: number; unidad: string | null }[]
  }
  const pedidos: PedidoPanol[] = ((ped.data ?? []) as RawPed[]).map((p) => ({
    id: p.id, solicitanteId: p.solicitante_id, solicitante: p.solicitante_nombre ?? "—", entornoId: p.entorno_id,
    entornoNombre: p.entorno_id ? nombreEntorno.get(p.entorno_id) ?? null : null, fechaNecesaria: p.fecha_necesaria,
    motivo: p.motivo, estado: p.estado, respuesta: p.respuesta, creado: p.created_at,
    items: (p.panol_pedido_items ?? []).map((x) => ({ itemId: x.item_id, descripcion: x.descripcion, cantidad: Number(x.cantidad), unidad: x.unidad })),
  }))

  const personas = [...new Map(((roles.data ?? []) as unknown as { user_id: string; profiles: { nombre: string; apellido: string } | null }[])
    .filter((r) => r.profiles).map((r) => [r.user_id, { id: r.user_id, nombre: `${r.profiles!.apellido}, ${r.profiles!.nombre}` }])).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  return { listo: true, items, movimientos, pedidos, entornos: (ent.data ?? []) as { id: string; nombre: string }[], personas }
}
