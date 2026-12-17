"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { gate } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"

const PUEDE_EDITAR = ["directora", "preceptora", "administrativo", "director_provincial", "inspector", "jefe_area", "maestro_seccion"]

/**
 * Faltas de un alumno en un mes (planilla de concurrencia). Con `faltas = null`
 * se borra la fila y el mes vuelve a contarse desde la asistencia diaria.
 */
export async function guardarInasistenciaMensual(a: { cursoId: string; cicloId: string; anio: number; alumnoId: string; mes: number; faltas: number | null }): Promise<{ error?: string }> {
  const g = await gate("asistencia")
  if (!editarModulo("asistencia", g.rol, g.permisos, PUEDE_EDITAR)) return { error: "Tu rol no puede cargar asistencia" }
  if (!(a.mes >= 1 && a.mes <= 12)) return { error: "Mes inválido" }
  if (a.faltas != null && !(a.faltas >= 0 && a.faltas <= 31)) return { error: "Las faltas van de 0 a 31" }
  const sb = await createClient()
  const base = sb.from("inasistencias_mensuales")
  const { data: ex } = await base.select("id").eq("alumno_id", a.alumnoId).eq("ciclo_lectivo_id", a.cicloId).eq("mes", a.mes).limit(1)
  const id = (ex?.[0] as { id: string } | undefined)?.id
  let error: { message: string } | null = null
  if (a.faltas == null) {
    if (id) ({ error } = await sb.from("inasistencias_mensuales").delete().eq("id", id))
  } else if (id) {
    ({ error } = await sb.from("inasistencias_mensuales").update({ faltas: a.faltas, curso_id: a.cursoId }).eq("id", id))
  } else {
    ({ error } = await sb.from("inasistencias_mensuales").insert({
      escuela_id: g.escuelaId, ciclo_lectivo_id: a.cicloId, curso_id: a.cursoId, alumno_id: a.alumnoId, anio: a.anio, mes: a.mes, faltas: a.faltas,
    }))
  }
  if (error) return { error: error.message }
  revalidatePath("/asistencia")
  return {}
}
