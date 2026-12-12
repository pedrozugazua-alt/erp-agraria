import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"

export interface PeriodoEvaluacion {
  id: string
  nombre: string
  numero: number
  fecha_inicio: string | null
  fecha_fin: string | null
}

export interface CalificacionRow {
  alumno_id: string
  materia_id: string
  nota: number | null
}

export interface CalificacionBoletinRow {
  materia_id: string
  periodo_id: string
  nota: number | null
}

export async function getPeriodos(
  escuelaId: string,
  cicloId: string
): Promise<PeriodoEvaluacion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("periodos_evaluacion")
    .select("id, nombre, numero, fecha_inicio, fecha_fin")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("numero")
  return (data ?? []) as unknown as PeriodoEvaluacion[]
}

export async function getCalificacionesCurso(
  cursoId: string,
  periodoId: string
): Promise<CalificacionRow[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("calificaciones")
    .select("alumno_id, materia_id, nota")
    .eq("curso_id", cursoId)
    .eq("periodo_id", periodoId)
  return (data ?? []) as unknown as CalificacionRow[]
}

export async function getCalificacionesAlumno(
  alumnoId: string,
  cicloId: string,
  cursoId: string
): Promise<CalificacionBoletinRow[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("calificaciones")
    .select("materia_id, periodo_id, nota")
    .eq("alumno_id", alumnoId)
    .eq("ciclo_lectivo_id", cicloId)
    .eq("curso_id", cursoId)
  return (data ?? []) as unknown as CalificacionBoletinRow[]
}

export async function getTodasCalificacionesCurso(
  cursoId: string,
  cicloId: string
): Promise<(CalificacionRow & { periodo_id: string })[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("calificaciones")
    .select("alumno_id, materia_id, periodo_id, nota")
    .eq("curso_id", cursoId)
    .eq("ciclo_lectivo_id", cicloId)
  return (data ?? []) as unknown as (CalificacionRow & { periodo_id: string })[]
}

export interface ResumenCursoCalif {
  curso_id: string
  alumnos: number
  notas: number
  promedio: number | null
  desaprobadas: number
  /** Alumnos con 5 o más materias desaprobadas (criterio del informe pedagógico). */
  criticos: number
  materias: number
}

/** Panorama por curso para un período: se muestra antes de elegir curso. */
export async function getResumenCursosCalificaciones(
  cicloId: string,
  periodoId: string,
  cursoIds: string[]
): Promise<Map<string, ResumenCursoCalif>> {
  const out = new Map<string, ResumenCursoCalif>()
  if (!cursoIds.length) return out
  const supabase = await createClient()
  const [notas, insc] = await Promise.all([
    fetchAll<{ curso_id: string; alumno_id: string; materia_id: string; nota: number | null }>((d, h) =>
      supabase.from("calificaciones").select("curso_id, alumno_id, materia_id, nota")
        .eq("ciclo_lectivo_id", cicloId).eq("periodo_id", periodoId).in("curso_id", cursoIds).range(d, h)),
    fetchAll<{ curso_id: string }>((d, h) =>
      supabase.from("inscripciones").select("curso_id").eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)),
  ])
  for (const id of cursoIds) out.set(id, { curso_id: id, alumnos: 0, notas: 0, promedio: null, desaprobadas: 0, criticos: 0, materias: 0 })
  for (const i of insc) out.get(i.curso_id)!.alumnos++

  const suma = new Map<string, number>()
  const desapPorAlumno = new Map<string, number>()
  const materias = new Map<string, Set<string>>()
  for (const n of notas) {
    if (n.nota == null) continue
    const r = out.get(n.curso_id)!
    r.notas++
    suma.set(n.curso_id, (suma.get(n.curso_id) ?? 0) + Number(n.nota))
    if (Number(n.nota) < 7) {
      r.desaprobadas++
      const k = `${n.curso_id}|${n.alumno_id}`
      desapPorAlumno.set(k, (desapPorAlumno.get(k) ?? 0) + 1)
    }
    if (!materias.has(n.curso_id)) materias.set(n.curso_id, new Set())
    materias.get(n.curso_id)!.add(n.materia_id)
  }
  for (const [k, n] of desapPorAlumno) if (n >= 5) out.get(k.split("|")[0])!.criticos++
  for (const r of out.values()) {
    r.promedio = r.notas ? (suma.get(r.curso_id) ?? 0) / r.notas : null
    r.materias = materias.get(r.curso_id)?.size ?? 0
  }
  return out
}
