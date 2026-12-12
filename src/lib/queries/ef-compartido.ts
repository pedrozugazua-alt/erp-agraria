import { createClient } from "@/lib/supabase/server"

export interface DiagnosticoEF {
  id: string
  entorno_id: string
  ciclo_lectivo_id: string
  situacion_actual: string | null
  objetivos: string | null
  recursos_disponibles: string | null
  observaciones: string | null
  updated_at: string
}

export interface PlanificacionRow {
  id: string
  semana_numero: number | null
  fecha_inicio: string | null
  fecha_fin: string | null
  tema: string
  actividades: string | null
  alumnos_previstos: number | null
  observaciones: string | null
  created_at: string
}

/** Operación económica del entorno (tabla ef_operaciones). */
export interface OperacionEFRow {
  id: string
  fecha: string
  tipo: "ingreso" | "egreso"
  categoria: string
  articulo: string
  cantidad: number | null
  unidad: string | null
  costo_unitario: number | null
  total: number | null
  observacion: string | null
}

export async function getDiagnostico(
  entornoId: string,
  cicloLectivoId: string
): Promise<DiagnosticoEF | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ef_diagnostico")
    .select("id, entorno_id, ciclo_lectivo_id, situacion_actual, objetivos, recursos_disponibles, observaciones, updated_at")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloLectivoId)
    .maybeSingle()
  return data as unknown as DiagnosticoEF | null
}

export async function getPlanificacion(
  entornoId: string,
  cicloLectivoId: string
): Promise<PlanificacionRow[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ef_planificacion")
    .select("id, semana_numero, fecha_inicio, fecha_fin, tema, actividades, alumnos_previstos, observaciones, created_at")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloLectivoId)
    .order("semana_numero", { ascending: true, nullsFirst: false })
    .order("created_at")
  return (data ?? []) as unknown as PlanificacionRow[]
}

export async function getOperacionesEF(
  entornoId: string,
  cicloLectivoId: string
): Promise<OperacionEFRow[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ef_operaciones")
    .select("id, fecha, tipo, categoria, articulo, cantidad, unidad, costo_unitario, total, observacion")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloLectivoId)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as OperacionEFRow[]
}
