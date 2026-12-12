import { createClient } from "@/lib/supabase/server"

export interface HuertaCantero {
  id: string
  nombre: string
  tipo: string
  superficie_m2: number | null
  estado: string
  descripcion: string | null
}

export interface HuertaCultivo {
  id: string
  cantero_id: string | null
  cantero_nombre: string | null
  cantero_superficie_m2: number | null
  especie: string
  variedad: string | null
  fecha_siembra: string | null
  fecha_trasplante: string | null
  fecha_cosecha_estimada: string | null
  cantidad_plantas: number | null
  origen_semilla: string | null
  estado: string
  fecha_cierre: string | null
  observaciones: string | null
}

export interface HuertaCosecha {
  id: string
  cultivo_id: string
  especie: string
  variedad: string | null
  cantero_nombre: string | null
  fecha: string
  kg_cosechados: number
  calidad: string | null
  destino: string | null
  precio_kg: number | null
  observaciones: string | null
}

export interface HuertaLabor {
  id: string
  cantero_id: string | null
  cantero_nombre: string | null
  cultivo_id: string | null
  cultivo_especie: string | null
  tipo: string
  fecha: string
  descripcion: string
  insumo: string | null
  cantidad_insumo: string | null
  observaciones: string | null
}

export async function getHuertaCanteros(entornoId: string): Promise<HuertaCantero[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("huerta_canteros")
    .select("id, nombre, tipo, superficie_m2, estado, descripcion")
    .eq("entorno_id", entornoId)
    .order("nombre")
  return (data ?? []) as unknown as HuertaCantero[]
}

export async function getHuertaCultivos(entornoId: string, cicloId: string): Promise<HuertaCultivo[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("huerta_cultivos")
    .select("*, huerta_canteros(nombre, superficie_m2)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha_siembra", { ascending: false })

  return (data ?? []).map((c) => {
    const cantero = c.huerta_canteros as unknown as { nombre: string; superficie_m2: number | null } | null
    return {
      id: c.id,
      cantero_id: c.cantero_id,
      cantero_nombre: cantero?.nombre ?? null,
      cantero_superficie_m2: cantero?.superficie_m2 ?? null,
      especie: c.especie,
      variedad: c.variedad,
      fecha_siembra: c.fecha_siembra,
      fecha_trasplante: c.fecha_trasplante,
      fecha_cosecha_estimada: c.fecha_cosecha_estimada,
      cantidad_plantas: c.cantidad_plantas,
      origen_semilla: c.origen_semilla,
      estado: c.estado,
      fecha_cierre: c.fecha_cierre,
      observaciones: c.observaciones,
    }
  })
}

export async function getHuertaCosechas(entornoId: string, cicloId: string): Promise<HuertaCosecha[]> {
  const sb = await createClient()

  const { data: cultivoRows } = await sb
    .from("huerta_cultivos")
    .select("id, especie, variedad, cantero_id, huerta_canteros(nombre)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)

  const cultivoIds = cultivoRows?.map((c) => c.id) ?? []
  if (!cultivoIds.length) return []

  const cultivoMap = new Map(
    (cultivoRows ?? []).map((c) => [
      c.id,
      {
        especie: c.especie,
        variedad: c.variedad as string | null,
        cantero_nombre: (c.huerta_canteros as unknown as { nombre: string } | null)?.nombre ?? null,
      },
    ])
  )

  const { data } = await sb
    .from("huerta_cosechas")
    .select("*")
    .in("cultivo_id", cultivoIds)
    .order("fecha", { ascending: false })

  return (data ?? []).map((h) => ({
    ...h,
    especie: cultivoMap.get(h.cultivo_id)?.especie ?? "—",
    variedad: cultivoMap.get(h.cultivo_id)?.variedad ?? null,
    cantero_nombre: cultivoMap.get(h.cultivo_id)?.cantero_nombre ?? null,
  })) as unknown as HuertaCosecha[]
}

export async function getHuertaLabores(entornoId: string, cicloId: string): Promise<HuertaLabor[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("huerta_labores")
    .select("*, huerta_canteros(nombre), huerta_cultivos(especie)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((l) => ({
    id: l.id,
    cantero_id: l.cantero_id,
    cantero_nombre: (l.huerta_canteros as unknown as { nombre: string } | null)?.nombre ?? null,
    cultivo_id: l.cultivo_id,
    cultivo_especie: (l.huerta_cultivos as unknown as { especie: string } | null)?.especie ?? null,
    tipo: l.tipo,
    fecha: l.fecha,
    descripcion: l.descripcion,
    insumo: l.insumo,
    cantidad_insumo: l.cantidad_insumo,
    observaciones: l.observaciones,
  }))
}
