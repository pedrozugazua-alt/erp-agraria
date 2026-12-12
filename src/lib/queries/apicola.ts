import { createClient } from "@/lib/supabase/server"

export interface ApicolaColmena {
  id: string
  codigo: string
  tipo: string
  ubicacion: string | null
  activa: boolean
  fecha_instalacion: string | null
  observaciones: string | null
}

export interface ApicolaRevision {
  id: string
  colmena_id: string
  colmena_codigo: string
  fecha: string
  estado_reina: string | null
  cuadros_cria: number | null
  cuadros_miel: number | null
  nivel_varroa: string | null
  comportamiento: string | null
  observaciones: string | null
}

export interface ApicolaCosecha {
  id: string
  colmena_id: string | null
  colmena_codigo: string | null
  fecha: string
  kg_cosechados: number
  tipo_miel: string | null
  destino: string | null
  precio_kg: number | null
  observaciones: string | null
}

export interface ApicolaSanidad {
  id: string
  colmena_id: string | null
  colmena_codigo: string | null
  fecha: string
  tipo: string
  producto: string | null
  dosis: string | null
  observaciones: string | null
}

export async function getApicolaColmenas(entornoId: string): Promise<ApicolaColmena[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("apicola_colmenas")
    .select("id, codigo, tipo, ubicacion, activa, fecha_instalacion, observaciones")
    .eq("entorno_id", entornoId)
    .order("codigo")
  return (data ?? []) as unknown as ApicolaColmena[]
}

export async function getApicolaRevisiones(entornoId: string, cicloId: string): Promise<ApicolaRevision[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("apicola_revisiones")
    .select("*, apicola_colmenas(codigo)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => ({
    id: r.id,
    colmena_id: r.colmena_id,
    colmena_codigo: (r.apicola_colmenas as unknown as { codigo: string } | null)?.codigo ?? "—",
    fecha: r.fecha,
    estado_reina: r.estado_reina,
    cuadros_cria: r.cuadros_cria,
    cuadros_miel: r.cuadros_miel,
    nivel_varroa: r.nivel_varroa,
    comportamiento: r.comportamiento,
    observaciones: r.observaciones,
  }))
}

export async function getApicolaCosechas(entornoId: string, cicloId: string): Promise<ApicolaCosecha[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("apicola_cosechas")
    .select("*, apicola_colmenas(codigo)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => ({
    id: r.id,
    colmena_id: r.colmena_id,
    colmena_codigo: (r.apicola_colmenas as unknown as { codigo: string } | null)?.codigo ?? null,
    fecha: r.fecha,
    kg_cosechados: r.kg_cosechados,
    tipo_miel: r.tipo_miel,
    destino: r.destino,
    precio_kg: r.precio_kg,
    observaciones: r.observaciones,
  }))
}

export async function getApicolaSanidad(entornoId: string, cicloId: string): Promise<ApicolaSanidad[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("apicola_sanidad")
    .select("*, apicola_colmenas(codigo)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => ({
    id: r.id,
    colmena_id: r.colmena_id,
    colmena_codigo: (r.apicola_colmenas as unknown as { codigo: string } | null)?.codigo ?? null,
    fecha: r.fecha,
    tipo: r.tipo,
    producto: r.producto,
    dosis: r.dosis,
    observaciones: r.observaciones,
  }))
}
