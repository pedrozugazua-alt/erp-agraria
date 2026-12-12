"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

/** Guarda el orden de las materias de un año (vale para todas sus divisiones). */
export async function guardarOrdenMaterias(anioCursada: number, materiaIds: string[]): Promise<{ error?: string }> {
  const session = await getSession()
  const escuelaId = session?.roles[0]?.escuela_id
  if (!escuelaId) return { error: "Tu sesión se cerró" }
  const supabase = await createClient()
  const { error } = await supabase.from("orden_materias").upsert(
    { escuela_id: escuelaId, anio_cursada: anioCursada, materia_ids: materiaIds, updated_at: new Date().toISOString() },
    { onConflict: "escuela_id,anio_cursada" },
  )
  if (error) {
    if (/orden_materias/.test(error.message) && /(exist|schema cache)/i.test(error.message)) return { error: "Falta activar el orden de materias: hay que correr 20261212_orden_materias.sql en Supabase" }
    return { error: error.message }
  }
  revalidatePath("/calificaciones")
  revalidatePath("/notas-avance")
  return {}
}
