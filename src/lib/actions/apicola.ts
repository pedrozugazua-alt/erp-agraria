"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

type Result = { error?: string } | null

async function escuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

export async function crearColmena(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("apicola_colmenas").insert({
    escuela_id,
    entorno_id,
    codigo: formData.get("codigo") as string,
    tipo: (formData.get("tipo") as string) || "langstroth",
    ubicacion: (formData.get("ubicacion") as string) || null,
    fecha_instalacion: (formData.get("fecha_instalacion") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarColmena(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("apicola_colmenas").update({
    codigo: formData.get("codigo") as string,
    tipo: (formData.get("tipo") as string) || "langstroth",
    ubicacion: (formData.get("ubicacion") as string) || null,
    fecha_instalacion: (formData.get("fecha_instalacion") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("colmena_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function getColmenasEntorno(entornoId: string): Promise<{ id: string; codigo: string }[]> {
  const session = await getSession()
  if (!session?.roles.length) return []
  const sb = await createClient()
  const { data } = await sb
    .from("apicola_colmenas")
    .select("id, codigo")
    .eq("entorno_id", entornoId)
    .eq("escuela_id", session.roles[0].escuela_id)
    .order("codigo")
  return (data ?? []) as { id: string; codigo: string }[]
}

export async function registrarRevision(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null
  const sb = await createClient()
  const { error } = await sb.from("apicola_revisiones").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    colmena_id: formData.get("colmena_id") as string,
    fecha: formData.get("fecha") as string,
    estado_reina: (formData.get("estado_reina") as string) || null,
    cuadros_cria: formData.get("cuadros_cria") ? Number(formData.get("cuadros_cria")) : null,
    cuadros_miel: formData.get("cuadros_miel") ? Number(formData.get("cuadros_miel")) : null,
    nivel_varroa: (formData.get("nivel_varroa") as string) || null,
    comportamiento: (formData.get("comportamiento") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarRevisionApicola(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("apicola_revisiones").update({
    colmena_id: formData.get("colmena_id") as string,
    fecha: formData.get("fecha") as string,
    estado_reina: (formData.get("estado_reina") as string) || null,
    cuadros_cria: formData.get("cuadros_cria") ? Number(formData.get("cuadros_cria")) : null,
    cuadros_miel: formData.get("cuadros_miel") ? Number(formData.get("cuadros_miel")) : null,
    nivel_varroa: (formData.get("nivel_varroa") as string) || null,
    comportamiento: (formData.get("comportamiento") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("revision_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarCosechaApicola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("apicola_cosechas").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    colmena_id: (formData.get("colmena_id") as string) || null,
    fecha: formData.get("fecha") as string,
    kg_cosechados: Number(formData.get("kg_cosechados")),
    tipo_miel: (formData.get("tipo_miel") as string) || null,
    destino: (formData.get("destino") as string) || null,
    precio_kg: formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Cosecha → stock del entorno (Miel)
  const kg = Number(formData.get("kg_cosechados"))
  if (kg > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Miel", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: kg })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarSanidadApicola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("apicola_sanidad").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    colmena_id: (formData.get("colmena_id") as string) || null,
    fecha: formData.get("fecha") as string,
    tipo: formData.get("tipo") as string,
    producto: (formData.get("producto") as string) || null,
    dosis: (formData.get("dosis") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarRevisionApicola(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("apicola_revisiones").delete().eq("id", formData.get("revision_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function eliminarCosechaApicola(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  // Revertir el stock de Miel que sumó esta cosecha
  const { data: prev } = await sb.from("apicola_cosechas").select("kg_cosechados").eq("id", cosechaId).maybeSingle()
  const kgViejo = prev ? Number((prev as { kg_cosechados: number }).kg_cosechados) : 0
  if (kgViejo > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Miel", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: -kgViejo })
  }

  await sb.from("apicola_cosechas").delete().eq("id", cosechaId)
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function editarCosechaApicola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  const { data: prev } = await sb.from("apicola_cosechas").select("kg_cosechados").eq("id", cosechaId).maybeSingle()
  const kgViejo = prev ? Number((prev as { kg_cosechados: number }).kg_cosechados) : 0
  const kgNuevo = Number(formData.get("kg_cosechados"))

  const { error } = await sb.from("apicola_cosechas").update({
    colmena_id:    (formData.get("colmena_id") as string) || null,
    fecha:         formData.get("fecha") as string,
    kg_cosechados: kgNuevo,
    tipo_miel:     (formData.get("tipo_miel") as string) || null,
    destino:       (formData.get("destino") as string) || null,
    precio_kg:     formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", cosechaId)
  if (error) return { error: error.message }

  // Stock Miel: ajusto por la diferencia (nuevo − viejo)
  const delta = kgNuevo - kgViejo
  if (delta !== 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Miel", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarSanidadApicola(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("apicola_sanidad").update({
    colmena_id: (formData.get("colmena_id") as string) || null,
    fecha: formData.get("fecha") as string,
    tipo: formData.get("tipo") as string,
    producto: (formData.get("producto") as string) || null,
    dosis: (formData.get("dosis") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("sanidad_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarSanidadApicola(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("apicola_sanidad").delete().eq("id", formData.get("sanidad_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function eliminarColmena(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("apicola_colmenas").delete().eq("id", formData.get("colmena_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}
