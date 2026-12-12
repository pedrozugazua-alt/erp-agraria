"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

/** Reemplaza los entornos asignados a un usuario (lista completa). */
export async function asignarEntornosUsuario(
  userId: string,
  entornoIds: string[],
): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "No autorizado" }
  const escuelaId = session.roles[0].escuela_id

  const sb = await createClient()

  // Borro las actuales del usuario en esta escuela y reinserto la lista nueva
  const { error: delErr } = await sb
    .from("usuario_entornos")
    .delete()
    .eq("user_id", userId)
    .eq("escuela_id", escuelaId)
  if (delErr) return { error: delErr.message }

  if (entornoIds.length > 0) {
    const { error: insErr } = await sb.from("usuario_entornos").insert(
      entornoIds.map((entorno_id) => ({ user_id: userId, entorno_id, escuela_id: escuelaId }))
    )
    if (insErr) return { error: insErr.message }
  }

  revalidatePath("/configuracion/usuarios")
  return null
}
