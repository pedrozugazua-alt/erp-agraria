import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import type { Valoracion } from "@/lib/notas-avance-config"

export interface NotaAvanceRow {
  alumno_id: string
  valoracion: Valoracion | null
  observaciones: string | null
}

export interface PlanillaData {
  materias: { id: string; nombre: string }[]
  /** clave `${alumnoId}_${materiaId}` -> valoración */
  celdas: Record<string, Valoracion>
  intCount: Record<string, number>
  recCount: Record<string, number>
  adeCount: Record<string, number>
}

/**
 * Matriz de notas de avance de un curso (todas las materias × alumnos) para
 * lectura rápida tipo planilla. Devuelve datos vacíos si la tabla no existe.
 */
export async function getPlanillaCurso(
  cursoId: string,
  cicloId: string,
  instancia: string,
): Promise<PlanillaData> {
  const empty: PlanillaData = { materias: [], celdas: {}, intCount: {}, recCount: {}, adeCount: {} }
  try {
    const supabase = await createClient()
    const { data: av } = await supabase
      .from("notas_avance")
      .select("alumno_id, materia_id, valoracion, materias(nombre)")
      .eq("curso_id", cursoId)
      .eq("instancia", instancia)

    const avances = (av ?? []) as unknown as {
      alumno_id: string; materia_id: string; valoracion: Valoracion | null; materias: { nombre: string } | null
    }[]

    const matNombre = new Map<string, string>()
    const celdas: Record<string, Valoracion> = {}
    for (const a of avances) {
      if (a.materias) matNombre.set(a.materia_id, a.materias.nombre)
      if (a.valoracion) celdas[`${a.alumno_id}_${a.materia_id}`] = a.valoracion
    }
    const materias = [...matNombre.entries()]
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((x, y) => x.nombre.localeCompare(y.nombre))

    const alumnoIds = [...new Set(avances.map((a) => a.alumno_id))]
    const intCount: Record<string, number> = {}
    const recCount: Record<string, number> = {}
    const adeCount: Record<string, number> = {}
    if (alumnoIds.length) {
      const [{ data: ints }, { data: est }] = await Promise.all([
        supabase.from("intensificaciones").select("alumno_id").eq("ciclo_lectivo_id", cicloId).in("alumno_id", alumnoIds),
        supabase.from("alumnos_materias_estado").select("alumno_id, estado").eq("ciclo_lectivo_id", cicloId).in("alumno_id", alumnoIds),
      ])
      for (const i of (ints ?? []) as { alumno_id: string }[]) intCount[i.alumno_id] = (intCount[i.alumno_id] ?? 0) + 1
      for (const e of (est ?? []) as { alumno_id: string; estado: string }[]) {
        if (e.estado === "recursada") recCount[e.alumno_id] = (recCount[e.alumno_id] ?? 0) + 1
        else adeCount[e.alumno_id] = (adeCount[e.alumno_id] ?? 0) + 1
      }
    }
    return { materias, celdas, intCount, recCount, adeCount }
  } catch {
    return empty
  }
}

/**
 * Notas de avance de un curso + materia + instancia.
 * Devuelve [] si la tabla todavía no existe (ver supabase/notas-avance.sql).
 */
export async function getNotasAvanceCurso(
  cursoId: string,
  materiaId: string,
  instancia: string,
): Promise<NotaAvanceRow[]> {
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from("notas_avance")
      .select("alumno_id, valoracion, observaciones")
      .eq("curso_id", cursoId)
      .eq("materia_id", materiaId)
      .eq("instancia", instancia)
    return (data ?? []) as unknown as NotaAvanceRow[]
  } catch {
    return []
  }
}

export interface ResumenAvanceCurso {
  curso_id: string
  alumnos: number
  /** instancia → conteo por valoración */
  porInstancia: Record<string, { sostenida: number; en_proceso: number; discontinua: number }>
  /** materia → instancia → cantidad de alumnos con valoración cargada */
  porMateria: Record<string, Record<string, number>>
}

/** Panorama de avances por curso (para no arrancar con la pantalla vacía). */
export async function getResumenAvances(cicloId: string, cursoIds: string[]): Promise<Record<string, ResumenAvanceCurso>> {
  const out: Record<string, ResumenAvanceCurso> = {}
  if (!cursoIds.length) return out
  const supabase = await createClient()
  const [notas, insc] = await Promise.all([
    fetchAll<{ curso_id: string; materia_id: string; instancia: string; valoracion: Valoracion | null }>((d, h) =>
      supabase.from("notas_avance").select("curso_id, materia_id, instancia, valoracion")
        .eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)),
    fetchAll<{ curso_id: string }>((d, h) =>
      supabase.from("inscripciones").select("curso_id").eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)),
  ])
  for (const id of cursoIds) out[id] = { curso_id: id, alumnos: 0, porInstancia: {}, porMateria: {} }
  for (const i of insc) out[i.curso_id].alumnos++
  for (const n of notas) {
    if (!n.valoracion) continue
    const r = out[n.curso_id]
    const pi = (r.porInstancia[n.instancia] ??= { sostenida: 0, en_proceso: 0, discontinua: 0 })
    pi[n.valoracion]++
    const pm = (r.porMateria[n.materia_id] ??= {})
    pm[n.instancia] = (pm[n.instancia] ?? 0) + 1
  }
  return out
}
