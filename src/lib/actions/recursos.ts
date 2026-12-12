"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type ActionResult = { error: string } | null

export async function crearRecurso(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const nombre = formData.get("nombre") as string
  if (!nombre) return { error: "El nombre es obligatorio" }

  const supabase = await createClient()
  const { error } = await supabase.from("recursos").insert({
    escuela_id: escuelaId,
    nombre,
    tipo: (formData.get("tipo") as string) || null,
    cantidad: formData.get("cantidad") ? Number(formData.get("cantidad")) : 1,
    estado: (formData.get("estado") as string) || "bueno",
    descripcion: (formData.get("descripcion") as string) || null,
    entorno_id: (formData.get("entorno_id") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/recursos")
  revalidatePath("/entornos/[id]", "page")
  if (formData.get("entorno_id")) revalidatePath(`/entornos/${formData.get("entorno_id")}`)
  return null
}

export async function editarRecurso(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const id = formData.get("id") as string
  const nombre = formData.get("nombre") as string
  if (!id || !nombre) return { error: "Datos incompletos" }

  const supabase = await createClient()
  const { error } = await supabase
    .from("recursos")
    .update({
      nombre,
      tipo: (formData.get("tipo") as string) || null,
      cantidad: Number(formData.get("cantidad")) || 1,
      estado: (formData.get("estado") as string) || "bueno",
      descripcion: (formData.get("descripcion") as string) || null,
      entorno_id: (formData.get("entorno_id") as string) || null,
    })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/recursos")
  revalidatePath("/entornos/[id]", "page")
  if (formData.get("entorno_id")) revalidatePath(`/entornos/${formData.get("entorno_id")}`)
  return null
}
