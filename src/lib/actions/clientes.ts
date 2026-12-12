"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string } | null

async function escuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

export async function crearCliente(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const sb = await createClient()
  const { error } = await sb.from("clientes").insert({
    escuela_id,
    nombre: formData.get("nombre") as string,
    tipo: (formData.get("tipo") as string) || "otro",
    entorno_ref_id: (formData.get("entorno_ref_id") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function editarCliente(_prev: Result, formData: FormData): Promise<Result> {
  const sb = await createClient()
  const { error } = await sb.from("clientes").update({
    nombre:        formData.get("nombre") as string,
    tipo:          (formData.get("tipo") as string) || "otro",
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("id") as string)
  if (error) return { error: error.message }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarCliente(formData: FormData): Promise<void> {
  const sb = await createClient()
  await sb.from("clientes").delete().eq("id", formData.get("id") as string)
  revalidatePath("/configuracion", "layout")
}

export async function toggleCliente(formData: FormData): Promise<void> {
  const sb = await createClient()
  const id = formData.get("id") as string
  const activo = formData.get("activo") === "true"
  await sb.from("clientes").update({ activo: !activo }).eq("id", id)
  revalidatePath("/configuracion", "layout")
}
