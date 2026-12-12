"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

/** Guarda el punto (lat/lng) de la escuela, para centrar los mapas ahí. */
export async function guardarUbicacionEscuela(lat: number, lng: number): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "No autorizado" }
  const escuelaId = session.roles[0].escuela_id

  const sb = await createClient()
  const { error } = await sb.from("escuelas").update({ lat, lng }).eq("id", escuelaId)
  if (error) return { error: error.message }

  revalidatePath("/lotes")
  revalidatePath("/entornos", "layout")
  return null
}
