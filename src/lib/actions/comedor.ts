"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

export async function guardarMenuItem(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const id = formData.get("id") as string | null
  const payload = {
    escuela_id: escuelaId,
    fecha: formData.get("fecha") as string,
    tipo: formData.get("tipo") as string,
    descripcion: formData.get("descripcion") as string,
    observaciones: (formData.get("observaciones") as string) || null,
  }

  if (id) {
    const { error } = await supabase
      .from("menu_comedor")
      .update(payload)
      .eq("id", id)
      .eq("escuela_id", escuelaId)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from("menu_comedor").insert(payload)
    if (error) return { error: error.message }
  }

  revalidatePath("/comedor")
  return null
}

export async function eliminarMenuItem(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  await supabase
    .from("menu_comedor")
    .delete()
    .eq("id", formData.get("id") as string)
    .eq("escuela_id", escuelaId)

  revalidatePath("/comedor")
}

export async function guardarPlantillaItem(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const id = formData.get("id") as string | null
  const payload = {
    escuela_id: escuelaId,
    dia_semana: Number(formData.get("dia_semana")),
    tipo: formData.get("tipo") as string,
    descripcion: formData.get("descripcion") as string,
    observaciones: (formData.get("observaciones") as string) || null,
  }

  if (id) {
    const { error } = await supabase
      .from("menu_plantilla")
      .update({ descripcion: payload.descripcion, observaciones: payload.observaciones })
      .eq("id", id).eq("escuela_id", escuelaId)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from("menu_plantilla").insert(payload)
    if (error) return { error: error.message }
  }

  revalidatePath("/comedor")
  return null
}

export async function eliminarPlantillaItem(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()
  await supabase.from("menu_plantilla").delete()
    .eq("id", formData.get("id") as string).eq("escuela_id", escuelaId)
  revalidatePath("/comedor")
}

export async function aplicarPlantilla(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const semanaInicio = formData.get("semana_inicio") as string

  // Get the template
  const { data: plantilla } = await supabase
    .from("menu_plantilla")
    .select("dia_semana, tipo, descripcion, observaciones")
    .eq("escuela_id", escuelaId)

  if (!plantilla?.length) return { error: "La plantilla está vacía" }

  // Build rows: dia_semana 0=Mon … 4=Fri → add days to semanaInicio
  const rows = plantilla.map((p: { dia_semana: number; tipo: string; descripcion: string; observaciones: string | null }) => {
    const d = new Date(semanaInicio + "T12:00:00Z")
    d.setUTCDate(d.getUTCDate() + p.dia_semana)
    return {
      escuela_id: escuelaId,
      fecha: d.toISOString().split("T")[0],
      tipo: p.tipo,
      descripcion: p.descripcion,
      observaciones: p.observaciones,
    }
  })

  const { error } = await supabase.from("menu_comedor").insert(rows)
  if (error && !error.message.includes("duplicate")) return { error: error.message }

  revalidatePath("/comedor")
  return null
}
