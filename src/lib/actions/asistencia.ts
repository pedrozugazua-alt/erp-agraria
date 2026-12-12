"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import type { EstadoAsistencia } from "@/lib/queries/asistencia"
import { hoyISO } from "@/lib/utils"

async function getEscuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

export async function registrarAsistencia(
  cursoId: string,
  cicloId: string,
  alumnoId: string,
  fecha: string,
  estado: EstadoAsistencia
): Promise<{ error?: string } | null> {
  const escuelaId = await getEscuelaId()
  if (!escuelaId) return { error: "No autorizado" }
  if (fecha > hoyISO()) return { error: "No se puede tomar lista de un día futuro" }

  const supabase = await createClient()

  if (!estado) {
    await supabase
      .from("asistencia")
      .delete()
      .eq("curso_id", cursoId)
      .eq("alumno_id", alumnoId)
      .eq("fecha", fecha)
    revalidatePath("/asistencia")
    return null
  }

  const { error } = await supabase.from("asistencia").upsert(
    {
      escuela_id: escuelaId,
      ciclo_lectivo_id: cicloId,
      curso_id: cursoId,
      alumno_id: alumnoId,
      fecha,
      presente: estado === "presente",
      justificado: estado === "justificado",
    },
    { onConflict: "curso_id,alumno_id,fecha" }
  )

  if (error) return { error: error.message }
  revalidatePath("/asistencia")
  return null
}

export async function marcarTodosPresente(
  cursoId: string,
  cicloId: string,
  fecha: string,
  alumnoIds: string[]
): Promise<void> {
  const escuelaId = await getEscuelaId()
  if (!escuelaId || !alumnoIds.length || fecha > hoyISO()) return

  const supabase = await createClient()
  await supabase.from("asistencia").upsert(
    alumnoIds.map((alumnoId) => ({
      escuela_id: escuelaId,
      ciclo_lectivo_id: cicloId,
      curso_id: cursoId,
      alumno_id: alumnoId,
      fecha,
      presente: true,
      justificado: false,
    })),
    { onConflict: "curso_id,alumno_id,fecha" }
  )
  revalidatePath("/asistencia")
}
