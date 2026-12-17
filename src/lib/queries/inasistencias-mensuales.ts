import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"

// Faltas por MES (planilla institucional "Plan de Concurrencia"). Conviven con
// el registro diario de `asistencia`: si un alumno tiene fila mensual para un
// mes, ese mes se cuenta desde acá y se ignoran los días sueltos de ese mes.

export interface InasistenciaMensual {
  alumno_id: string
  anio: number
  mes: number
  faltas: number
  dias_habiles: number | null
}

const COLS = "alumno_id, anio, mes, faltas, dias_habiles"
const parse = (r: InasistenciaMensual) => ({ ...r, faltas: Number(r.faltas), dias_habiles: r.dias_habiles == null ? null : Number(r.dias_habiles) })

export async function getInasistenciasMensualesCurso(cursoId: string, cicloId: string): Promise<InasistenciaMensual[]> {
  const sb = await createClient()
  const { data } = await sb.from("inasistencias_mensuales").select(COLS).eq("curso_id", cursoId).eq("ciclo_lectivo_id", cicloId)
  return ((data ?? []) as InasistenciaMensual[]).map(parse)
}

export async function getInasistenciasMensualesCiclo(cicloId: string, cursoIds: string[]): Promise<InasistenciaMensual[]> {
  if (!cursoIds.length) return []
  const sb = await createClient()
  const out: InasistenciaMensual[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("inasistencias_mensuales").select(COLS).eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(from, from + 999)
    if (error) return out // tabla todavía no creada → sin datos mensuales
    out.push(...((data ?? []) as InasistenciaMensual[]).map(parse))
    if (!data || data.length < 1000) break
  }
  return out
}

/**
 * Ausencias y jornadas por alumno combinando registro diario + mensual.
 * Diario: cada fila es una jornada (ausente si !presente && !justificado).
 * Mensual: `faltas` sobre `dias_habiles` del mes.
 */
export function combinarAusentismo(
  diarios: { alumno_id: string; fecha?: string; presente: boolean; justificado: boolean }[],
  mensuales: InasistenciaMensual[]
): Map<string, { aus: number; total: number }> {
  const out = new Map<string, { aus: number; total: number }>()
  const cubierto = new Set<string>()
  for (const m of mensuales) {
    cubierto.add(`${m.alumno_id}|${m.anio}-${String(m.mes).padStart(2, "0")}`)
    const a = out.get(m.alumno_id) ?? { aus: 0, total: 0 }
    a.aus += m.faltas
    a.total += m.dias_habiles ?? 0
    out.set(m.alumno_id, a)
  }
  for (const r of diarios) {
    if (r.fecha && cubierto.has(`${r.alumno_id}|${r.fecha.slice(0, 7)}`)) continue
    const a = out.get(r.alumno_id) ?? { aus: 0, total: 0 }
    a.total++
    if (!r.presente && !r.justificado) a.aus++
    out.set(r.alumno_id, a)
  }
  return out
}

export interface ResumenAsistenciaCurso {
  curso_id: string
  alumnos: number
  /** % de ausentismo del curso (faltas / jornadas), null si no hay registros */
  pct: number | null
  /** Faltas del 1er cuatrimestre por alumno (para el semáforo de la planilla) */
  alerta: number
  critico: number
  /** Ausentismo por mes (mes → %) */
  porMes: Record<number, number>
}

/** Panorama de concurrencia por curso: diario + planilla mensual. */
export async function getResumenAsistenciaCursos(cicloId: string, cursoIds: string[]): Promise<Record<string, ResumenAsistenciaCurso>> {
  const out: Record<string, ResumenAsistenciaCurso> = {}
  if (!cursoIds.length) return out
  const sb = await createClient()
  const [mensuales, diarios, insc] = await Promise.all([
    fetchAll<InasistenciaMensual & { curso_id: string }>((d, h) =>
      sb.from("inasistencias_mensuales").select(`${COLS}, curso_id`).eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)).catch(() => []),
    fetchAll<{ alumno_id: string; curso_id: string; fecha: string; presente: boolean; justificado: boolean }>((d, h) =>
      sb.from("asistencia").select("alumno_id, curso_id, fecha, presente, justificado").eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)).catch(() => []),
    fetchAll<{ curso_id: string; alumno_id: string }>((d, h) =>
      sb.from("inscripciones").select("curso_id, alumno_id").eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)),
  ])
  for (const id of cursoIds) out[id] = { curso_id: id, alumnos: 0, pct: null, alerta: 0, critico: 0, porMes: {} }
  for (const i of insc) out[i.curso_id].alumnos++

  for (const id of cursoIds) {
    const m = mensuales.filter((x) => x.curso_id === id).map(parse)
    const dd = diarios.filter((x) => x.curso_id === id)
    const tot = [...combinarAusentismo(dd, m).values()].reduce((a, b) => ({ aus: a.aus + b.aus, total: a.total + b.total }), { aus: 0, total: 0 })
    out[id].pct = tot.total ? tot.aus / tot.total : null
    const c1 = new Map<string, number>()
    const mes = new Map<number, { aus: number; total: number }>()
    for (const r of m) {
      if (r.mes >= 3 && r.mes <= 6) c1.set(r.alumno_id, (c1.get(r.alumno_id) ?? 0) + r.faltas)
      const x = mes.get(r.mes) ?? { aus: 0, total: 0 }
      x.aus += r.faltas; x.total += r.dias_habiles ?? 0
      mes.set(r.mes, x)
    }
    for (const f of c1.values()) { if (f >= 25) out[id].critico++; else if (f >= 15) out[id].alerta++ }
    for (const [k, v] of mes) if (v.total) out[id].porMes[k] = v.aus / v.total
  }
  return out
}

/**
 * Faltas por mes que salen del registro DIARIO (para los meses sin planilla):
 * "alumno|mes" → faltas (ausente sin justificar) y jornadas registradas.
 */
export async function getFaltasDiariasPorMes(cursoId: string, cicloId: string): Promise<Record<string, { faltas: number; dias: number }>> {
  const sb = await createClient()
  const rows = await fetchAll<{ alumno_id: string; fecha: string; presente: boolean; justificado: boolean }>((a, b) =>
    sb.from("asistencia").select("alumno_id, fecha, presente, justificado").eq("curso_id", cursoId).eq("ciclo_lectivo_id", cicloId).range(a, b))
  const out: Record<string, { faltas: number; dias: number }> = {}
  for (const r of rows) {
    const k = `${r.alumno_id}|${Number(r.fecha.slice(5, 7))}`
    const x = (out[k] ??= { faltas: 0, dias: 0 })
    x.dias++
    if (!r.presente && !r.justificado) x.faltas++
  }
  return out
}
