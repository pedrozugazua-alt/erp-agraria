"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { gate } from "@/lib/auth/gate"
import { editarModulo, SUPERROLES } from "@/lib/permisos"
import { PANOL_ADMIN_POR_DEFECTO } from "@/lib/nav"
import type { CategoriaPanol } from "@/lib/queries/panol"

type R = { error?: string }
const listo = (): R => { revalidatePath("/panol"); return {} }
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
const SIN_PERMISO = { error: "Solo los pañoleros, jefes de área y dirección administran el pañol" }
const SOLO_PANOLERO = { error: "Los pedidos los responde el pañolero" }
/** La migración 20261216 todavía no se corrió (falta una columna nueva). */
const faltaColumna = (e: { message?: string } | null) => !!e?.message && /column|schema cache/i.test(e.message)

/** Contexto: sesión, escuela y si administra el pañol (matriz de Permisos, módulo "panol"). */
async function ctx() {
  const g = await gate("panol")
  const sb = await createClient()
  const admin = editarModulo("panol", g.rol, g.permisos, PANOL_ADMIN_POR_DEFECTO)
  const nombre = g.session.profile ? `${g.session.profile.apellido}, ${g.session.profile.nombre}` : g.session.user.email ?? "—"
  // Los pedidos los gestiona solo el pañolero (y dirección)
  const gestionaPedidos = g.rol === "panolero" || SUPERROLES.includes(g.rol)
  return { sb, escuelaId: g.escuelaId, userId: g.session.user.id, admin, gestionaPedidos, puedeVer: g.puedeVer, nombre }
}
const fechaHora = (f: string | null | undefined) => {
  if (!f) return new Date().toISOString()
  if (f > hoy()) return null
  // Una fecha de hoy conserva la hora actual; una pasada va al mediodía
  return f === hoy() ? new Date().toISOString() : `${f}T12:00:00-03:00`
}

// ── Ítems ───────────────────────────────────────────────────────────────
export async function guardarItemPanol(i: {
  id?: string | null; nombre: string; categoria: CategoriaPanol; unidad: string; estado: string | null
  stockMinimo: number | null; ubicacion: string; observaciones: string; cantidadInicial: number | null
  panol?: 1 | 2
}): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  if (!i.nombre.trim()) return { error: "Poné el nombre" }
  const datos = {
    nombre: i.nombre.trim(), categoria: i.categoria, unidad: i.unidad.trim() || "unidades",
    retornable: i.categoria === "herramienta", estado: i.categoria === "herramienta" ? i.estado : null,
    stock_minimo: i.stockMinimo, ubicacion: i.ubicacion.trim() || null, observaciones: i.observaciones.trim() || null,
  }
  const conPanol = i.panol ? { ...datos, panol: i.panol } : datos
  if (i.id) {
    let { error } = await c.sb.from("panol_items").update(conPanol).eq("id", i.id).eq("escuela_id", c.escuelaId)
    if (faltaColumna(error)) ({ error } = await c.sb.from("panol_items").update(datos).eq("id", i.id).eq("escuela_id", c.escuelaId))
    return error ? { error: error.message } : listo()
  }
  let { data, error } = await c.sb.from("panol_items").insert({ ...conPanol, escuela_id: c.escuelaId }).select("id").single()
  if (faltaColumna(error)) ({ data, error } = await c.sb.from("panol_items").insert({ ...datos, escuela_id: c.escuelaId }).select("id").single())
  if (!data) return { error: error?.message ?? "No se pudo guardar" }
  if (error) return { error: error.message }
  if (i.cantidadInicial && i.cantidadInicial > 0) {
    await c.sb.from("panol_movimientos").insert({ escuela_id: c.escuelaId, item_id: data.id, tipo: "alta", cantidad: i.cantidadInicial, observaciones: "Alta en el pañol", registrado_por: c.userId })
  }
  return listo()
}

