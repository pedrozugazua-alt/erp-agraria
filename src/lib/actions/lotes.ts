"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

export async function guardarGeojsonLote(
  loteId: string,
  geojson: object
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const supabase = await createClient()
  const escuelaId = session.roles[0].escuela_id

  const { error } = await supabase
    .from("lotes")
    .update({ geojson })
    .eq("id", loteId)
    .eq("escuela_id", escuelaId)

  if (error) return { error: error.message }

  revalidatePath("/lotes")
  return null
}
