"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { formatComprobante } from "@/lib/queries/caja"

type Result = { error: string } | null

interface ItemInput {
  producto_id: string | null
  concepto: string
  cantidad: number
  precio_unitario: number
  subtotal: number
  unidad_medida?: string
}

const ENTRAN = ["venta", "ingreso"]

export async function crearCajaMovimiento(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const tipo = formData.get("tipo") as string
  if (!["venta", "gasto", "compra", "ingreso"].includes(tipo)) return { error: "Tipo inválido" }

  let items: ItemInput[] = []
  try { items = JSON.parse((formData.get("items") as string) || "[]") } catch { return { error: "Error en los ítems" } }
  items = items.filter((i) => i.concepto?.trim() && i.cantidad > 0)
  if (!items.length) return { error: "Agregá al menos un ítem" }

  const subtotal  = items.reduce((s, i) => s + i.subtotal, 0)
  const descuento = Number(formData.get("descuento") || 0)
  const total     = Math.max(0, subtotal - descuento)

  const sb = await createClient()

  // Productos del catálogo: en venta/compra cada concepto se sincroniza con productos
  if (tipo === "venta" || tipo === "compra") {
    for (const it of items) {
      if (!it.producto_id && it.concepto.trim()) {
        it.producto_id = await findOrCreateProducto(sb, escuelaId, it.concepto.trim(), it.unidad_medida || "unidades")
      }
    }
  }

  // Número de comprobante (si hay clase): correlativo por escuela
  const comprobanteClase = (formData.get("comprobante_clase") as string) || null
  let comprobanteNumero: string | null = null
  if (comprobanteClase) {
    const { count } = await sb
      .from("caja_movimientos")
      .select("id", { count: "exact", head: true })
      .eq("escuela_id", escuelaId)
      .not("comprobante_numero", "is", null)
    comprobanteNumero = formatComprobante((count ?? 0) + 1)
  }

  const contraparteTipo = ENTRAN.includes(tipo) ? "cliente" : "proveedor"

  const { data: mov, error } = await sb.from("caja_movimientos").insert({
    escuela_id: escuelaId,
    tipo,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    comprobante_clase: comprobanteClase,
    comprobante_numero: comprobanteNumero,
    contraparte_tipo: contraparteTipo,
    contraparte_nombre: (formData.get("contraparte_nombre") as string) || null,
    contraparte_apellido: (formData.get("contraparte_apellido") as string) || null,
    contraparte_cuit: (formData.get("contraparte_cuit") as string) || null,
    contraparte_contacto: (formData.get("contraparte_contacto") as string) || null,
    medio_pago: (formData.get("medio_pago") as string) || "efectivo",
    estado: (formData.get("estado") as string) || (ENTRAN.includes(tipo) ? "cobrado" : "pagado"),
    subtotal,
    descuento: descuento || null,
    total,
    entorno_id: (formData.get("entorno_id") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
    registrado_por: session.user.id,
  }).select("id").single()

  if (error) return { error: error.message }

  const { error: itemsError } = await sb.from("caja_items").insert(
    items.map((i) => ({
      movimiento_id: mov.id,
      producto_id: i.producto_id || null,
      concepto: i.concepto.trim(),
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
      subtotal: i.subtotal,
    }))
  )
  if (itemsError) {
    await sb.from("caja_movimientos").delete().eq("id", mov.id)
    return { error: itemsError.message }
  }

  // Datos del cheque (defensivo: las columnas pueden no existir todavía)
  if ((formData.get("medio_pago") as string) === "cheque") {
    try {
      await sb.from("caja_movimientos").update({
        cheque_numero:      (formData.get("cheque_numero") as string) || null,
        cheque_banco:       (formData.get("cheque_banco") as string) || null,
        cheque_fecha_cobro: (formData.get("cheque_fecha_cobro") as string) || null,
      }).eq("id", mov.id)
    } catch { /* columnas de cheque aún no creadas */ }
  }

  revalidatePath("/cooperadora")
  return null
}

export async function editarCajaMovimiento(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const id = formData.get("movimiento_id") as string
  if (!id) return { error: "Falta el movimiento" }

  const tipo = formData.get("tipo") as string
  if (!["venta", "gasto", "compra", "ingreso"].includes(tipo)) return { error: "Tipo inválido" }

  let items: ItemInput[] = []
  try { items = JSON.parse((formData.get("items") as string) || "[]") } catch { return { error: "Error en los ítems" } }
  items = items.filter((i) => i.concepto?.trim() && i.cantidad > 0)
  if (!items.length) return { error: "Agregá al menos un ítem" }

  const subtotal  = items.reduce((s, i) => s + i.subtotal, 0)
  const descuento = Number(formData.get("descuento") || 0)
  const total     = Math.max(0, subtotal - descuento)

  const sb = await createClient()

  if (tipo === "venta" || tipo === "compra") {
    for (const it of items) {
      if (!it.producto_id && it.concepto.trim()) {
        it.producto_id = await findOrCreateProducto(sb, escuelaId, it.concepto.trim(), it.unidad_medida || "unidades")
      }
    }
  }

  const contraparteTipo = ENTRAN.includes(tipo) ? "cliente" : "proveedor"

  // No se reasigna número de comprobante al editar (se conserva el correlativo original)
  const { error } = await sb.from("caja_movimientos").update({
    tipo,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    comprobante_clase: (formData.get("comprobante_clase") as string) || null,
    contraparte_tipo: contraparteTipo,
    contraparte_nombre: (formData.get("contraparte_nombre") as string) || null,
    contraparte_apellido: (formData.get("contraparte_apellido") as string) || null,
    contraparte_cuit: (formData.get("contraparte_cuit") as string) || null,
    contraparte_contacto: (formData.get("contraparte_contacto") as string) || null,
    medio_pago: (formData.get("medio_pago") as string) || "efectivo",
    estado: (formData.get("estado") as string) || (ENTRAN.includes(tipo) ? "cobrado" : "pagado"),
    subtotal,
    descuento: descuento || null,
    total,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", id).eq("escuela_id", escuelaId)

  if (error) return { error: error.message }

  // Reemplazo de ítems
  await sb.from("caja_items").delete().eq("movimiento_id", id)
  const { error: itemsError } = await sb.from("caja_items").insert(
    items.map((i) => ({
      movimiento_id: id,
      producto_id: i.producto_id || null,
      concepto: i.concepto.trim(),
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
      subtotal: i.subtotal,
    }))
  )
  if (itemsError) return { error: itemsError.message }

  // Datos del cheque (defensivo). Si el medio dejó de ser cheque, se limpian.
  const esCheque = (formData.get("medio_pago") as string) === "cheque"
  try {
    await sb.from("caja_movimientos").update({
      cheque_numero:      esCheque ? ((formData.get("cheque_numero") as string) || null) : null,
      cheque_banco:       esCheque ? ((formData.get("cheque_banco") as string) || null) : null,
      cheque_fecha_cobro: esCheque ? ((formData.get("cheque_fecha_cobro") as string) || null) : null,
    }).eq("id", id).eq("escuela_id", escuelaId)
  } catch { /* columnas de cheque aún no creadas */ }

  revalidatePath("/cooperadora")
  return null
}

export async function anularCajaMovimiento(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const sb = await createClient()
  await sb.from("caja_movimientos").update({ estado: "anulado" }).eq("id", formData.get("movimiento_id") as string)
  revalidatePath("/cooperadora")
}

export async function eliminarCajaMovimiento(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const sb = await createClient()
  await sb.from("caja_movimientos").delete().eq("id", formData.get("movimiento_id") as string)
  revalidatePath("/cooperadora")
}
