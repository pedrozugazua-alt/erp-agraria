"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import type { EntornoTipo, MovimientoTipo, UnidadMedida } from "@/types/database"

export async function crearEntorno(formData: FormData) {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: entorno, error } = await supabase
    .from("entornos")
    .insert({
      escuela_id: escuelaId,
      tipo: formData.get("tipo") as EntornoTipo,
      nombre: formData.get("nombre") as string,
      descripcion: formData.get("descripcion") as string || null,
      hectareas: formData.get("hectareas") ? Number(formData.get("hectareas")) : null,
    })
    .select("id")
    .single()

  if (error) return { error: error.message }

  // Guardar config específica del tipo
  const configStr = formData.get("config") as string
  if (configStr) {
    await supabase.from("entorno_config").insert({
      entorno_id: entorno.id,
      config: JSON.parse(configStr),
    })
  }

  revalidatePath("/entornos")
  return { id: entorno.id }
}

export async function crearMovimiento(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const tipo = formData.get("tipo") as MovimientoTipo
  const entornoOrigenRaw  = formData.get("entorno_origen") as string || null
  const entornoDestinoRaw = formData.get("entorno_destino") as string || null

  // Si se escribió un nombre libre, buscar o crear el producto
  let productoIdResuelto = formData.get("producto_id") as string || null
  const productoNombre = formData.get("producto_nombre") as string || null
  if (!productoIdResuelto && productoNombre) {
    const { data: existente } = await supabase
      .from("productos")
      .select("id")
      .eq("escuela_id", escuelaId)
      .ilike("nombre", productoNombre.trim())
      .maybeSingle()
    if (existente) {
      productoIdResuelto = existente.id
    } else {
      const unidad = (formData.get("unidad_medida") as UnidadMedida) || "unidades"
      const { data: nuevo } = await supabase
        .from("productos")
        .insert({ escuela_id: escuelaId, nombre: productoNombre.trim(), unidad_medida: unidad })
        .select("id")
        .single()
      if (nuevo) productoIdResuelto = nuevo.id
    }
  }

  // Destinos especiales (no son entornos FK: kiosco, comedor, cooperadora, externo)
  const DESTINOS_ESPECIALES = ["kiosco", "comedor", "cooperadora", "externo"]
  const entornoOrigenId  = entornoOrigenRaw  && !DESTINOS_ESPECIALES.includes(entornoOrigenRaw)  ? entornoOrigenRaw  : null
  const entornoDestinoId = entornoDestinoRaw && !DESTINOS_ESPECIALES.includes(entornoDestinoRaw) ? entornoDestinoRaw : null
  const destinoEspecial  = entornoDestinoRaw && DESTINOS_ESPECIALES.includes(entornoDestinoRaw)  ? entornoDestinoRaw : null
  const origenEspecial   = entornoOrigenRaw  && DESTINOS_ESPECIALES.includes(entornoOrigenRaw)   ? entornoOrigenRaw  : null

  const { error } = await supabase.from("movimientos").insert({
    escuela_id: escuelaId,
    tipo,
    producto_id: productoIdResuelto,
    recurso_id: formData.get("recurso_id") as string || null,
    lote_id: formData.get("lote_id") as string || null,
    entorno_origen:   entornoOrigenId,
    entorno_destino:  entornoDestinoId,
    destino_especial: destinoEspecial ?? origenEspecial ?? null,
    cantidad: Number(formData.get("cantidad")),
    unidad_medida: formData.get("unidad_medida") as UnidadMedida,
    precio_unitario: formData.get("precio_unitario") ? Number(formData.get("precio_unitario")) : null,
    fecha: formData.get("fecha") as string,
    observaciones: formData.get("observaciones") as string || null,
    alumno_id: formData.get("alumno_id") as string || null,
    registrado_por: session.user.id,
  })

  if (error) return { error: error.message }

  revalidatePath("/movimientos")
  revalidatePath("/stock")
  revalidatePath("/entornos")
  return null
}

// Elimina un movimiento y revierte el efecto que el trigger on_movimiento_insert
// aplicó sobre el stock (el trigger solo cubre INSERT, no DELETE).
export async function eliminarMovimiento(movimientoId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: m } = await supabase
    .from("movimientos")
    .select("tipo, producto_id, cantidad, entorno_origen, entorno_destino")
    .eq("id", movimientoId)
    .eq("escuela_id", escuelaId)
    .maybeSingle()

  const { data, error } = await supabase
    .from("movimientos")
    .delete()
    .eq("id", movimientoId)
    .eq("escuela_id", escuelaId)
    .select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos). Revisá las políticas RLS." }

  // Revertir el stock: el trigger restó del origen y sumó al destino.
  const mv = m as {
    tipo: string; producto_id: string | null; cantidad: number
    entorno_origen: string | null; entorno_destino: string | null
  } | null
  if (mv?.producto_id && mv.cantidad) {
    if (mv.entorno_origen) {
      // trigger: origen -= cantidad (y si es producción sin destino, además +=)
      let delta = mv.cantidad
      if (mv.tipo === "produccion" && !mv.entorno_destino) delta -= mv.cantidad
      await ajustarStock(supabase, { escuelaId, entornoId: mv.entorno_origen, productoId: mv.producto_id, delta })
    }
    if (mv.entorno_destino) {
      await ajustarStock(supabase, { escuelaId, entornoId: mv.entorno_destino, productoId: mv.producto_id, delta: -mv.cantidad })
    }
  }

  revalidatePath("/movimientos")
  revalidatePath("/stock")
  revalidatePath("/entornos")
  return null
}

export async function editarEntorno(_prev: { error: string } | null, formData: FormData): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const id = formData.get("id") as string
  const supabase = await createClient()

  const { error } = await supabase.from("entornos").update({
    nombre:      formData.get("nombre") as string,
    descripcion: (formData.get("descripcion") as string) || null,
    hectareas:   formData.get("hectareas") ? Number(formData.get("hectareas")) : null,
    ...(formData.get("tipo") ? { tipo: formData.get("tipo") as EntornoTipo } : {}),
  }).eq("id", id)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${id}`)
  revalidatePath("/entornos")
  return null
}

export async function crearProducto(formData: FormData) {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("productos").insert({
    escuela_id: escuelaId,
    nombre: formData.get("nombre") as string,
    unidad_medida: formData.get("unidad_medida") as UnidadMedida,
    descripcion: formData.get("descripcion") as string || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/movimientos")
  return null
}
