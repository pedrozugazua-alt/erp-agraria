"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { gate, puedeEditarEntorno } from "@/lib/auth/gate"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import type { LineaDestino } from "@/lib/carga-diaria-config"
import type { VarianteHuerta } from "@/lib/huerta-variante"

// Eventos de la Huerta / Vivero / Monte frutal, con deshacer.
type R = { error?: string }
type SB = Awaited<ReturnType<typeof createClient>>

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
const fechaMal = (f: string) => (!f ? "Elegí el día" : f > hoy() ? "La fecha no puede ser futura" : null)
const listo = (entornoId: string): R => { revalidatePath(`/entornos/${entornoId}`); revalidatePath("/salidas"); return {} }
const cap = (s: string) => s.trim().charAt(0).toUpperCase() + s.trim().slice(1)

async function ctx(entornoId: string) {
  const g = await gate("entornos")
  if (!(await puedeEditarEntorno(g, entornoId))) return null
  const sb = await createClient()
  const { data } = await sb.from("ciclos_lectivos").select("id").eq("escuela_id", g.escuelaId).eq("activo", true).maybeSingle()
  return { sb, escuelaId: g.escuelaId, cicloId: (data as { id: string } | null)?.id ?? null }
}
const SIN_PERMISO = { error: "No tenés permiso para cargar en este entorno" }

/** Inserta las salidas de una cosecha o venta (mismas claves de destino que el tambo). */
async function insertarDestinos(sb: SB, x: { escuelaId: string; entornoId: string; cicloId: string | null; fecha: string; producto: string; unidad: string; obs: string; lineas: LineaDestino[] }) {
  const rows = []
  for (const l of x.lineas) {
    let clienteId: string | null = l.clave.startsWith("cliente:") ? l.clave.slice(8) : null
    if (l.clave === "nuevo" && l.nuevoNombre?.trim()) {
      const { data } = await sb.from("clientes").insert({ escuela_id: x.escuelaId, nombre: l.nuevoNombre.trim(), tipo: "otro", activo: true }).select("id").single()
      clienteId = (data as { id: string } | null)?.id ?? null
    }
    rows.push({
      escuela_id: x.escuelaId, entorno_id: x.entornoId, ciclo_lectivo_id: x.cicloId, fecha: x.fecha, producto: x.producto, unidad: x.unidad,
      cliente_id: clienteId, es_comedor: l.clave === "comedor", es_stock: l.clave === "stock", es_descarte: l.clave === "descarte",
      destino_especial: l.clave === "kiosco" || l.clave === "cooperadora" || l.clave === "proyecto" ? l.clave : null,
      entorno_destino_id: l.clave.startsWith("entorno:") ? l.clave.slice(8) : null,
      cantidad: l.cantidad, precio_unitario: l.clave === "comedor" ? null : l.precioUnitario, observaciones: x.obs,
    })
  }
  return rows.length ? (await sb.from("distribuciones").insert(rows)).error : null
}

