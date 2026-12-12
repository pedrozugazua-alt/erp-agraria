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

export async function crearLoteAgricola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("agricola_lotes").insert({
    escuela_id,
    entorno_id,
    nombre: formData.get("nombre") as string,
    superficie_ha: formData.get("superficie_ha") ? Number(formData.get("superficie_ha")) : null,
    tipo_suelo: (formData.get("tipo_suelo") as string) || null,
    descripcion: (formData.get("descripcion") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function crearCampana(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("agricola_campanas").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    lote_id: (formData.get("lote_id") as string) || null,
    especie: formData.get("especie") as string,
    variedad: (formData.get("variedad") as string) || null,
    fecha_siembra: (formData.get("fecha_siembra") as string) || null,
    fecha_cosecha_estimada: (formData.get("fecha_cosecha_estimada") as string) || null,
    superficie_sembrada_ha: formData.get("superficie_sembrada_ha") ? Number(formData.get("superficie_sembrada_ha")) : null,
    densidad_siembra: (formData.get("densidad_siembra") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarLoteAgricola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("agricola_lotes").update({
    nombre: formData.get("nombre") as string,
    superficie_ha: formData.get("superficie_ha") ? Number(formData.get("superficie_ha")) : null,
    tipo_suelo: (formData.get("tipo_suelo") as string) || null,
    descripcion: (formData.get("descripcion") as string) || null,
  }).eq("id", formData.get("lote_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

/** Guarda el contorno dibujado en mapa + la superficie real calculada (ha). */
export async function guardarGeojsonAgricolaLote(
  loteId: string,
  entornoId: string,
  geojson: object,
  superficieHa: number,
): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("agricola_lotes")
    .update({ geojson, superficie_ha: superficieHa })
    .eq("id", loteId).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  revalidatePath("/lotes")
  return null
}

export async function editarCampana(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("agricola_campanas").update({
    lote_id: (formData.get("lote_id") as string) || null,
    especie: formData.get("especie") as string,
    variedad: (formData.get("variedad") as string) || null,
    fecha_siembra: (formData.get("fecha_siembra") as string) || null,
    fecha_cosecha_estimada: (formData.get("fecha_cosecha_estimada") as string) || null,
    superficie_sembrada_ha: formData.get("superficie_sembrada_ha") ? Number(formData.get("superficie_sembrada_ha")) : null,
    densidad_siembra: (formData.get("densidad_siembra") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("campana_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarCosechaAgricola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const campana_id = formData.get("campana_id") as string
  const kg = Number(formData.get("kg_cosechados"))
  const sb = await createClient()
  const { error } = await sb.from("agricola_cosechas").insert({
    escuela_id,
    campana_id,
    fecha: formData.get("fecha") as string,
    kg_cosechados: kg,
    humedad_pct: formData.get("humedad_pct") ? Number(formData.get("humedad_pct")) : null,
    destino: (formData.get("destino") as string) || null,
    precio_ton: formData.get("precio_ton") ? Number(formData.get("precio_ton")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Cosecha → stock del entorno (producto = especie de la campaña)
  const { data: campana } = await sb.from("agricola_campanas").select("especie").eq("id", campana_id).maybeSingle()
  const especie = (campana as { especie: string } | null)?.especie
  if (especie && kg > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, especie, "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: kg })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

/** Stock (kg) que aporta una cosecha agrícola, según la especie de la campaña. */
async function stockDeCosechaAgricola(
  sb: Awaited<ReturnType<typeof createClient>>, escuela_id: string, campana_id: string | null, kg: number,
): Promise<{ productoId: string; kg: number } | null> {
  if (!campana_id || !(kg > 0)) return null
  const { data: campana } = await sb.from("agricola_campanas").select("especie").eq("id", campana_id).maybeSingle()
  const especie = (campana as { especie: string } | null)?.especie
  if (!especie) return null
  const productoId = await findOrCreateProducto(sb, escuela_id, especie, "kg")
  if (!productoId) return null
  return { productoId, kg }
}

export async function eliminarCosechaAgricola(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  const { data: prev } = await sb.from("agricola_cosechas").select("campana_id, kg_cosechados").eq("id", cosechaId).maybeSingle()
  const ajuste = prev ? await stockDeCosechaAgricola(sb, escuela_id, (prev as { campana_id: string | null }).campana_id, Number((prev as { kg_cosechados: number }).kg_cosechados)) : null
  if (ajuste) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajuste.productoId, delta: -ajuste.kg })

  await sb.from("agricola_cosechas").delete().eq("id", cosechaId)
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function editarCosechaAgricola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const cosechaId = formData.get("cosecha_id") as string
  const entorno_id = formData.get("entorno_id") as string

  const { data: prev } = await sb.from("agricola_cosechas").select("campana_id, kg_cosechados").eq("id", cosechaId).maybeSingle()
  const ajusteViejo = prev ? await stockDeCosechaAgricola(sb, escuela_id, (prev as { campana_id: string | null }).campana_id, Number((prev as { kg_cosechados: number }).kg_cosechados)) : null

  const nuevaCampana = (formData.get("campana_id") as string) || null
  const nuevoKg = Number(formData.get("kg_cosechados"))
  const { error } = await sb.from("agricola_cosechas").update({
    campana_id:    nuevaCampana,
    fecha:         formData.get("fecha") as string,
    kg_cosechados: nuevoKg,
    humedad_pct:   formData.get("humedad_pct") ? Number(formData.get("humedad_pct")) : null,
    destino:       (formData.get("destino") as string) || null,
    precio_ton:    formData.get("precio_ton") ? Number(formData.get("precio_ton")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", cosechaId)
  if (error) return { error: error.message }

  if (ajusteViejo) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajusteViejo.productoId, delta: -ajusteViejo.kg })
  const ajusteNuevo = await stockDeCosechaAgricola(sb, escuela_id, nuevaCampana, nuevoKg)
  if (ajusteNuevo) await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: ajusteNuevo.productoId, delta: ajusteNuevo.kg })

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarLaborAgricola(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("agricola_labores").delete().eq("id", formData.get("labor_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarLaborAgricola(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("agricola_labores").update({
    lote_id: (formData.get("lote_id") as string) || null,
    campana_id: (formData.get("campana_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    insumo: (formData.get("insumo") as string) || null,
    cantidad_insumo: (formData.get("cantidad_insumo") as string) || null,
    unidad_insumo: (formData.get("unidad_insumo") as string) || null,
    maquinaria: (formData.get("maquinaria") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("labor_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarLaborAgricola(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null
  const sb = await createClient()
  const { error } = await sb.from("agricola_labores").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    lote_id: (formData.get("lote_id") as string) || null,
    campana_id: (formData.get("campana_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    insumo: (formData.get("insumo") as string) || null,
    cantidad_insumo: (formData.get("cantidad_insumo") as string) || null,
    unidad_insumo: (formData.get("unidad_insumo") as string) || null,
    maquinaria: (formData.get("maquinaria") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function cerrarCampana(formData: FormData): Promise<void> {
  const sb = await createClient()
  const campana_id = formData.get("campana_id") as string
  const entorno_id = formData.get("entorno_id") as string
  const estado = (formData.get("estado") as string) || "cosechado"
  await sb
    .from("agricola_campanas")
    .update({ estado, fecha_cierre: new Date().toISOString().split("T")[0] })
    .eq("id", campana_id)
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function eliminarCampanaAgricola(formData: FormData): Promise<void> {
  const sb = await createClient()
  const campana_id = formData.get("campana_id") as string
  const entorno_id = formData.get("entorno_id") as string
  await sb.from("agricola_campanas").delete().eq("id", campana_id)
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function eliminarLoteAgricola(formData: FormData): Promise<void> {
  const sb = await createClient()
  const lote_id = formData.get("lote_id") as string
  const entorno_id = formData.get("entorno_id") as string
  await sb.from("agricola_lotes").delete().eq("id", lote_id)
  revalidatePath(`/entornos/${entorno_id}`)
}
