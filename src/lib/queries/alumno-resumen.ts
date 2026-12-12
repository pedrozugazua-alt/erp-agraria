import { createClient } from "@/lib/supabase/server"
import { combinarAusentismo, getInasistenciasMensualesCiclo, type InasistenciaMensual } from "@/lib/queries/inasistencias-mensuales"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { getAlertasPedagogicas, type AlertaAlumno } from "@/lib/queries/alertas"

// Dashboard del alumno: asistencia (diaria + planilla mensual) y su alerta.

export interface MesAsistencia { anio: number; mes: number; faltas: number; dias: number | null }

export interface AsistenciaAlumno {
  faltas: number
  jornadas: number
  pctAsistencia: number | null
  porMes: MesAsistencia[]
  ausenciasRecientes: { fecha: string; justificado: boolean }[]
}

export async function getAsistenciaAlumno(alumnoId: string, cicloId: string): Promise<AsistenciaAlumno> {
  const sb = await createClient()
  const [{ data: diarios }, { data: mensuales }] = await Promise.all([
    sb.from("asistencia").select("alumno_id, fecha, presente, justificado")
      .eq("alumno_id", alumnoId).eq("ciclo_lectivo_id", cicloId).order("fecha", { ascending: false }),
    sb.from("inasistencias_mensuales").select("alumno_id, anio, mes, faltas, dias_habiles")
      .eq("alumno_id", alumnoId).eq("ciclo_lectivo_id", cicloId),
  ])
  const d = (diarios ?? []) as { alumno_id: string; fecha: string; presente: boolean; justificado: boolean }[]
  const m = ((mensuales ?? []) as InasistenciaMensual[]).map((r) => ({ ...r, faltas: Number(r.faltas) }))

  const tot = combinarAusentismo(d, m).get(alumnoId) ?? { aus: 0, total: 0 }

  // Por mes: la planilla mensual manda; los meses sin planilla salen del registro diario.
  const porMes = new Map<string, MesAsistencia>()
  for (const r of m) porMes.set(`${r.anio}-${r.mes}`, { anio: r.anio, mes: r.mes, faltas: r.faltas, dias: r.dias_habiles })
  for (const r of d) {
    const anio = Number(r.fecha.slice(0, 4)), mes = Number(r.fecha.slice(5, 7))
    const k = `${anio}-${mes}`
    if (m.some((x) => x.anio === anio && x.mes === mes)) continue
    const acc = porMes.get(k) ?? { anio, mes, faltas: 0, dias: 0 }
    acc.dias = (acc.dias ?? 0) + 1
    if (!r.presente && !r.justificado) acc.faltas++
    porMes.set(k, acc)
  }

  return {
    faltas: tot.aus,
    jornadas: tot.total,
    pctAsistencia: tot.total ? Math.round(((tot.total - tot.aus) / tot.total) * 100) : null,
    porMes: [...porMes.values()].sort((a, b) => a.anio - b.anio || a.mes - b.mes),
    ausenciasRecientes: d.filter((r) => !r.presente).slice(0, 15).map((r) => ({ fecha: r.fecha, justificado: r.justificado })),
  }
}

export async function getCursoIdAlumno(alumnoId: string, cicloId: string): Promise<string | null> {
  const sb = await createClient()
  const { data } = await sb.from("inscripciones").select("curso_id").eq("alumno_id", alumnoId).eq("ciclo_lectivo_id", cicloId).limit(1)
  return (data?.[0]?.curso_id as string | undefined) ?? null
}

export async function getAlertaAlumno(escuelaId: string, cicloId: string, cursoId: string, alumnoId: string): Promise<AlertaAlumno | null> {
  const data = await getAlertasPedagogicas(escuelaId, cicloId, { cursoId })
  return data.alumnos.find((a) => a.alumno_id === alumnoId) ?? null
}

/** % de asistencia por alumno en todo el ciclo (registro diario + planilla mensual). */
export async function getAsistenciaPctAlumnos(cicloId: string, cursoIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (!cursoIds.length) return out
  const sb = await createClient()
  const [diarios, mensuales] = await Promise.all([
    fetchAll<{ alumno_id: string; fecha: string; presente: boolean; justificado: boolean }>((d, h) =>
      sb.from("asistencia").select("alumno_id, fecha, presente, justificado").eq("ciclo_lectivo_id", cicloId).in("curso_id", cursoIds).range(d, h)).catch(() => []),
    getInasistenciasMensualesCiclo(cicloId, cursoIds).catch(() => []),
  ])
  for (const [id, a] of combinarAusentismo(diarios, mensuales)) {
    if (a.total > 0) out.set(id, Math.round(((a.total - a.aus) / a.total) * 100))
  }
  return out
}
