"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import type { LineaDestino } from "@/lib/carga-diaria-config"

// Eventos del campo (agricultura), con editar y deshacer.
type R = { error?: string }
type SB = Awaited<ReturnType<typeof createClient>>

async function ctx() {
  const session = await getSession()
  if (!session?.roles.length) return null
  return { escuelaId: session.roles[0].escuela_id, sb: await createClient() }
}
const hoy = () => new Date().toLocaleDateString("en-CA")
const fechaMal = (f: string) => (!f ? "Elegí el día" : f > hoy() ? "La fecha no puede ser futura" : null)
const listo = (entornoId: string): R => { revalidatePath(`/entornos/${entornoId}`); revalidatePath("/dashboard"); return {} }
async function cicloActivo(sb: SB, escuelaId: string) {
  const { data } = await sb.from("ciclos_lectivos").select("id").eq("escuela_id", escuelaId).eq("activo", true).maybeSingle()
  return (data as { id: string } | null)?.id ?? null
}

// ── Lotes del campo ──────────────────────────────────────────────────
export async function guardarLoteCampo(i: { entornoId: string; id?: string | null; nombre: string; ha: number | null; descripcion: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  if (!i.nombre.trim()) return { error: "Poné el nombre del lote" }
  const datos = { nombre: i.nombre.trim(), superficie_ha: i.ha, descripcion: i.descripcion.trim() || null }
  const { error } = i.id
    ? await c.sb.from("agricola_lotes").update(datos).eq("id", i.id).eq("entorno_id", i.entornoId)
    : await c.sb.from("agricola_lotes").insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId })
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarLoteCampo(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  for (const t of ["agricola_campanas", "agricola_labores"] as const) {
    const { count } = await c.sb.from(t).select("id", { count: "exact", head: true }).eq("lote_id", id)
    if (count) return { error: "El lote tiene siembras o labores cargadas: borralas primero." }
  }
  const { error } = await c.sb.from("agricola_lotes").delete().eq("id", id).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Siembra (campaña) ────────────────────────────────────────────────
export async function guardarSiembra(i: { entornoId: string; id?: string | null; loteId: string; especie: string; variedad: string; fecha: string; ha: number | null; cosechaEstimada: string | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteId) return { error: "Elegí el lote" }
  if (!i.especie.trim()) return { error: "Elegí qué se sembró" }
  if (!i.id) {
    const { data: ya } = await c.sb.from("agricola_campanas").select("especie").eq("lote_id", i.loteId).eq("estado", "en_crecimiento").limit(1)
    if (ya?.length) return { error: `Ese lote ya tiene ${(ya[0] as { especie: string }).especie} en crecimiento. Primero anotá la cosecha o que se perdió.` }
  }
  const datos = { lote_id: i.loteId, especie: i.especie.trim(), variedad: i.variedad.trim() || null, fecha_siembra: i.fecha, superficie_sembrada_ha: i.ha, fecha_cosecha_estimada: i.cosechaEstimada || null }
  const { error } = i.id
    ? await c.sb.from("agricola_campanas").update(datos).eq("id", i.id).eq("entorno_id", i.entornoId)
    : await c.sb.from("agricola_campanas").insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: await cicloActivo(c.sb, c.escuelaId), estado: "en_crecimiento" })
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarSiembra(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { count } = await c.sb.from("agricola_cosechas").select("id", { count: "exact", head: true }).eq("campana_id", id)
  if (count) return { error: "Esta siembra ya tiene cosechas: deshacé primero las cosechas." }
  await c.sb.from("agricola_labores").update({ campana_id: null }).eq("campana_id", id)
  const { error } = await c.sb.from("agricola_campanas").delete().eq("id", id).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

/** Terminó (cosechado) o se perdió el cultivo. */
export async function cerrarCultivo(i: { entornoId: string; campanaId: string; estado: "cosechado" | "perdido"; fecha: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  const { error } = await c.sb.from("agricola_campanas").update({ estado: i.estado, fecha_cierre: i.fecha }).eq("id", i.campanaId).eq("entorno_id", i.entornoId)
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function reabrirCultivo(entornoId: string, campanaId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("agricola_campanas").update({ estado: "en_crecimiento", fecha_cierre: null }).eq("id", campanaId).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Labores (en uno o varios lotes a la vez) ─────────────────────────
export async function guardarLabor(i: { entornoId: string; id?: string | null; loteIds: string[]; fecha: string; tipo: string; descripcion: string; insumo: string; cantidad: number | null; unidad: string; maquinaria: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteIds.length) return { error: "Elegí en qué lote(s)" }
  const base = { fecha: i.fecha, tipo: i.tipo, descripcion: i.descripcion.trim() || null, insumo: i.insumo.trim() || null, cantidad_insumo: i.cantidad, unidad_insumo: i.unidad.trim() || null, maquinaria: i.maquinaria.trim() || null }
  if (i.id) {
    const { error } = await c.sb.from("agricola_labores").update({ ...base, lote_id: i.loteIds[0] }).eq("id", i.id).eq("entorno_id", i.entornoId)
    return error ? { error: error.message } : listo(i.entornoId)
  }
  const { data: activas } = await c.sb.from("agricola_campanas").select("id, lote_id").in("lote_id", i.loteIds).eq("estado", "en_crecimiento")
  const campDe = new Map(((activas ?? []) as { id: string; lote_id: string }[]).map((a) => [a.lote_id, a.id]))
  const ciclo = await cicloActivo(c.sb, c.escuelaId)
  const { error } = await c.sb.from("agricola_labores").insert(i.loteIds.map((lote) => ({
    ...base, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: ciclo, lote_id: lote, campana_id: campDe.get(lote) ?? null,
  })))
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarLabor(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("agricola_labores").delete().eq("id", id).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Cosecha con destinos ─────────────────────────────────────────────
export async function cosechar(i: { entornoId: string; campanaId: string; fecha: string; kg: number; humedad: number | null; terminar: boolean; destinos: LineaDestino[] }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.campanaId) return { error: "Elegí qué se cosechó" }
  if (!(i.kg > 0)) return { error: "Poné cuánto se cosechó" }
  const { data: camp } = await c.sb.from("agricola_campanas").select("especie").eq("id", i.campanaId).maybeSingle()
  const especie = (camp as { especie: string } | null)?.especie
  if (!especie) return { error: "No se encontró la siembra" }
  const g = Math.random().toString(36).slice(2, 10)
  const lineas = i.destinos.filter((l) => l.cantidad > 0 && l.clave)
  const { error } = await c.sb.from("agricola_cosechas").insert({
    escuela_id: c.escuelaId, campana_id: i.campanaId, fecha: i.fecha, kg_cosechados: i.kg, humedad_pct: i.humedad,
    precio_ton: (() => { const p = lineas.find((l) => l.precioUnitario != null)?.precioUnitario; return p != null ? p * 1000 : null })(),
    observaciones: `[g:${g}]`,
  })
  if (error) return { error: error.message }
  const productoId = await findOrCreateProducto(c.sb, c.escuelaId, especie, "kg")
  const ciclo = await cicloActivo(c.sb, c.escuelaId)
  if (lineas.length) {
    const rows = []
    for (const l of lineas) {
      let clienteId: string | null = l.clave.startsWith("cliente:") ? l.clave.slice(8) : null
      if (l.clave === "nuevo" && l.nuevoNombre?.trim()) {
        const { data } = await c.sb.from("clientes").insert({ escuela_id: c.escuelaId, nombre: l.nuevoNombre.trim(), tipo: "otro", activo: true }).select("id").single()
        clienteId = (data as { id: string } | null)?.id ?? null
      }
      rows.push({
        escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: ciclo, fecha: i.fecha, producto: especie, unidad: "kg",
        cliente_id: clienteId, es_comedor: l.clave === "comedor", es_stock: l.clave === "stock", es_descarte: l.clave === "descarte",
        destino_especial: l.clave === "kiosco" || l.clave === "cooperadora" || l.clave === "proyecto" ? l.clave : null,
        entorno_destino_id: l.clave.startsWith("entorno:") ? l.clave.slice(8) : null,
        cantidad: l.cantidad, precio_unitario: l.precioUnitario, observaciones: `[g:${g}] Cosecha`,
      })
    }
    const { error: e2 } = await c.sb.from("distribuciones").insert(rows)
    if (e2) return { error: `Cosecha anotada, pero falló guardar los destinos: ${e2.message}` }
  }
  const afuera = lineas.filter((l) => l.clave !== "stock").reduce((s, l) => s + l.cantidad, 0)
  await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, productoId, delta: i.kg - afuera })
  for (const l of lineas) if (l.clave.startsWith("entorno:")) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: l.clave.slice(8), productoId, delta: l.cantidad })
  if (i.terminar) await c.sb.from("agricola_campanas").update({ estado: "cosechado", fecha_cierre: i.fecha }).eq("id", i.campanaId)
  return listo(i.entornoId)
}

/** Deshacer una cosecha: se borran sus destinos y vuelve el stock. */
export async function borrarCosecha(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { data } = await c.sb.from("agricola_cosechas").select("campana_id, kg_cosechados, observaciones").eq("id", id).maybeSingle()
  const k = data as { campana_id: string; kg_cosechados: number; observaciones: string | null } | null
  if (!k) return { error: "No se encontró la cosecha" }
  const { data: camp } = await c.sb.from("agricola_campanas").select("especie").eq("id", k.campana_id).maybeSingle()
  const especie = (camp as { especie: string } | null)?.especie
  if (especie) {
    const productoId = await findOrCreateProducto(c.sb, c.escuelaId, especie, "kg")
    let afuera = 0
    const g = (k.observaciones ?? "").match(/\[g:([a-z0-9]+)\]/)?.[1]
    if (g) {
      const { data: ds } = await c.sb.from("distribuciones").select("id, cantidad, es_stock, entorno_destino_id").eq("entorno_id", entornoId).like("observaciones", `%[g:${g}]%`)
      const filas = (ds ?? []) as { id: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null }[]
      afuera = filas.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad), 0)
      for (const d of filas) if (d.entorno_destino_id) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: d.entorno_destino_id, productoId, delta: -Number(d.cantidad) })
      if (filas.length) await c.sb.from("distribuciones").delete().in("id", filas.map((d) => d.id))
    }
    await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId, productoId, delta: -Number(k.kg_cosechados) + afuera })
  }
  const { error } = await c.sb.from("agricola_cosechas").delete().eq("id", id)
  return error ? { error: error.message } : listo(entornoId)
}
