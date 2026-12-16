import { createClient } from "@/lib/supabase/server"

export interface RecetaInsumo {
  id: string
  insumo_nombre: string
  producto_id: string | null
  cantidad: number
  unidad: string
}

export interface Receta {
  id: string
  nombre: string
  producto_resultante: string
  unidad_resultante: string
  rinde: number
  observaciones: string | null
  activa: boolean
  insumos: RecetaInsumo[]
}

export interface ElaboracionInsumo {
  id: string
  insumo_nombre: string
  producto_id: string | null
  cantidad: number
  unidad: string
  costo: number | null
}

export interface Elaboracion {
  id: string
  fecha: string
  receta_id: string | null
  producto_resultante: string
  unidad: string
  cantidad_producida: number
  costo_total: number | null
  observaciones: string | null
  insumos: ElaboracionInsumo[]
}

export interface CompraInsumo {
  id: string
  fecha: string
  contraparte_nombre: string | null
  total: number
  medio_pago: string | null
  estado: string | null
  observaciones: string | null
  items: { concepto: string; cantidad: number; precio_unitario: number; subtotal: number; producto_id: string | null; unidad: string | null }[]
}

export async function getRecetas(entornoId: string): Promise<Receta[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("industria_recetas")
    .select("*, industria_receta_insumos(id, insumo_nombre, producto_id, cantidad, unidad)")
    .eq("entorno_id", entornoId)
    .order("nombre")
  return (data ?? []).map((r) => ({
    id: r.id,
    nombre: r.nombre,
    producto_resultante: r.producto_resultante,
    unidad_resultante: r.unidad_resultante,
    rinde: Number(r.rinde),
    observaciones: r.observaciones,
    activa: r.activa ?? true,
    insumos: ((r.industria_receta_insumos as RecetaInsumo[]) ?? []).map((i) => ({
      id: i.id, insumo_nombre: i.insumo_nombre, producto_id: i.producto_id,
      cantidad: Number(i.cantidad), unidad: i.unidad,
    })),
  }))
}

export async function getElaboraciones(entornoId: string, cicloId: string): Promise<Elaboracion[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("industria_elaboraciones")
    .select("*, industria_elaboracion_insumos(id, insumo_nombre, producto_id, cantidad, unidad, costo)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })
  return (data ?? []).map((e) => ({
    id: e.id,
    fecha: e.fecha,
    receta_id: e.receta_id,
    producto_resultante: e.producto_resultante,
    unidad: e.unidad,
    cantidad_producida: Number(e.cantidad_producida),
    costo_total: e.costo_total != null ? Number(e.costo_total) : null,
    observaciones: e.observaciones,
    insumos: ((e.industria_elaboracion_insumos as ElaboracionInsumo[]) ?? []).map((i) => ({
      id: i.id, insumo_nombre: i.insumo_nombre, producto_id: i.producto_id,
      cantidad: Number(i.cantidad), unidad: i.unidad, costo: i.costo != null ? Number(i.costo) : null,
    })),
  }))
}

/** Compras de insumos = movimientos de caja (compra/gasto) imputados a este entorno. */
export async function getComprasInsumos(escuelaId: string, entornoId: string): Promise<CompraInsumo[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_movimientos")
    .select("id, fecha, contraparte_nombre, total, medio_pago, estado, tipo, observaciones, caja_items(concepto, cantidad, precio_unitario, subtotal, producto_id, productos(unidad_medida))")
    .eq("escuela_id", escuelaId)
    .eq("entorno_id", entornoId)
    .in("tipo", ["compra", "gasto"])
    .order("fecha", { ascending: false })
  return (data ?? []).map((m) => ({
    id: m.id,
    fecha: m.fecha,
    contraparte_nombre: m.contraparte_nombre,
    total: Number(m.total) || 0,
    medio_pago: m.medio_pago,
    estado: m.estado,
    observaciones: m.observaciones ?? null,
    items: ((m.caja_items as unknown as (CompraInsumo["items"][number] & { productos: { unidad_medida: string | null } | null })[]) ?? []).map((i) => ({
      concepto: i.concepto, cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario), subtotal: Number(i.subtotal),
      producto_id: i.producto_id ?? null, unidad: i.productos?.unidad_medida ?? null,
    })),
  }))
}

/**
 * Último precio de compra por producto (de las compras de insumos en la caja).
 * Sirve para costear cada elaboración: frascos, tapas, azúcar, etiquetas…
 */
export async function getPreciosInsumos(escuelaId: string): Promise<Record<string, number>> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_items")
    .select("producto_id, precio_unitario, caja_movimientos!inner(fecha, escuela_id, tipo, estado)")
    .not("producto_id", "is", null)
    .eq("caja_movimientos.escuela_id", escuelaId)
    .in("caja_movimientos.tipo", ["compra", "gasto"])
    .neq("caja_movimientos.estado", "anulado")
  type Fila = { producto_id: string; precio_unitario: number; caja_movimientos: { fecha: string } | null }
  const ultimo = new Map<string, { fecha: string; precio: number }>()
  for (const f of (data ?? []) as unknown as Fila[]) {
    const fecha = f.caja_movimientos?.fecha ?? ""
    const prev = ultimo.get(f.producto_id)
    if (Number(f.precio_unitario) > 0 && (!prev || fecha > prev.fecha)) ultimo.set(f.producto_id, { fecha, precio: Number(f.precio_unitario) })
  }
  return Object.fromEntries([...ultimo].map(([id, v]) => [id, v.precio]))
}
