import { createClient } from "@/lib/supabase/server"

export type EstadoAsistencia = "presente" | "ausente" | "justificado" | null

export interface RegistroAsistencia {
  alumno_id: string
  fecha: string
  presente: boolean
  justificado: boolean
}

export interface EstadisticaAlumno {
  alumno_id: string
  nombre: string
  apellido: string
  presentes: number
  ausentes: number
  justificados: number
  total: number
  pct: number
}

export async function getAlumnosDeCurso(
  cursoId: string,
  cicloId: string
): Promise<{ id: string; nombre: string; apellido: string; residente: boolean }[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("inscripciones")
    .select("alumnos!inner(id, nombre, apellido, activo, residente)")
    .eq("curso_id", cursoId)
    .eq("ciclo_lectivo_id", cicloId)

  type A = { id: string; nombre: string; apellido: string; activo: boolean; residente: boolean | null }
  // Las bajas (pase, abandono) no se toman lista.
  const alumnos = ((data ?? []) as unknown as { alumnos: A }[])
    .map((ins) => ins.alumnos)
    .filter((a) => a && a.activo !== false)
    .map((a) => ({ id: a.id, nombre: a.nombre, apellido: a.apellido, residente: a.residente === true }))

  return alumnos.sort((a, b) => a.apellido.localeCompare(b.apellido) || a.nombre.localeCompare(b.nombre))
}

export async function getAsistenciaSemana(
  cursoId: string,
  fechaInicio: string,
  fechaFin: string
): Promise<RegistroAsistencia[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("asistencia")
    .select("alumno_id, fecha, presente, justificado")
    .eq("curso_id", cursoId)
    .gte("fecha", fechaInicio)
    .lte("fecha", fechaFin)

  return (data ?? []) as unknown as RegistroAsistencia[]
}

export async function getEstadisticasCiclo(
  cursoId: string,
  cicloId: string,
  alumnos: { id: string; nombre: string; apellido: string }[]
): Promise<EstadisticaAlumno[]> {
  if (!alumnos.length) return []

  const supabase = await createClient()
  const { data } = await supabase
    .from("asistencia")
    .select("alumno_id, presente, justificado")
    .eq("curso_id", cursoId)
    .eq("ciclo_lectivo_id", cicloId)

  type Row = { alumno_id: string; presente: boolean; justificado: boolean }
  const byAlumno = ((data ?? []) as unknown as Row[]).reduce<
    Record<string, { presentes: number; ausentes: number; justificados: number }>
  >((acc, r) => {
    if (!acc[r.alumno_id]) acc[r.alumno_id] = { presentes: 0, ausentes: 0, justificados: 0 }
    if (r.presente) acc[r.alumno_id].presentes++
    else if (r.justificado) acc[r.alumno_id].justificados++
    else acc[r.alumno_id].ausentes++
    return acc
  }, {})

  return alumnos.map((a) => {
    const counts = byAlumno[a.id] ?? { presentes: 0, ausentes: 0, justificados: 0 }
    const total = counts.presentes + counts.ausentes + counts.justificados
    return {
      alumno_id: a.id,
      nombre: a.nombre,
      apellido: a.apellido,
      presentes: counts.presentes,
      ausentes: counts.ausentes,
      justificados: counts.justificados,
      total,
      pct: total > 0 ? Math.round((counts.presentes / total) * 100) : 0,
    }
  }).sort((a, b) => a.pct - b.pct)
}
