"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import { sincronizarEstadoLote } from "@/lib/actions/_lote-parrillero"
import type { LineaDestino } from "@/lib/carga-diaria-config"

// Eventos del galpón (parrilleros), con editar y deshacer.
type R = { error?: string }

async function ctx() {
  const session = await getSession()
  if (!session?.roles.length) return null
  return { escuelaId: session.roles[0].escuela_id, sb: await createClient() }
}
const hoy = () => new Date().toLocaleDateString("en-CA")
const fechaMal = (f: string) => (!f ? "Elegí el día" : f > hoy() ? "La fecha no puede ser futura" : null)
const listo = (entornoId: string): R => { revalidatePath(`/entornos/${entornoId}`); revalidatePath("/dashboard"); return {} }
async function cicloActivo(sb: Awaited<ReturnType<typeof createClient>>, escuelaId: string) {
  const { data } = await sb.from("ciclos_lectivos").select("id").eq("escuela_id", escuelaId).eq("activo", true).maybeSingle()
  return (data as { id: string } | null)?.id ?? null
}

// ── Lote nuevo (entraron pollitos) ───────────────────────────────────
export async function entraronPollitos(i: { entornoId: string; nombre: string; fecha: string; cantidad: number; galponId: string | null; costoPollos: number | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!(i.cantidad > 0)) return { error: "Poné cuántos pollitos entraron" }
  const { error } = await c.sb.from("parrillero_lotes").insert({
    escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: await cicloActivo(c.sb, c.escuelaId),
    nombre: i.nombre.trim() || `Lote ${i.fecha}`, fecha_ingreso: i.fecha, cantidad_inicial: i.cantidad,
    galpon_id: i.galponId, estado: "activo", costo_pollos_bb: i.costoPollos,
  })
  if (error) return { error: error.message }
  if (i.galponId) await c.sb.from("parrillero_galpones").update({ estado: "ocupado" }).eq("id", i.galponId)
  return listo(i.entornoId)
}

