import { createClient } from "@/lib/supabase/server"

export type TareaProgramada = {
  id: string
  entorno_id: string
  titulo: string
  descripcion: string | null
  tipo: string
  fecha_prevista: string
  completada: boolean
  fecha_realizada: string | null
  observaciones: string | null
  origen_tipo: string | null
  origen_id: string | null
  origen_descripcion: string | null
  prioridad: string
  created_at: string
  individuo_id: string | null
  individuo_tipo: string | null
  producto_aplicado: string | null
  dosis_aplicada: string | null
  producto_sugerido: string | null
  dosis_sugerida: string | null
  entornos?: { nombre: string; tipo: string } | null
}

export async function getTareasEntorno(
  entornoId: string,
  incluirCompletadas = false
): Promise<TareaProgramada[]> {
  const sb = await createClient()
  let q = sb
    .from("tareas_programadas")
    .select("*")
    .eq("entorno_id", entornoId)
    .is("individuo_id", null)
    .order("fecha_prevista", { ascending: true })

  if (!incluirCompletadas) q = q.eq("completada", false)

  const { data } = await q
  return (data ?? []) as TareaProgramada[]
}

export async function getTareasIndividuosEntorno(entornoId: string): Promise<TareaProgramada[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("tareas_programadas")
    .select("*")
    .eq("entorno_id", entornoId)
    .not("individuo_id", "is", null)
    .order("fecha_prevista", { ascending: true })
  return (data ?? []) as TareaProgramada[]
}

export async function getTareasProximas(
  escuelaId: string,
  dias = 14
): Promise<TareaProgramada[]> {
  const sb = await createClient()
  const hoy = new Date().toISOString().split("T")[0]
  const limite = new Date(Date.now() + dias * 86_400_000).toISOString().split("T")[0]

  const { data } = await sb
    .from("tareas_programadas")
    .select("*, entornos(nombre, tipo)")
    .eq("escuela_id", escuelaId)
    .eq("completada", false)
    .lte("fecha_prevista", limite)
    .order("fecha_prevista", { ascending: true })
    .limit(30)

  return (data ?? []) as TareaProgramada[]
}

export async function getTareasVencidas(escuelaId: string): Promise<TareaProgramada[]> {
  const sb = await createClient()
  const hoy = new Date().toISOString().split("T")[0]

  const { data } = await sb
    .from("tareas_programadas")
    .select("*, entornos(nombre, tipo)")
    .eq("escuela_id", escuelaId)
    .eq("completada", false)
    .lt("fecha_prevista", hoy)
    .order("fecha_prevista", { ascending: true })
    .limit(20)

  return (data ?? []) as TareaProgramada[]
}