export async function bajaItemPanol(id: string, motivo: string, reactivar = false): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  const { error } = await c.sb.from("panol_items")
    .update(reactivar ? { activo: true, fecha_baja: null, motivo_baja: null } : { activo: false, fecha_baja: hoy(), motivo_baja: motivo.trim() || null })
    .eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo()
}

/** Ajuste de inventario: deja el disponible en el número contado. */
export async function ajustarItemPanol(id: string, contado: number, disponibleActual: number, motivo: string): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  if (!(contado >= 0)) return { error: "Poné cuánto hay" }
  const delta = Math.round((contado - disponibleActual) * 1000) / 1000
  if (delta === 0) return listo()
  const { error } = await c.sb.from("panol_movimientos").insert({ escuela_id: c.escuelaId, item_id: id, tipo: "ajuste", cantidad: delta, observaciones: motivo.trim() || "Ajuste por conteo", registrado_por: c.userId })
  return error ? { error: error.message } : listo()
}

// ── Retiros y devoluciones ──────────────────────────────────────────────
export async function registrarRetiro(i: {
  persona: string; personaUserId: string | null; entornoId: string | null; fecha: string
  lineas: { itemId: string; cantidad: number }[]; observaciones: string; pedidoId?: string | null
  /** Destino que no es un entorno: Edificio principal, Cocina, Residencias… */
  destino?: string | null
}): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  if (!i.persona.trim()) return { error: "Poné quién retira" }
  const fecha = fechaHora(i.fecha); if (!fecha) return { error: "La fecha no puede ser futura" }
  const lineas = i.lineas.filter((l) => l.itemId && l.cantidad > 0)
  if (!lineas.length) return { error: "Elegí qué se retira y cuánto" }
  const filas = (conDestino: boolean) => lineas.map((l) => ({
    escuela_id: c.escuelaId, item_id: l.itemId, tipo: "retiro", cantidad: l.cantidad, fecha,
    persona: i.persona.trim(), persona_user_id: i.personaUserId, entorno_id: i.entornoId,
    ...(conDestino ? { destino: i.destino || null } : {}),
    // Sin la columna nueva, el destino queda escrito en las observaciones
    observaciones: (conDestino || !i.destino ? i.observaciones.trim() : [`Para ${i.destino}`, i.observaciones.trim()].filter(Boolean).join(" · ")) || null,
    pedido_id: i.pedidoId ?? null, registrado_por: c.userId,
  }))
  let { error } = await c.sb.from("panol_movimientos").insert(filas(true))
  if (faltaColumna(error)) ({ error } = await c.sb.from("panol_movimientos").insert(filas(false)))
  return error ? { error: error.message } : listo()
}

export async function registrarDevolucion(i: { retiroId: string; cantidad: number; estado: string | null; fecha: string; observaciones: string }): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  const fecha = fechaHora(i.fecha); if (!fecha) return { error: "La fecha no puede ser futura" }
  const { data: ret } = await c.sb.from("panol_movimientos").select("item_id, cantidad, persona").eq("id", i.retiroId).eq("tipo", "retiro").maybeSingle()
  const r = ret as { item_id: string; cantidad: number; persona: string | null } | null
  if (!r) return { error: "No se encontró el retiro" }
  const { data: devs } = await c.sb.from("panol_movimientos").select("cantidad").eq("retiro_id", i.retiroId)
  const falta = Number(r.cantidad) - ((devs ?? []) as { cantidad: number }[]).reduce((s, d) => s + Number(d.cantidad), 0)
  if (!(i.cantidad > 0) || i.cantidad > falta + 0.0001) return { error: `Quedan ${falta} por devolver` }
  const { error } = await c.sb.from("panol_movimientos").insert({
    escuela_id: c.escuelaId, item_id: r.item_id, tipo: "devolucion", cantidad: i.cantidad, fecha, persona: r.persona,
    retiro_id: i.retiroId, estado_devolucion: i.estado, observaciones: i.observaciones.trim() || null, registrado_por: c.userId,
  })
  if (error) return { error: error.message }
  if (i.estado) await c.sb.from("panol_items").update({ estado: i.estado }).eq("id", r.item_id)
  return listo()
}

