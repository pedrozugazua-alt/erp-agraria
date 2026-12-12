"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string; ok?: boolean } | null

export async function actualizarPerfilPropio(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session) return { error: "Sin sesión" }

  const nombre = (formData.get("nombre") as string)?.trim()
  const apellido = (formData.get("apellido") as string)?.trim()
  if (!nombre || !apellido) return { error: "Nombre y apellido son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase
    .from("profiles")
    .update({
      nombre,
      apellido,
      dni: (formData.get("dni") as string)?.trim() || null,
      telefono: (formData.get("telefono") as string)?.trim() || null,
      avatar_url: (formData.get("avatar_url") as string)?.trim() || null,
    })
    .eq("id", session.user.id)

  if (error) return { error: error.message }

  revalidatePath("/perfil")
  revalidatePath("/")
  return { ok: true }
}
