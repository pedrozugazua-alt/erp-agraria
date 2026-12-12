"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string } | null

/**
 * Upsert: setea/actualiza el estado de UNA materia para un alumno en un ciclo dado.
 * Si ya existe el registro (alumno + materia + ciclo) → update; si no → insert.
 */
export async function setMateriaEstado(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const alumnoId = formData.get("alumno_id") as string
  const materiaId = formData.get("materia_id") as string
  const cicloId = (formData.get("ciclo_lectivo_id") as string) || null
  const estado = (formData.get("estado") as string) || "cursando"
  const notaRaw = formData.get("nota_final") as string
  const fechaAprobacion = (formData.get("fecha_aprobacion") as string) || null
  const observaciones = (formData.get("observaciones") as string) || null

  if (!alumnoId || !materiaId) return { error: "Alumno y materia son obligatorios" }

  const nota = notaRaw && !isNaN(Number(notaRaw)) ? Number(notaRaw) : null
  const supabase = await createClient()

  // Buscar registro existente
  const { data: existente } = await supabase
    .from("alumnos_materias_estado")
    .select("id")
    .eq("alumno_id", alumnoId)
    .eq("materia_id", materiaId)
    .eq("ciclo_lectivo_id", cicloId)
    .maybeSingle()

  if (existente) {
    const { error } = await supabase
      .from("alumnos_materias_estado")
      .update({
        estado, nota_final: nota, fecha_aprobacion: fechaAprobacion, observaciones,
        registrado_por: session.user.id, updated_at: new Date().toISOString(),
      })
      .eq("id", (existente as { id: string }).id)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from("alumnos_materias_estado").insert({
      escuela_id: escuelaId, alumno_id: alumnoId, materia_id: materiaId, ciclo_lectivo_id: cicloId,
      estado, nota_final: nota, fecha_aprobacion: fechaAprobacion, observaciones,
      registrado_por: session.user.id,
    })
    if (error) return { error: error.message }
  }

  revalidatePath(`/alumnos/${alumnoId}`)
  return null
}

export async function eliminarMateriaEstado(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("alumnos_materias_estado").delete().eq("id", formData.get("estado_id") as string)
  revalidatePath(`/alumnos/${formData.get("alumno_id") as string}`)
}