export async function borrarLoteVacio(entornoId: string, loteId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const tablas = ["parrillero_mortalidad", "parrillero_faenas", "parrillero_pesadas", "parrillero_alimentacion", "parrillero_sanidad"] as const
  for (const t of tablas) {
    const { count } = await c.sb.from(t).select("id", { count: "exact", head: true }).eq("lote_id", loteId)
    if (count) return { error: "El lote ya tiene cosas anotadas: borrá primero esas cargas." }
  }
  const { error } = await c.sb.from("parrillero_lotes").delete().eq("id", loteId).eq("entorno_id", entornoId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Mortandad ────────────────────────────────────────────────────────
export async function guardarMortandad(i: { entornoId: string; id?: string | null; loteId: string; fecha: string; cantidad: number; causa: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteId) return { error: "Elegí el lote" }
  if (!(i.cantidad > 0)) return { error: "Poné cuántos murieron" }
  const datos = { lote_id: i.loteId, fecha: i.fecha, cantidad: i.cantidad, causa: i.causa.trim() || null }
  const { error } = i.id
    ? await c.sb.from("parrillero_mortalidad").update(datos).eq("id", i.id).eq("escuela_id", c.escuelaId)
    : await c.sb.from("parrillero_mortalidad").insert({ ...datos, escuela_id: c.escuelaId })
  if (error) return { error: error.message }
  await sincronizarEstadoLote(c.sb, i.loteId)
  return listo(i.entornoId)
}

export async function borrarMortandad(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { data } = await c.sb.from("parrillero_mortalidad").delete().eq("id", id).eq("escuela_id", c.escuelaId).select("lote_id")
  await sincronizarEstadoLote(c.sb, (data?.[0] as { lote_id: string } | undefined)?.lote_id)
  return listo(entornoId)
}

// ── Pesada ───────────────────────────────────────────────────────────
export async function guardarPesada(i: { entornoId: string; id?: string | null; loteId: string; fecha: string; pesoKg: number; cantidad: number }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteId) return { error: "Elegí el lote" }
  if (!(i.pesoKg > 0)) return { error: "Poné el peso promedio" }
  const datos = { lote_id: i.loteId, fecha: i.fecha, peso_promedio_gr: Math.round(i.pesoKg * 1000), cantidad_pesadas: i.cantidad || 1 }
  const { error } = i.id
    ? await c.sb.from("parrillero_pesadas").update(datos).eq("id", i.id).eq("escuela_id", c.escuelaId)
    : await c.sb.from("parrillero_pesadas").insert({ ...datos, escuela_id: c.escuelaId })
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarPesada(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("parrillero_pesadas").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Alimento ─────────────────────────────────────────────────────────
export async function guardarAlimento(i: { entornoId: string; id?: string | null; loteId: string | null; fecha: string; kg: number; tipo: string; costo: number | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!(i.kg > 0)) return { error: "Poné cuántos kg" }
  const tipo = i.tipo.trim() || "Balanceado"
  await findOrCreateProducto(c.sb, c.escuelaId, tipo, "kg")
  const datos = { lote_id: i.loteId, fecha: i.fecha, kg_alimento: i.kg, tipo_alimento: tipo, costo_total: i.costo }
  const { error } = i.id
    ? await c.sb.from("parrillero_alimentacion").update(datos).eq("id", i.id).eq("escuela_id", c.escuelaId)
    : await c.sb.from("parrillero_alimentacion").insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: await cicloActivo(c.sb, c.escuelaId) })
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarAlimento(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("parrillero_alimentacion").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Vacuna / tratamiento ─────────────────────────────────────────────
export async function guardarSanidadLote(i: { entornoId: string; id?: string | null; loteId: string; fecha: string; tipo: string; descripcion: string; producto: string; dosis: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteId) return { error: "Elegí el lote" }
  if (!i.descripcion.trim()) return { error: "Poné qué se aplicó" }
  const datos = { lote_id: i.loteId, fecha: i.fecha, tipo: i.tipo, descripcion: i.descripcion.trim(), producto: i.producto.trim() || null, dosis: i.dosis.trim() || null }
  const { error } = i.id
    ? await c.sb.from("parrillero_sanidad").update(datos).eq("id", i.id).eq("escuela_id", c.escuelaId)
    : await c.sb.from("parrillero_sanidad").insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: await cicloActivo(c.sb, c.escuelaId) })
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarSanidadLote(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("parrillero_sanidad").delete().eq("id", id).eq("escuela_id", c.escuelaId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Faena con destinos (como un maple o la leche) ────────────────────
export async function registrarFaenaGalpon(i: { entornoId: string; loteId: string; fecha: string; aves: number; kgCarne: number; destinos: LineaDestino[] }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = fechaMal(i.fecha); if (e) return { error: e }
  if (!i.loteId) return { error: "Elegí el lote" }
  if (!(i.aves > 0)) return { error: "Poné cuántas aves se faenaron" }
  if (!(i.kgCarne > 0)) return { error: "Poné cuántos kg de carne salieron" }
  const g = Math.random().toString(36).slice(2, 10)
  const cicloId = await cicloActivo(c.sb, c.escuelaId)
  const lineas = i.destinos.filter((l) => l.cantidad > 0 && l.clave)
  const precio = lineas.find((l) => l.precioUnitario != null)?.precioUnitario ?? null
  const { error } = await c.sb.from("parrillero_faenas").insert({
    escuela_id: c.escuelaId, lote_id: i.loteId, fecha_faena: i.fecha, cantidad_faenados: i.aves,
    peso_canal_total_kg: i.kgCarne, precio_kg: precio, observaciones: `[g:${g}]`,
  })
  if (error) return { error: error.message }
  const productoId = await findOrCreateProducto(c.sb, c.escuelaId, "Pollo", "kg")
  if (lineas.length) {
    const rows = []
    for (const l of lineas) {
      let clienteId: string | null = l.clave.startsWith("cliente:") ? l.clave.slice(8) : null
      if (l.clave === "nuevo" && l.nuevoNombre?.trim()) {
        const { data } = await c.sb.from("clientes").insert({ escuela_id: c.escuelaId, nombre: l.nuevoNombre.trim(), tipo: "otro", activo: true }).select("id").single()
        clienteId = (data as { id: string } | null)?.id ?? null
      }
      rows.push({
        escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: cicloId, fecha: i.fecha, producto: "Pollo", unidad: "kg",
        cliente_id: clienteId, es_comedor: l.clave === "comedor", es_stock: l.clave === "stock", es_descarte: l.clave === "descarte",
        destino_especial: l.clave === "kiosco" || l.clave === "cooperadora" || l.clave === "proyecto" ? l.clave : null,
        entorno_destino_id: l.clave.startsWith("entorno:") ? l.clave.slice(8) : null,
        cantidad: l.cantidad, precio_unitario: l.precioUnitario, observaciones: `[g:${g}] Parrilleros`,
      })
    }
    const { error: e2 } = await c.sb.from("distribuciones").insert(rows)
    if (e2) return { error: `Faena anotada, pero falló guardar los destinos: ${e2.message}` }
  }
  const afuera = lineas.filter((l) => l.clave !== "stock").reduce((s, l) => s + l.cantidad, 0)
  await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, productoId, delta: i.kgCarne - afuera })
  for (const l of lineas) if (l.clave.startsWith("entorno:")) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: l.clave.slice(8), productoId, delta: l.cantidad })
  await sincronizarEstadoLote(c.sb, i.loteId)
  return listo(i.entornoId)
}

/** Deshacer una faena: se borran sus destinos, vuelve el stock y el lote se recalcula. */
export async function borrarFaenaGalpon(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { data } = await c.sb.from("parrillero_faenas").select("lote_id, peso_canal_total_kg, peso_vivo_total_kg, observaciones").eq("id", id).maybeSingle()
  const f = data as { lote_id: string; peso_canal_total_kg: number | null; peso_vivo_total_kg: number | null; observaciones: string | null } | null
  if (!f) return { error: "No se encontró la faena" }
  const productoId = await findOrCreateProducto(c.sb, c.escuelaId, "Pollo", "kg")
  const kg = Number(f.peso_canal_total_kg ?? f.peso_vivo_total_kg ?? 0)
  let afuera = 0
  const g = (f.observaciones ?? "").match(/\[g:([a-z0-9]+)\]/)?.[1]
  if (g) {
    const { data: ds } = await c.sb.from("distribuciones").select("id, cantidad, es_stock, entorno_destino_id").eq("entorno_id", entornoId).like("observaciones", `%[g:${g}]%`)
    const filas = (ds ?? []) as { id: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null }[]
    afuera = filas.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad), 0)
    for (const d of filas) if (d.entorno_destino_id) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: d.entorno_destino_id, productoId, delta: -Number(d.cantidad) })
    if (filas.length) await c.sb.from("distribuciones").delete().in("id", filas.map((d) => d.id))
  }
  await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId, productoId, delta: -kg + afuera })
  await c.sb.from("parrillero_faenas").delete().eq("id", id)
  await sincronizarEstadoLote(c.sb, f.lote_id)
  return listo(entornoId)
}
