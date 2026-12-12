"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string } | null

export async function crearEventoAlumno(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const alumnoId = formData.get("alumno_id") as string
  const tipo = formData.get("tipo") as string
  const titulo = (formData.get("titulo") as string)?.trim()
  const fecha = (formData.get("fecha") as string) || new Date().toISOString().split("T")[0]

  if (!alumnoId || !tipo || !titulo) {
    return { error: "Alumno, tipo y título son obligatorios" }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("alumnos_eventos").insert({
    escuela_id: escuelaId,
    alumno_id: alumnoId,
    fecha,
    tipo,
    titulo,
    descripcion: (formData.get("descripcion") as string) || null,
    responsable_id: session.user.id,
  })

  if (error) return { error: error.message }
  revalidatePath(`/alumnos/${alumnoId}`)
  return null
}

export async function eliminarEventoAlumno(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("alumnos_eventos").delete().eq("id", formData.get("evento_id") as string)
  revalidatePath(`/alumnos/${formData.get("alumno_id") as string}`)
}
