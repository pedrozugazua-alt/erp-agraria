import { createClient } from "@/lib/supabase/server"
import type { CursoNomina } from "@/lib/queries/nomina"

// ────────────────────────────────────────────────────────────────────────
// Comensales del día, a partir de la lista que toman las preceptoras.
//   · Mediodía = alumnos presentes en la escuela.
//   · Noche    = residentes presentes (los que se quedan a dormir).
// Si un curso todavía no tomó lista se cuenta su matrícula actual como
// estimación y se marca, para que el comedor sepa que el número puede bajar.
// ────────────────────────────────────────────────────────────────────────

export interface CursoListaDia {
  curso_id: string
  label: string
  activos: number
  tomada: boolean
  presentes: number
  ausentes: number
  justificados: number
  residentesPresentes: number
}

export interface ComensalesDia {
  fecha: string
  cursos: CursoListaDia[]
  cursosTomados: number
  mediodia: number
  noche: number
  /** true si algún curso no tomó lista y su número es estimado */
  estimado: boolean
}

export function cursoLabel(c: { anio_cursada: number; division: string }) {
  return c.division === "Única" ? `${c.anio_cursada}°` : `${c.anio_cursada}° ${c.division}`
}

export async function getComensalesDia(cicloId: string, fecha: string, cursos: CursoNomina[]): Promise<ComensalesDia> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("asistencia")
    .select("curso_id, alumno_id, presente, justificado")
    .eq("ciclo_lectivo_id", cicloId)
    .eq("fecha", fecha)

  const reg = new Map<string, { presente: boolean; justificado: boolean }>()
  for (const r of (data ?? []) as { alumno_id: string; presente: boolean; justificado: boolean }[]) {
    reg.set(r.alumno_id, r)
  }

  let mediodia = 0, noche = 0, cursosTomados = 0, estimado = false
  const filas: CursoListaDia[] = cursos.map((c) => {
    const activos = c.alumnos.filter((a) => a.activo)
    const tomada = activos.some((a) => reg.has(a.id))
    let presentes = 0, ausentes = 0, justificados = 0, residentesPresentes = 0
    for (const a of activos) {
      const r = reg.get(a.id)
      // Sin registro en un curso con lista tomada = no se marcó; se lo cuenta presente.
      const presente = tomada ? (r ? r.presente : true) : true
      if (r && !r.presente) { if (r.justificado) justificados++; else ausentes++ }
      if (presente) { presentes++; if (a.residente) residentesPresentes++ }
    }
    if (tomada) cursosTomados++
    else estimado = true
    mediodia += presentes
    noche += residentesPresentes
    return { curso_id: c.id, label: cursoLabel(c), activos: activos.length, tomada, presentes, ausentes, justificados, residentesPresentes }
  })

  return { fecha, cursos: filas, cursosTomados, mediodia, noche, estimado }
}
