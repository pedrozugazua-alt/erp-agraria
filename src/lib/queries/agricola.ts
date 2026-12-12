import { createClient } from "@/lib/supabase/server"

export interface AgricolaLote {
  id: string
  nombre: string
  superficie_ha: number | null
  tipo_suelo: string | null
  descripcion: string | null
  geojson: object | null
}

export interface AgricolaCampana {
  id: string
  lote_id: string | null
  lote_nombre: string | null
  lote_superficie_ha: number | null
  especie: string
  variedad: string | null
  fecha_siembra: string | null
  fecha_cosecha_estimada: string | null
  superficie_sembrada_ha: number | null
  densidad_siembra: string | null
  estado: string
  observaciones: string | null
  created_at: string
}

export interface AgricolaCosecha {
  id: string
  campana_id: string
  especie: string
  variedad: string | null
  lote_nombre: string | null
  superficie_sembrada_ha: number | null
  fecha: string
  kg_cosechados: number
  humedad_pct: number | null
  destino: string | null
  precio_ton: number | null
  observaciones: string | null
}

export interface AgricolaLabor {
  id: string
  tipo: string
  fecha: string
  descripcion: string
  lote_id: string | null
  lote_nombre: string | null
  campana_id: string | null
  campana_especie: string | null
  campana_variedad: string | null
  insumo: string | null
  cantidad_insumo: string | null
  unidad_insumo: string | null
  maquinaria: string | null
  observaciones: string | null
}

export async function getAgricolaLotes(entornoId: string): Promise<AgricolaLote[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("agricola_lotes")
    .select("id, nombre, superficie_ha, tipo_suelo, descripcion, geojson")
    .eq("entorno_id", entornoId)
    .order("nombre")
  return (data ?? []) as unknown as AgricolaLote[]
}

export interface ParcelaMapeada {
  id: string
  nombre: string
  entorno: string | null
  geojson: object
  entorno_id?: string | null
  superficie_ha?: number | null
}

/** Parcelas agrícolas con contorno dibujado (para el mapa unificado de /lotes). */
export async function getParcelasAgricolasMapeadas(escuelaId: string): Promise<ParcelaMapeada[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("agricola_lotes")
    .select("id, nombre, geojson, superficie_ha, entorno_id, entornos(nombre)")
    .eq("escuela_id", escuelaId)
    .not("geojson", "is", null)
  return (data ?? []).map((p: Record<string, unknown>) => ({
    id: p.id as string,
    nombre: p.nombre as string,
    entorno: (p.entornos as { nombre: string } | null)?.nombre ?? null,
    geojson: p.geojson as object,
    entorno_id: (p.entorno_id as string | null) ?? null,
    superficie_ha: p.superficie_ha == null ? null : Number(p.superficie_ha),
  }))
}

export async function getAgricolaCampanas(entornoId: string, cicloId: string): Promise<AgricolaCampana[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("agricola_campanas")
    .select("*, agricola_lotes(nombre, superficie_ha)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("created_at", { ascending: false })

  return (data ?? []).map((r) => {
    const lote = r.agricola_lotes as unknown as { nombre: string; superficie_ha: number | null } | null
    return {
      id: r.id,
      lote_id: r.lote_id,
      lote_nombre: lote?.nombre ?? null,
      lote_superficie_ha: lote?.superficie_ha ?? null,
      especie: r.especie,
      variedad: r.variedad,
      fecha_siembra: r.fecha_siembra,
      fecha_cosecha_estimada: r.fecha_cosecha_estimada,
      superficie_sembrada_ha: r.superficie_sembrada_ha,
      densidad_siembra: r.densidad_siembra,
      estado: r.estado,
      observaciones: r.observaciones,
      created_at: r.created_at,
    }
  })
}

export async function getAgricolaCosechas(entornoId: string, cicloId: string): Promise<AgricolaCosecha[]> {
  const sb = await createClient()

  const { data: campanas } = await sb
    .from("agricola_campanas")
    .select("id, especie, variedad, superficie_sembrada_ha, agricola_lotes(nombre)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)

  const campanaIds = (campanas ?? []).map((c) => c.id)
  if (!campanaIds.length) return []

  const campanaMap = new Map(
    (campanas ?? []).map((c) => [
      c.id,
      {
        especie: c.especie as string,
        variedad: c.variedad as string | null,
        superficie_sembrada_ha: c.superficie_sembrada_ha as number | null,
        lote_nombre: (c.agricola_lotes as unknown as { nombre: string } | null)?.nombre ?? null,
      },
    ])
  )

  const { data } = await sb
    .from("agricola_cosechas")
    .select("*")
    .in("campana_id", campanaIds)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => {
    const c = campanaMap.get(r.campana_id)
    return {
      id: r.id,
      campana_id: r.campana_id,
      especie: c?.especie ?? "—",
      variedad: c?.variedad ?? null,
      lote_nombre: c?.lote_nombre ?? null,
      superficie_sembrada_ha: c?.superficie_sembrada_ha ?? null,
      fecha: r.fecha,
      kg_cosechados: r.kg_cosechados,
      humedad_pct: r.humedad_pct,
      destino: r.destino,
      precio_ton: r.precio_ton,
      observaciones: r.observaciones,
    }
  }) as AgricolaCosecha[]
}

export async function getAgricolaLabores(entornoId: string, cicloId: string): Promise<AgricolaLabor[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("agricola_labores")
    .select("*, agricola_lotes(nombre), agricola_campanas(especie, variedad)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => ({
    id: r.id,
    tipo: r.tipo,
    fecha: r.fecha,
    descripcion: r.descripcion,
    lote_id: r.lote_id,
    lote_nombre: (r.agricola_lotes as unknown as { nombre: string } | null)?.nombre ?? null,
    campana_id: r.campana_id,
    campana_especie: (r.agricola_campanas as unknown as { especie: string; variedad: string | null } | null)?.especie ?? null,
    campana_variedad: (r.agricola_campanas as unknown as { especie: string; variedad: string | null } | null)?.variedad ?? null,
    insumo: r.insumo,
    cantidad_insumo: r.cantidad_insumo,
    unidad_insumo: r.unidad_insumo,
    maquinaria: r.maquinaria,
    observaciones: r.observaciones,
  }))
}
