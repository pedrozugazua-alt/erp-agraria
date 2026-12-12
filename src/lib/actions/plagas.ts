"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string; ok?: boolean } | null

async function ctx() {
  const session = await getSession()
  if (!session?.roles.length) return null
  return { escuelaId: session.roles[0].escuela_id, userId: session.user.id }
}

/** Parsea un número del form; null si está vacío. Rechaza negativos. */
function numNoNeg(v: FormDataEntryValue | null): number | null {
  if (v == null || String(v).trim() === "") return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return null
  return n
}

// ── Trampas ───────────────────────────────────────────────────────────────────

/** Genera el próximo código legible de trampa para la escuela (T-001, T-002…). */
async function proximoCodigoTrampa(sb: Awaited<ReturnType<typeof createClient>>, escuelaId: string): Promise<string> {
  const { count } = await sb
    .from("plagas_trampas")
    .select("*", { count: "exact", head: true })
    .eq("escuela_id", escuelaId)
  return `T-${String((count ?? 0) + 1).padStart(3, "0")}`
}

export async function crearTrampa(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()

  const cantidad = numNoNeg(formData.get("cantidad_inicial")) ?? 0
  const lat = formData.get("lat") ? Number(formData.get("lat")) : null
  const lng = formData.get("lng") ? Number(formData.get("lng")) : null
  const fecha = (formData.get("fecha_colocacion") as string) || new Date().toISOString().split("T")[0]

  const codigo = ((formData.get("codigo") as string)?.trim()) || (await proximoCodigoTrampa(sb, c.escuelaId))

  const { data, error } = await sb.from("plagas_trampas").insert({
    escuela_id: c.escuelaId,
    codigo,
    descripcion_lugar: (formData.get("descripcion_lugar") as string)?.trim() || null,
    lat, lng,
    fecha_colocacion: fecha,
    tipo_veneno: (formData.get("tipo_veneno") as string)?.trim() || null,
    cantidad_inicial: cantidad,
    estado: (formData.get("estado") as string) === "inactiva" ? "inactiva" : "activa",
    registrado_por: c.userId,
  }).select("id").single()

  if (error) return { error: error.message }
  revalidatePath("/plagas")
  return { ok: true }
}

export async function editarTrampa(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()
  const id = formData.get("trampa_id") as string
  if (!id) return { error: "Falta la trampa" }

  const { error } = await sb.from("plagas_trampas").update({
    descripcion_lugar: (formData.get("descripcion_lugar") as string)?.trim() || null,
    lat: formData.get("lat") ? Number(formData.get("lat")) : null,
    lng: formData.get("lng") ? Number(formData.get("lng")) : null,
    fecha_colocacion: (formData.get("fecha_colocacion") as string) || undefined,
    tipo_veneno: (formData.get("tipo_veneno") as string)?.trim() || null,
    cantidad_inicial: numNoNeg(formData.get("cantidad_inicial")) ?? 0,
    estado: (formData.get("estado") as string) === "inactiva" ? "inactiva" : "activa",
  }).eq("id", id).eq("escuela_id", c.escuelaId)

  if (error) return { error: error.message }
  revalidatePath("/plagas")
  revalidatePath(`/plagas/trampa/${id}`)
  return { ok: true }
}

export async function eliminarTrampa(formData: FormData): Promise<void> {
  const c = await ctx()
  if (!c) return
  const sb = await createClient()
  await sb.from("plagas_trampas").delete()
    .eq("id", formData.get("trampa_id") as string).eq("escuela_id", c.escuelaId)
  revalidatePath("/plagas")
}

/** Guarda el pin (lat/lng) de una trampa desde el mapa. */
export async function guardarPinTrampa(trampaId: string, lat: number, lng: number): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("plagas_trampas").update({ lat, lng })
    .eq("id", trampaId).eq("escuela_id", c.escuelaId)
  if (error) return { error: error.message }
  revalidatePath("/plagas")
  return { ok: true }
}

// ── Inspecciones ────────────────────────────────────────────────────────────────