// ── Cultivo / Planta / Especie ─────────────────────────────────────────
export async function guardarItemHuerta(i: {
  entornoId: string; variante: VarianteHuerta; id?: string | null
  especie: string; variedad: string; cantidad: number | null; superficieM2?: number | null; fecha: string | null; anios: number | null; observaciones: string
}): Promise<R> {
  const c = await ctx(i.entornoId); if (!c) return SIN_PERMISO
  if (!i.especie.trim()) return { error: "Poné qué es (especie)" }
  if (i.cantidad != null && i.cantidad < 0) return { error: "La cantidad no puede ser negativa" }
  if (i.superficieM2 != null && i.superficieM2 < 0) return { error: "La superficie no puede ser negativa" }
  let fecha = i.fecha || null
  // Monte frutal: los años de la planta se guardan como fecha de plantación
  if (!fecha && i.anios != null && i.anios >= 0) {
    const d = new Date(); d.setFullYear(d.getFullYear() - Math.round(i.anios))
    fecha = d.toLocaleDateString("en-CA")
  }
  if (fecha && fecha > hoy()) return { error: "La fecha no puede ser futura" }
  const datos = { especie: cap(i.especie), variedad: i.variedad.trim() || null, cantidad_plantas: i.cantidad, fecha_siembra: fecha, observaciones: i.observaciones.trim() || null }
  let id = i.id ?? null
  if (id) {
    const { error } = await c.sb.from("huerta_cultivos").update(datos).eq("id", id).eq("entorno_id", i.entornoId)
    if (error) return { error: error.message }
  } else {
    if (!c.cicloId) return { error: "No hay ciclo lectivo activo" }
    const { data, error } = await c.sb.from("huerta_cultivos").insert({
      ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: c.cicloId,
      estado: i.variante === "vivero" ? "en_vivero" : "en_crecimiento",
    }).select("id").single()
    if (error) return { error: error.message }
    id = data.id
  }
  // Superficie del cultivo: se guarda en un cantero propio (la tabla de cultivos no tiene ese dato)
  if (i.superficieM2 !== undefined) {
    const { data: cu } = await c.sb.from("huerta_cultivos").select("cantero_id").eq("id", id).maybeSingle()
    const canteroId = (cu as { cantero_id: string | null } | null)?.cantero_id
    if (canteroId) await c.sb.from("huerta_canteros").update({ superficie_m2: i.superficieM2, nombre: datos.especie }).eq("id", canteroId)
    else if (i.superficieM2 != null) {
      const { data: ca, error: e2 } = await c.sb.from("huerta_canteros").insert({ escuela_id: c.escuelaId, entorno_id: i.entornoId, nombre: datos.especie, tipo: "cultivo", estado: "activo", superficie_m2: i.superficieM2 }).select("id").single()
      if (e2) return { error: `Se guardó, pero no la superficie: ${e2.message}` }
      await c.sb.from("huerta_cultivos").update({ cantero_id: ca.id }).eq("id", id)
    }
  }
  return listo(i.entornoId)
}

export async function borrarItemHuerta(entornoId: string, id: string): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  const [{ count: k }, { count: l }] = await Promise.all([
    c.sb.from("huerta_cosechas").select("id", { count: "exact", head: true }).eq("cultivo_id", id),
    c.sb.from("huerta_labores").select("id", { count: "exact", head: true }).eq("cultivo_id", id),
  ])
  if ((k ?? 0) + (l ?? 0) > 0) return { error: "Tiene cosechas o labores anotadas: deshacelas primero, o marcalo como terminado." }
  const { data: cu } = await c.sb.from("huerta_cultivos").select("cantero_id").eq("id", id).maybeSingle()
  const { error } = await c.sb.from("huerta_cultivos").delete().eq("id", id).eq("entorno_id", entornoId)
  if (error) return { error: error.message }
  const canteroId = (cu as { cantero_id: string | null } | null)?.cantero_id
  if (canteroId) await c.sb.from("huerta_canteros").delete().eq("id", canteroId).eq("tipo", "cultivo")
  return listo(entornoId)
}

/** Terminar (cosechado / perdido / ya no está) o volver a activarlo. */
export async function cambiarEstadoItemHuerta(entornoId: string, id: string, estado: "cosechado" | "perdido" | "activo", variante: VarianteHuerta): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  const activo = variante === "vivero" ? "en_vivero" : "en_crecimiento"
  const { error } = await c.sb.from("huerta_cultivos")
    .update(estado === "activo" ? { estado: activo, fecha_cierre: null } : { estado, fecha_cierre: hoy() })
    .eq("id", id).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Cosecha (huerta y monte frutal) ────────────────────────────────────
