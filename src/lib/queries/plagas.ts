import { createClient } from "@/lib/supabase/server"

// ── Tipos del módulo de control de plagas ────────────────────────────────────

export type ComioVeneno = "si" | "no" | "parcial"
export type EstadoActivo = "activa" | "inactiva"
export type TipoHallazgo = "muerta" | "viva"

export interface Trampa {
  id: string
  codigo: string
  descripcion_lugar: string | null
  lat: number | null
  lng: number | null
  fecha_colocacion: string
  tipo_veneno: string | null
  cantidad_inicial: number
  estado: EstadoActivo
}

export interface Inspeccion {
  id: string
  trampa_id: string
  fecha: string
  comio_veneno: ComioVeneno
  cantidad_consumida: number
  cantidad_repuesta: number
  tipo_veneno_repuesto: string | null
  observaciones: string | null
}

export interface Cueva {
  id: string
  lat: number | null
  lng: number | null
  descripcion: string | null
  fecha_deteccion: string
  estado: EstadoActivo
  fecha_cambio_estado: string | null
}

export interface Hallazgo {
  id: string
  lat: number | null
  lng: number | null
  fecha: string
  cantidad: number
  tipo: TipoHallazgo
  observaciones: string | null
}

/** Trampa + su métrica rápida (última inspección y total de veneno consumido). */
export interface TrampaConResumen extends Trampa {
  ultima_inspeccion: string | null
  total_consumido: number
  cant_inspecciones: number
}

export interface TrampaDetalle extends Trampa {
  inspecciones: Inspeccion[]
}

// ── Lecturas ──────────────────────────────────────────────────────────────────

/** Trampas de la escuela con un resumen de inspecciones para listarlas/pinearlas. */
export async function getTrampas(escuelaId: string): Promise<TrampaConResumen[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("plagas_trampas")
    .select(`
      id, codigo, descripcion_lugar, lat, lng, fecha_colocacion,
      tipo_veneno, cantidad_inicial, estado,
      plagas_inspecciones(fecha, cantidad_consumida)
    `)
    .eq("escuela_id", escuelaId)
    .order("codigo")

  return ((data ?? []) as unknown as (Trampa & {
    plagas_inspecciones: { fecha: string; cantidad_consumida: number }[]
  })[]).map((t) => {
    const insp = t.plagas_inspecciones ?? []
    return {
      id: t.id,
      codigo: t.codigo,
      descripcion_lugar: t.descripcion_lugar,
      lat: t.lat != null ? Number(t.lat) : null,
      lng: t.lng != null ? Number(t.lng) : null,
      fecha_colocacion: t.fecha_colocacion,
      tipo_veneno: t.tipo_veneno,
      cantidad_inicial: Number(t.cantidad_inicial),
      estado: t.estado,
      ultima_inspeccion: insp.length ? insp.map((i) => i.fecha).sort().at(-1)! : null,
      total_consumido: insp.reduce((s, i) => s + Number(i.cantidad_consumida ?? 0), 0),
      cant_inspecciones: insp.length,
    }
  })
}

/** Una trampa con su historial completo de inspecciones (para la ficha del QR). */
export async function getTrampa(id: string): Promise<TrampaDetalle | null> {
  const sb = await createClient()
  const { data } = await sb
    .from("plagas_trampas")
    .select(`
      id, codigo, descripcion_lugar, lat, lng, fecha_colocacion,
      tipo_veneno, cantidad_inicial, estado,
      plagas_inspecciones(
        id, trampa_id, fecha, comio_veneno, cantidad_consumida,
        cantidad_repuesta, tipo_veneno_repuesto, observaciones
      )
    `)
    .eq("id", id)
    .maybeSingle()

  if (!data) return null
  const t = data as unknown as Trampa & { plagas_inspecciones: Inspeccion[] }
  return {
    id: t.id,
    codigo: t.codigo,
    descripcion_lugar: t.descripcion_lugar,
    lat: t.lat != null ? Number(t.lat) : null,
    lng: t.lng != null ? Number(t.lng) : null,
    fecha_colocacion: t.fecha_colocacion,
    tipo_veneno: t.tipo_veneno,
    cantidad_inicial: Number(t.cantidad_inicial),
    estado: t.estado,
    // historial ordenado de más nuevo a más viejo
    inspecciones: (t.plagas_inspecciones ?? [])
      .map((i) => ({ ...i, cantidad_consumida: Number(i.cantidad_consumida), cantidad_repuesta: Number(i.cantidad_repuesta) }))
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  }
}

export async function getCuevas(escuelaId: string): Promise<Cueva[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("plagas_cuevas")
    .select("id, lat, lng, descripcion, fecha_deteccion, estado, fecha_cambio_estado")
    .eq("escuela_id", escuelaId)
    .order("fecha_deteccion", { ascending: false })
  return ((data ?? []) as unknown as Cueva[]).map((c) => ({
    ...c, lat: c.lat != null ? Number(c.lat) : null, lng: c.lng != null ? Number(c.lng) : null,
  }))
}

export async function getHallazgos(escuelaId: string): Promise<Hallazgo[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("plagas_hallazgos")
    .select("id, lat, lng, fecha, cantidad, tipo, observaciones")
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
  return ((data ?? []) as unknown as Hallazgo[]).map((h) => ({
    ...h, lat: h.lat != null ? Number(h.lat) : null, lng: h.lng != null ? Number(h.lng) : null,
    cantidad: Number(h.cantidad),
  }))
}

/** Todas las inspecciones de la escuela (para el dashboard de consumo por mes). */
export async function getInspeccionesEscuela(escuelaId: string): Promise<Inspeccion[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("plagas_inspecciones")
    .select("id, trampa_id, fecha, comio_veneno, cantidad_consumida, cantidad_repuesta, tipo_veneno_repuesto, observaciones")
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
  return ((data ?? []) as unknown as Inspeccion[]).map((i) => ({
    ...i, cantidad_consumida: Number(i.cantidad_consumida), cantidad_repuesta: Number(i.cantidad_repuesta),
  }))
}