/** Deshacer un movimiento (un retiro se lleva también sus devoluciones). */
export async function borrarMovimientoPanol(id: string): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  const { error } = await c.sb.from("panol_movimientos").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo()
}

// ── Compras ─────────────────────────────────────────────────────────────
export async function registrarCompraPanol(i: {
  fecha: string; proveedor: string; medioPago: string; enCaja: boolean
  lineas: { itemId: string | null; nombreNuevo: string; categoria: CategoriaPanol; unidad: string; cantidad: number; precio: number | null }[]
}): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  if (!i.fecha || i.fecha > hoy()) return { error: "Revisá la fecha (no puede ser futura)" }
  const lineas = i.lineas.filter((l) => (l.itemId || l.nombreNuevo.trim()) && l.cantidad > 0)
  if (!lineas.length) return { error: "Agregá lo que se compró" }

  // Ítems nuevos se dan de alta en el momento
  const resueltas: (typeof lineas[number] & { id: string; nombre: string })[] = []
  for (const l of lineas) {
    if (l.itemId) {
      const { data } = await c.sb.from("panol_items").select("nombre").eq("id", l.itemId).maybeSingle()
      resueltas.push({ ...l, id: l.itemId, nombre: (data as { nombre: string } | null)?.nombre ?? "Insumo" })
    } else {
      const { data, error } = await c.sb.from("panol_items").insert({
        escuela_id: c.escuelaId, nombre: l.nombreNuevo.trim(), categoria: l.categoria, unidad: l.unidad || "unidades",
        retornable: l.categoria === "herramienta", estado: l.categoria === "herramienta" ? "muy_bueno" : null,
      }).select("id").single()
      if (error) return { error: error.message }
      resueltas.push({ ...l, id: data.id, nombre: l.nombreNuevo.trim() })
    }
  }

  let cajaId: string | null = null
  const total = resueltas.reduce((s, l) => s + l.cantidad * (l.precio ?? 0), 0)
  if (i.enCaja && total > 0) {
    const { data: mov, error } = await c.sb.from("caja_movimientos").insert({
      escuela_id: c.escuelaId, tipo: "compra", fecha: i.fecha, contraparte_tipo: "proveedor", contraparte_nombre: i.proveedor.trim() || null,
      medio_pago: i.medioPago || "efectivo", estado: "pagado", subtotal: total, total, observaciones: "Compra del pañol", registrado_por: c.userId,
    }).select("id").single()
    if (error) return { error: `No se pudo anotar en la caja: ${error.message}` }
    cajaId = mov.id
    await c.sb.from("caja_items").insert(resueltas.map((l) => ({ movimiento_id: mov.id, concepto: l.nombre, cantidad: l.cantidad, precio_unitario: l.precio ?? 0, subtotal: l.cantidad * (l.precio ?? 0) })))
  }
  const { error } = await c.sb.from("panol_movimientos").insert(resueltas.map((l) => ({
    escuela_id: c.escuelaId, item_id: l.id, tipo: "compra", cantidad: l.cantidad, fecha: fechaHora(i.fecha), precio_unitario: l.precio,
    proveedor: i.proveedor.trim() || null, caja_movimiento_id: cajaId, registrado_por: c.userId,
  })))
  if (error) return { error: error.message }
  revalidatePath("/cooperadora")
  return listo()
}

// ── Pedidos ─────────────────────────────────────────────────────────────
export async function crearPedidoPanol(i: { entornoId: string | null; fechaNecesaria: string | null; motivo: string; lineas: { itemId: string | null; descripcion: string; cantidad: number; unidad: string | null }[] }): Promise<R> {
  const c = await ctx(); if (!c.puedeVer) return { error: "No tenés acceso al pañol" }
  const lineas = i.lineas.filter((l) => l.descripcion.trim() && l.cantidad > 0)
  if (!lineas.length) return { error: "Agregá qué necesitás" }
  const { data, error } = await c.sb.from("panol_pedidos").insert({
    escuela_id: c.escuelaId, solicitante_id: c.userId, solicitante_nombre: c.nombre, entorno_id: i.entornoId,
    fecha_necesaria: i.fechaNecesaria || null, motivo: i.motivo.trim() || null,
  }).select("id").single()
  if (error) return { error: error.message }
  const { error: e2 } = await c.sb.from("panol_pedido_items").insert(lineas.map((l) => ({ escuela_id: c.escuelaId, pedido_id: data.id, item_id: l.itemId, descripcion: l.descripcion.trim(), cantidad: l.cantidad, unidad: l.unidad })))
  return e2 ? { error: e2.message } : listo()
}

