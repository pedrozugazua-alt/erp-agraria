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

export async function getCultivosActivosHuerta(entornoId: string): Promise<{ id: string; especie: string; variedad: string | null }[]> {
  const session = await getSession()
  if (!session?.roles.length) return []
  const sb = await createClient()
  const { data } = await sb
    .from("huerta_cultivos")
    .select("id, especie, variedad")
    .eq("entorno_id", entornoId)
    .eq("escuela_id", session.roles[0].escuela_id)
    .order("fecha_siembra", { ascending: false })
    .limit(20)
  return (data ?? []) as { id: string; especie: string; variedad: string | null }[]
}

export async function crearCantero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("huerta_canteros").insert({
    escuela_id,
    entorno_id,
    nombre: formData.get("nombre") as string,
    tipo: (formData.get("tipo") as string) || "exterior",
    superficie_m2: formData.get("superficie_m2") ? Number(formData.get("superficie_m2")) : null,
    estado: (formData.get("estado") as string) || "libre",
    descripcion: (formData.get("descripcion") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function crearCultivo(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("huerta_cultivos").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    cantero_id: (formData.get("cantero_id") as string) || null,
    especie: formData.get("especie") as string,
    variedad: (formData.get("variedad") as string) || null,
    fecha_siembra: (formData.get("fecha_siembra") as string) || null,
    fecha_trasplante: (formData.get("fecha_trasplante") as string) || null,
    fecha_cosecha_estimada: (formData.get("fecha_cosecha_estimada") as string) || null,
    cantidad_plantas: formData.get("cantidad_plantas") ? Number(formData.get("cantidad_plantas")) : null,
    origen_semilla: (formData.get("origen_semilla") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarCantero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("huerta_canteros").update({
    nombre: formData.get("nombre") as string,
    tipo: (formData.get("tipo") as string) || "exterior",
    superficie_m2: formData.get("superficie_m2") ? Number(formData.get("superficie_m2")) : null,
    estado: (formData.get("estado") as string) || "libre",
    descripcion: (formData.get("descripcion") as string) || null,
  }).eq("id", formData.get("cantero_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function editarCultivo(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("huerta_cultivos").update({
    cantero_id: (formData.get("cantero_id") as string) || null,
    especie: formData.get("especie") as string,
    variedad: (formData.get("variedad") as string) || null,
    fecha_siembra: (formData.get("fecha_siembra") as string) || null,
    fecha_trasplante: (formData.get("fecha_trasplante") as string) || null,
    fecha_cosecha_estimada: (formData.get("fecha_cosecha_estimada") as string) || null,
    cantidad_plantas: formData.get("cantidad_plantas") ? Number(formData.get("cantidad_plantas")) : null,
    origen_semilla: (formData.get("origen_semilla") as string) || null,
    estado: (formData.get("estado") as string) || undefined,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("cultivo_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarCosecha(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const cultivo_id = formData.get("cultivo_id") as string
  const kg = Number(formData.get("kg_cosechados"))
  const sb = await createClient()
  const { error } = await sb.from("huerta_cosechas").insert({
    escuela_id,
    cultivo_id,
    fecha: formData.get("fecha") as string,
    kg_cosechados: kg,
    calidad: (formData.get("calidad") as string) || null,
    destino: (formData.get("destino") as string) || null,
    precio_kg: formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Cosecha → stock del entorno (producto = especie del cultivo cosechado)
  const { data: cultivo } = await sb.from("huerta_cultivos").select("especie").eq("id", cultivo_id).maybeSingle()
  const especie = (cultivo as { especie: string } | null)?.especie
  if (especie && kg > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, especie, "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: kg })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

/** Stock (kg) que aporta una cosecha de huerta, según la especie del cultivo. */
async function stockDeCosechaHuerta(
  sb: Awaited<ReturnType<typeof createClient>>, escuela_id: string, cultivo_id: string | null, kg: number,
): Promise<{ productoId: string; kg: number } | null> {
  if (!cultivo_id || !(kg > 0)) return null
  const { data: cultivo } = await sb.from("huerta_cultivos").select("especie").eq("id", cultivo_id).maybeSingle()
  const especie = (cultivo as { especie: string } | null)?.especie
  if (!especie) return null
  const productoId = await findOrCreateProducto(sb, escuela_id, especie, "kg")
  if (!productoId) return null
  return { productoId, kg }
}

export async function eliminarCosechaHuerta(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  // Revertir el stock que sumó esta cosecha antes de borrarla
  const { data: prev } = await sb.from("huerta_cosechas").select("cultivo_id, kg_cosechados").eq("id", cosechaId).maybeSingle()
  const ajuste = prev ? await stockDeCosechaHuerta(sb, escuela_id, (prev as { cultivo_id: string | null }).cultivo_id, Number((prev as { kg_cosechados: number }).kg_cosechados)) : null
  if (ajuste) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajuste.productoId, delta: -ajuste.kg })

  await sb.from("huerta_cosechas").delete().eq("id", cosechaId)
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function editarCosechaHuerta(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  // Estado previo para revertir su aporte al stock
  const { data: prev } = await sb.from("huerta_cosechas").select("cultivo_id, kg_cosechados").eq("id", cosechaId).maybeSingle()
  const ajusteViejo = prev ? await stockDeCosechaHuerta(sb, escuela_id, (prev as { cultivo_id: string | null }).cultivo_id, Number((prev as { kg_cosechados: number }).kg_cosechados)) : null

  const nuevoCultivo = (formData.get("cultivo_id") as string) || null
  const nuevoKg = Number(formData.get("kg_cosechados"))
  const { error } = await sb.from("huerta_cosechas").update({
    cultivo_id:    nuevoCultivo,
    fecha:         formData.get("fecha") as string,
    kg_cosechados: nuevoKg,
    calidad:       (formData.get("calidad") as string) || null,
    destino:       (formData.get("destino") as string) || null,
    precio_kg:     formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", cosechaId)
  if (error) return { error: error.message }

  // Stock: revierto el aporte viejo y aplico el nuevo (cubre cambio de especie o de kg)
  if (ajusteViejo) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajusteViejo.productoId, delta: -ajusteViejo.kg })
  const ajusteNuevo = await stockDeCosechaHuerta(sb, escuela_id, nuevoCultivo, nuevoKg)
  if (ajusteNuevo) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajusteNuevo.productoId, delta: ajusteNuevo.kg })

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarLaborHuerta(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("huerta_labores").delete().eq("id", formData.get("labor_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function eliminarCantero(formData: FormData): Promise<void> {
  const sb = await createClient()
  await sb.from("huerta_canteros").delete().eq("id", formData.get("cantero_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function eliminarCultivo(formData: FormData): Promise<void> {
  const sb = await createClient()
  await sb.from("huerta_cultivos").delete().eq("id", formData.get("cultivo_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarLaborHuerta(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("huerta_labores").update({
    cantero_id: (formData.get("cantero_id") as string) || null,
    cultivo_id: (formData.get("cultivo_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    insumo: (formData.get("insumo") as string) || null,
    cantidad_insumo: (formData.get("cantidad_insumo") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("labor_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarLabor(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("huerta_labores").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    cantero_id: (formData.get("cantero_id") as string) || null,
    cultivo_id: (formData.get("cultivo_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    insumo: (formData.get("insumo") as string) || null,
    cantidad_insumo: (formData.get("cantidad_insumo") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}