export async function cosecharHuerta(i: { entornoId: string; variante: VarianteHuerta; cultivoId: string; fecha: string; kg: number; precioKg?: number | null; destinos: LineaDestino[] }): Promise<R> {
  const c = await ctx(i.entornoId); if (!c) return SIN_PERMISO
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.cultivoId) return { error: "Elegí qué se cosechó" }
  if (!(i.kg > 0)) return { error: "Poné cuánto se cosechó" }
  const { data: cu } = await c.sb.from("huerta_cultivos").select("especie").eq("id", i.cultivoId).maybeSingle()
  const especie = (cu as { especie: string } | null)?.especie
  if (!especie) return { error: "No se encontró lo cosechado" }
  if (i.precioKg != null && !(i.precioKg >= 0)) return { error: "El precio no es válido" }
  // El precio por kg de la cosecha completa los destinos que no tienen precio propio (menos el comedor, que no paga)
  const lineas = i.destinos.filter((l) => l.cantidad > 0 && l.clave)
    .map((l) => (l.precioUnitario == null && i.precioKg != null && l.clave !== "comedor" ? { ...l, precioUnitario: i.precioKg } : l))
  const g = Math.random().toString(36).slice(2, 10)
  const precio = i.precioKg ?? lineas.find((l) => l.precioUnitario != null && l.clave !== "comedor")?.precioUnitario ?? null
  const { error } = await c.sb.from("huerta_cosechas").insert({
    escuela_id: c.escuelaId, cultivo_id: i.cultivoId, fecha: i.fecha, kg_cosechados: i.kg, precio_kg: precio, observaciones: `[g:${g}]`,
  })
  if (error) return { error: error.message }
  const producto = cap(especie)
  const e2 = await insertarDestinos(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, cicloId: c.cicloId, fecha: i.fecha, producto, unidad: "kg", obs: `[g:${g}] Cosecha`, lineas })
  if (e2) return { error: `Cosecha anotada, pero falló guardar los destinos: ${e2.message}` }
  // Stock: la huerta guarda lo que no salió; el monte frutal no lleva stock
  const productoId = await findOrCreateProducto(c.sb, c.escuelaId, producto, "kg")
  if (i.variante === "huerta") {
    const afuera = lineas.filter((l) => l.clave !== "stock").reduce((s, l) => s + l.cantidad, 0)
    await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, productoId, delta: i.kg - afuera })
  }
  for (const l of lineas) if (l.clave.startsWith("entorno:")) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: l.clave.slice(8), productoId, delta: l.cantidad })
  return listo(i.entornoId)
}

export async function borrarCosechaHuerta(entornoId: string, variante: VarianteHuerta, id: string): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  const { data } = await c.sb.from("huerta_cosechas").select("cultivo_id, kg_cosechados, observaciones").eq("id", id).maybeSingle()
  const k = data as { cultivo_id: string; kg_cosechados: number; observaciones: string | null } | null
  if (!k) return { error: "No se encontró la cosecha" }
  const { data: cu } = await c.sb.from("huerta_cultivos").select("especie").eq("id", k.cultivo_id).maybeSingle()
  const especie = (cu as { especie: string } | null)?.especie
  const g = (k.observaciones ?? "").match(/\[g:([a-z0-9]+)\]/)?.[1]
  let afuera = 0
  const productoId = especie ? await findOrCreateProducto(c.sb, c.escuelaId, cap(especie), "kg") : null
  if (g) {
    const { data: ds } = await c.sb.from("distribuciones").select("id, cantidad, es_stock, entorno_destino_id").eq("entorno_id", entornoId).like("observaciones", `%[g:${g}]%`)
    const filas = (ds ?? []) as { id: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null }[]
    afuera = filas.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad), 0)
    if (productoId) for (const d of filas) if (d.entorno_destino_id) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: d.entorno_destino_id, productoId, delta: -Number(d.cantidad) })
    if (filas.length) await c.sb.from("distribuciones").delete().in("id", filas.map((d) => d.id))
  }
  if (productoId && variante === "huerta") await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId, productoId, delta: -Number(k.kg_cosechados) + afuera })
  const { error } = await c.sb.from("huerta_cosechas").delete().eq("id", id)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Venta de plantas (vivero) ──────────────────────────────────────────
export async function venderPlantas(i: { entornoId: string; cultivoId: string; fecha: string; destinos: LineaDestino[] }): Promise<R> {
  const c = await ctx(i.entornoId); if (!c) return SIN_PERMISO
  const e = fechaMal(i.fecha); if (e) return { error: e }
  const lineas = i.destinos.filter((l) => l.cantidad > 0 && l.clave)
  if (!lineas.length) return { error: "Poné a dónde fueron las plantas y cuántas" }
  const { data: cu } = await c.sb.from("huerta_cultivos").select("especie, cantidad_plantas").eq("id", i.cultivoId).maybeSingle()
  const p = cu as { especie: string; cantidad_plantas: number | null } | null
  if (!p) return { error: "Elegí qué planta salió" }
  const total = lineas.reduce((s, l) => s + l.cantidad, 0)
  const g = Math.random().toString(36).slice(2, 10)
  const e2 = await insertarDestinos(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, cicloId: c.cicloId, fecha: i.fecha, producto: `Plantas de ${p.especie.toLowerCase()}`, unidad: "unidades", obs: `[g:${g}][c:${i.cultivoId}] Venta de plantas`, lineas })
  if (e2) return { error: e2.message }
  if (p.cantidad_plantas != null) await c.sb.from("huerta_cultivos").update({ cantidad_plantas: Math.max(0, p.cantidad_plantas - total) }).eq("id", i.cultivoId)
  return listo(i.entornoId)
}