export async function resolverPedidoPanol(id: string, estado: "aprobado" | "rechazado" | "pendiente", respuesta: string): Promise<R> {
  const c = await ctx(); if (!c.gestionaPedidos) return SOLO_PANOLERO
  const { error } = await c.sb.from("panol_pedidos").update({ estado, respuesta: respuesta.trim() || null, resuelto_por: c.userId, resuelto_at: new Date().toISOString() }).eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo()
}

/** Entregar: lo que está en el inventario sale como retiro a nombre de quien lo pidió. */
export async function entregarPedidoPanol(id: string): Promise<R> {
  const c = await ctx(); if (!c.gestionaPedidos) return SOLO_PANOLERO
  const { data } = await c.sb.from("panol_pedidos").select("solicitante_id, solicitante_nombre, entorno_id, estado, panol_pedido_items(item_id, cantidad)").eq("id", id).maybeSingle()
  const p = data as { solicitante_id: string | null; solicitante_nombre: string | null; entorno_id: string | null; estado: string; panol_pedido_items: { item_id: string | null; cantidad: number }[] } | null
  if (!p) return { error: "No se encontró el pedido" }
  if (p.estado === "entregado") return { error: "Ya estaba entregado" }
  const conItem = p.panol_pedido_items.filter((x) => x.item_id)
  if (conItem.length) {
    const r = await registrarRetiro({
      persona: p.solicitante_nombre ?? "—", personaUserId: p.solicitante_id, entornoId: p.entorno_id, fecha: hoy(),
      lineas: conItem.map((x) => ({ itemId: x.item_id!, cantidad: Number(x.cantidad) })), observaciones: "Entrega de pedido", pedidoId: id,
    })
    if (r.error) return r
  }
  const { error } = await c.sb.from("panol_pedidos").update({ estado: "entregado", resuelto_por: c.userId, resuelto_at: new Date().toISOString() }).eq("id", id)
  return error ? { error: error.message } : listo()
}

/** Quien pidió puede cancelar su pedido mientras está pendiente. */
export async function cancelarPedidoPanol(id: string): Promise<R> {
  const c = await ctx()
  const { data } = await c.sb.from("panol_pedidos").select("solicitante_id, estado").eq("id", id).maybeSingle()
  const p = data as { solicitante_id: string | null; estado: string } | null
  if (!p) return { error: "No se encontró el pedido" }
  if (!c.gestionaPedidos && (p.solicitante_id !== c.userId || p.estado !== "pendiente")) return { error: "Solo se puede cancelar un pedido propio que siga pendiente" }
  const { error } = await c.sb.from("panol_pedidos").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo()
}

// ── Responsables de cada pañol ──────────────────────────────────────────
export async function agregarResponsablePanol(panol: 1 | 2, userId: string): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  if (!userId) return { error: "Elegí una persona" }
  const { error } = await c.sb.from("panol_responsables").insert({ escuela_id: c.escuelaId, panol, user_id: userId })
  if (faltaColumna(error) || error?.message?.includes("panol_responsables")) return { error: "Falta correr el SQL 20261216_panol_dos_y_responsables.sql en Supabase" }
  if (error?.code === "23505") return { error: "Ya es responsable de ese pañol" }
  return error ? { error: error.message } : listo()
}

export async function quitarResponsablePanol(id: string): Promise<R> {
  const c = await ctx(); if (!c.admin) return SIN_PERMISO
  const { error } = await c.sb.from("panol_responsables").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo()
}