export async function registrarInspeccion(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()

  const trampaId = formData.get("trampa_id") as string
  if (!trampaId) return { error: "Falta la trampa" }
  const comio = (formData.get("comio_veneno") as string) || "no"
  if (!["si", "no", "parcial"].includes(comio)) return { error: "Valor inválido en 'comió veneno'" }

  const consumida = numNoNeg(formData.get("cantidad_consumida"))
  const repuesta = numNoNeg(formData.get("cantidad_repuesta"))
  if (consumida === null && formData.get("cantidad_consumida")) return { error: "La cantidad consumida no puede ser negativa" }
  if (repuesta === null && formData.get("cantidad_repuesta")) return { error: "La cantidad repuesta no puede ser negativa" }

  const { error } = await sb.from("plagas_inspecciones").insert({
    escuela_id: c.escuelaId,
    trampa_id: trampaId,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    comio_veneno: comio,
    cantidad_consumida: consumida ?? 0,
    cantidad_repuesta: repuesta ?? 0,
    tipo_veneno_repuesto: (formData.get("tipo_veneno_repuesto") as string)?.trim() || null,
    observaciones: (formData.get("observaciones") as string)?.trim() || null,
    registrado_por: c.userId,
  })

  if (error) return { error: error.message }
  revalidatePath("/plagas")
  revalidatePath(`/plagas/trampa/${trampaId}`)
  return { ok: true }
}

export async function eliminarInspeccion(formData: FormData): Promise<void> {
  const c = await ctx()
  if (!c) return
  const sb = await createClient()
  const trampaId = formData.get("trampa_id") as string
  await sb.from("plagas_inspecciones").delete()
    .eq("id", formData.get("inspeccion_id") as string).eq("escuela_id", c.escuelaId)
  revalidatePath("/plagas")
  if (trampaId) revalidatePath(`/plagas/trampa/${trampaId}`)
}

// ── Cuevas ──────────────────────────────────────────────────────────────────────

export async function crearCueva(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()

  const { error } = await sb.from("plagas_cuevas").insert({
    escuela_id: c.escuelaId,
    lat: formData.get("lat") ? Number(formData.get("lat")) : null,
    lng: formData.get("lng") ? Number(formData.get("lng")) : null,
    descripcion: (formData.get("descripcion") as string)?.trim() || null,
    fecha_deteccion: (formData.get("fecha_deteccion") as string) || new Date().toISOString().split("T")[0],
    estado: "activa",
    registrado_por: c.userId,
  })
  if (error) return { error: error.message }
  revalidatePath("/plagas")
  return { ok: true }
}

/** Cambia el estado de una cueva (activa ↔ inactiva) registrando la fecha del cambio. */
export async function cambiarEstadoCueva(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()
  const id = formData.get("cueva_id") as string
  const nuevoEstado = (formData.get("estado") as string) === "inactiva" ? "inactiva" : "activa"

  const { error } = await sb.from("plagas_cuevas").update({
    estado: nuevoEstado,
    fecha_cambio_estado: (formData.get("fecha_cambio_estado") as string) || new Date().toISOString().split("T")[0],
  }).eq("id", id).eq("escuela_id", c.escuelaId)
  if (error) return { error: error.message }
  revalidatePath("/plagas")
  return { ok: true }
}

export async function eliminarCueva(formData: FormData): Promise<void> {
  const c = await ctx()
  if (!c) return
  const sb = await createClient()
  await sb.from("plagas_cuevas").delete()
    .eq("id", formData.get("cueva_id") as string).eq("escuela_id", c.escuelaId)
  revalidatePath("/plagas")
}

// ── Hallazgos ─────────────────────────────────────────────────────────────────

export async function crearHallazgo(_prev: Result, formData: FormData): Promise<Result> {
  const c = await ctx()
  if (!c) return { error: "No autorizado" }
  const sb = await createClient()

  const tipo = (formData.get("tipo") as string) || "muerta"
  if (!["muerta", "viva"].includes(tipo)) return { error: "Tipo de hallazgo inválido" }
  const cantidad = numNoNeg(formData.get("cantidad"))
  if (cantidad === null) return { error: "La cantidad debe ser un número ≥ 0" }

  const { error } = await sb.from("plagas_hallazgos").insert({
    escuela_id: c.escuelaId,
    lat: formData.get("lat") ? Number(formData.get("lat")) : null,
    lng: formData.get("lng") ? Number(formData.get("lng")) : null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    cantidad: Math.round(cantidad),
    tipo,
    observaciones: (formData.get("observaciones") as string)?.trim() || null,
    registrado_por: c.userId,
  })
  if (error) return { error: error.message }
  revalidatePath("/plagas")
  return { ok: true }
}

export async function eliminarHallazgo(formData: FormData): Promise<void> {
  const c = await ctx()
  if (!c) return
  const sb = await createClient()
  await sb.from("plagas_hallazgos").delete()
    .eq("id", formData.get("hallazgo_id") as string).eq("escuela_id", c.escuelaId)
  revalidatePath("/plagas")
}