export async function deshacerVentaPlantas(entornoId: string, grupo: string): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  const { data: ds } = await c.sb.from("distribuciones").select("id, cantidad, observaciones").eq("entorno_id", entornoId).like("observaciones", `%[g:${grupo}]%`)
  const filas = (ds ?? []) as { id: string; cantidad: number; observaciones: string | null }[]
  if (!filas.length) return { error: "No se encontró la venta" }
  const cultivoId = filas[0].observaciones?.match(/\[c:([0-9a-f-]+)\]/)?.[1]
  if (cultivoId) {
    const { data: cu } = await c.sb.from("huerta_cultivos").select("cantidad_plantas").eq("id", cultivoId).maybeSingle()
    const n = (cu as { cantidad_plantas: number | null } | null)?.cantidad_plantas
    if (n != null) await c.sb.from("huerta_cultivos").update({ cantidad_plantas: n + filas.reduce((s, d) => s + Number(d.cantidad), 0) }).eq("id", cultivoId)
  }
  const { error } = await c.sb.from("distribuciones").delete().in("id", filas.map((d) => d.id))
  return error ? { error: error.message } : listo(entornoId)
}

// ── Labores (a uno o varios cultivos / plantas / especies) ─────────────
export async function guardarLaborHuerta(i: { entornoId: string; cultivoIds: string[]; fecha: string; tipo: string; descripcion: string; insumo: string; cantidad: string }): Promise<R> {
  const c = await ctx(i.entornoId); if (!c) return SIN_PERMISO
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!c.cicloId) return { error: "No hay ciclo lectivo activo" }
  if (!i.tipo) return { error: "Elegí qué labor se hizo" }
  const base = {
    escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: c.cicloId, fecha: i.fecha, tipo: i.tipo,
    descripcion: i.descripcion.trim() || i.tipo, insumo: i.insumo.trim() || null, cantidad_insumo: i.cantidad.trim() || null,
  }
  const rows: (typeof base & { cultivo_id: string | null })[] = i.cultivoIds.length ? i.cultivoIds.map((id) => ({ ...base, cultivo_id: id })) : [{ ...base, cultivo_id: null }]
  const { error } = await c.sb.from("huerta_labores").insert(rows)
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarLaborHuerta(entornoId: string, id: string): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  const { error } = await c.sb.from("huerta_labores").delete().eq("id", id).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Superficie de la huerta (m²) ───────────────────────────────────────
export async function guardarSuperficieHuerta(entornoId: string, m2: number | null): Promise<R> {
  const c = await ctx(entornoId); if (!c) return SIN_PERMISO
  if (m2 != null && m2 < 0) return { error: "La superficie no puede ser negativa" }
  const { data } = await c.sb.from("entorno_config").select("id, config").eq("entorno_id", entornoId).maybeSingle()
  const fila = data as { id: string; config: Record<string, unknown> | null } | null
  const config = { ...(fila?.config ?? {}), superficie_m2: m2 ?? 0 }
  const { error } = fila
    ? await c.sb.from("entorno_config").update({ config }).eq("id", fila.id)
    : await c.sb.from("entorno_config").insert({ entorno_id: entornoId, config })
  return error ? { error: error.message } : listo(entornoId)
}

// ── Stock: agregar o descontar a mano desde el entorno ─────────────────
export async function ajustarStockManual(i: { entornoId: string; producto: string; unidad: string; cantidad: number; restar: boolean }): Promise<R> {
  const c = await ctx(i.entornoId); if (!c) return SIN_PERMISO
  if (!i.producto.trim()) return { error: "Poné el producto" }
  if (!(i.cantidad > 0)) return { error: "Poné la cantidad" }
  const productoId = await findOrCreateProducto(c.sb, c.escuelaId, cap(i.producto), i.unidad)
  await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, productoId, delta: i.restar ? -i.cantidad : i.cantidad })
  return listo(i.entornoId)
}
