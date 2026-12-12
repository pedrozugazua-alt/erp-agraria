"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import type { Resultado } from "@/lib/intensificacion-config"

async function getCtx() {
  const session = await getSession()
  const escuelaId = session?.roles[0]?.escuela_id
  return { session, escuelaId }
}

export async function crearIntensificacion(
  _prev: { error: string } | null,
  formData: FormData,
): Promise<{ error: string } | null> {
  const { session, escuelaId } = await getCtx()
  if (!escuelaId || !session) return { error: "No autorizado" }

  const cicloId = formData.get("ciclo_lectivo_id") as string
  const alumnoId = formData.get("alumno_id") as string
  const materiaId = formData.get("materia_id") as string
  const instancia = formData.get("instancia") as string
  const docenteId = (formData.get("docente_id") as string) || null
  const fecha = (formData.get("fecha") as string) || null
  const observaciones = (formData.get("observaciones") as string)?.trim() || null

  if (!alumnoId || !materiaId || !instancia) return { error: "Faltan datos obligatorios (alumno, materia, instancia)." }

  const supabase = await createClient()

  // Derivar curso actual del alumno para el ciclo
  const { data: insc } = await supabase
    .from("inscripciones")
    .select("curso_id")
    .eq("alumno_id", alumnoId)
    .eq("ciclo_lectivo_id", cicloId)
    .maybeSingle()
  const cursoId = (insc as { curso_id: string } | null)?.curso_id ?? null

  const { error } = await supabase.from("intensificaciones").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: cicloId,
    alumno_id: alumnoId,
    materia_id: materiaId,
    curso_id: cursoId,
    instancia,
    docente_id: docenteId,
    fecha,
    observaciones,
    resultado: "pendiente",
    registrado_por: session.user.id,
  })

  if (error) {
    if (error.message.includes("duplicate") || error.code === "23505")
      return { error: "Ya existe una intensificación para ese alumno, materia e instancia." }
    if (error.message.includes("intensificaciones"))
      return { error: "Falta crear la tabla. Corré supabase/intensificacion.sql en Supabase." }
    return { error: error.message }
  }

  revalidatePath("/intensificacion")
  return null
}

export async function actualizarResultado(
  id: string,
  resultado: Resultado,
  nota: number | null,
): Promise<{ error?: string } | null> {
  const { escuelaId } = await getCtx()
  if (!escuelaId) return { error: "No autorizado" }

  const supabase = await createClient()
  const { error } = await supabase
    .from("intensificaciones")
    .update({ resultado, nota, updated_at: new Date().toISOString() })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/intensificacion")
  return null
}

export async function eliminarIntensificacion(id: string): Promise<{ error?: string } | null> {
  const { escuelaId } = await getCtx()
  if (!escuelaId) return { error: "No autorizado" }

  const supabase = await createClient()
  const { error } = await supabase.from("intensificaciones").delete().eq("id", id)
  if (error) return { error: error.message }
  revalidatePath("/intensificacion")
  return null
}
