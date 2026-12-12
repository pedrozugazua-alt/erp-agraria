"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type ActionResult = { error: string } | null

interface ItemInput {
  producto_id:     string | null
  producto_nombre: string
  descripcion:     string | null
  entorno_id:      string | null
  cantidad:        number
  unidad_medida:   string
  precio_unitario: number
  subtotal:        number
}

export async function crearVenta(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const itemsJson = formData.get("items") as string
  if (!itemsJson) return { error: "Agregá al menos un producto" }

  let items: ItemInput[] = []
  try {
    items = JSON.parse(itemsJson)
  } catch {
    return { error: "Error al procesar los productos" }
  }

  if (!items.length) return { error: "Agregá al menos un producto" }

  const subtotal  = items.reduce((s, i) => s + i.subtotal, 0)
  const descuento = Number(formData.get("descuento") || 0)
  const total     = subtotal - descuento

  const supabase = await createClient()

  // Resolver/crear productos para items sin producto_id
  const itemsResueltos: ItemInput[] = []
  for (const item of items) {
    if (item.producto_id || !item.producto_nombre?.trim()) {
      itemsResueltos.push(item)
      continue
    }
    const nombreLimpio = item.producto_nombre.trim()
    const { data: existente } = await supabase
      .from("productos")
      .select("id")
      .eq("escuela_id", escuelaId)
      .ilike("nombre", nombreLimpio)
      .maybeSingle()
    if (existente) {
      itemsResueltos.push({ ...item, producto_id: existente.id, producto_nombre: nombreLimpio })
    } else {
      const { data: nuevo } = await supabase
        .from("productos")
        .insert({ escuela_id: escuelaId, nombre: nombreLimpio, unidad_medida: item.unidad_medida || "unidades", activo: true })
        .select("id")
        .single()
      itemsResueltos.push({ ...item, producto_id: nuevo?.id ?? null, producto_nombre: nombreLimpio })
    }
  }
  items = itemsResueltos

  const { data: venta, error: ventaError } = await supabase
    .from("ventas")
    .insert({
      escuela_id:       escuelaId,
      fecha:            (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
      cliente_nombre:   (formData.get("cliente_nombre") as string) || null,
      cliente_apellido: (formData.get("cliente_apellido") as string) || null,
      cliente_cuit_cuil:(formData.get("cliente_cuit_cuil") as string) || null,
      medio_pago:       (formData.get("medio_pago") as string) || "efectivo",
      subtotal,
      descuento:        descuento || null,
      total,
      observaciones:    (formData.get("observaciones") as string) || null,
      registrado_por:   session.user.id,
    })
    .select("id")
    .single()

  if (ventaError) return { error: ventaError.message }

  const { error: itemsError } = await supabase.from("venta_items").insert(
    items.map((i) => ({
      venta_id:        venta.id,
      producto_id:     i.producto_id || null,
      producto_nombre: i.producto_nombre,
      descripcion:     i.descripcion || null,
      entorno_id:      i.entorno_id || null,
      cantidad:        i.cantidad,
      unidad_medida:   i.unidad_medida,
      precio_unitario: i.precio_unitario,
      subtotal:        i.subtotal,
    }))
  )

  if (itemsError) {
    await supabase.from("ventas").delete().eq("id", venta.id)
    return { error: itemsError.message }
  }

  // ── Una sola caja: espejo de la venta en la caja de cooperadora ──
  // La venta de kiosco también queda como movimiento de caja (tipo venta),
  // vinculada por venta_id para poder anularla/editarla en conjunto.
  // Defensivo: si la columna venta_id aún no existe, la venta igual queda guardada.
  try {
    const { data: cajaMov, error: cajaErr } = await supabase
      .from("caja_movimientos")
      .insert({
        escuela_id:           escuelaId,
        tipo:                 "venta",
        fecha:                (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
        comprobante_clase:    null,
        comprobante_numero:   null,
        contraparte_tipo:     "cliente",
        contraparte_nombre:   (formData.get("cliente_nombre") as string) || null,
        contraparte_apellido: (formData.get("cliente_apellido") as string) || null,
        contraparte_cuit:     (formData.get("cliente_cuit_cuil") as string) || null,
        contraparte_contacto: null,
        medio_pago:           (formData.get("medio_pago") as string) || "efectivo",
        estado:               "cobrado",
        subtotal,
        descuento:            descuento || null,
        total,
        entorno_id:           null,
        observaciones:        ((formData.get("observaciones") as string) || "").trim() || "Venta de kiosco",
        registrado_por:       session.user.id,
        venta_id:             venta.id,
      })
      .select("id")
      .single()

    if (!cajaErr && cajaMov) {
      await supabase.from("caja_items").insert(
        items.map((i) => ({
          movimiento_id:   cajaMov.id,
          producto_id:     i.producto_id || null,
          concepto:        i.producto_nombre,
          cantidad:        i.cantidad,
          precio_unitario: i.precio_unitario,
          subtotal:        i.subtotal,
        }))
      )
    }
  } catch {
    /* no romper la venta si el espejo en caja falla */
  }

  revalidatePath("/ventas")
  revalidatePath("/cooperadora")
  return null
}

export async function anularVenta(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const ventaId = formData.get("venta_id") as string
  const supabase = await createClient()

  const { error } = await supabase
    .from("ventas")
    .update({ estado: "anulada" })
    .eq("id", ventaId)

  if (error) return { error: error.message }

  // Propagar la anulación al movimiento espejo en la caja de cooperadora
  try {
    await supabase.from("caja_movimientos").update({ estado: "anulado" }).eq("venta_id", ventaId)
  } catch {
    /* la columna venta_id puede no existir todavía */
  }

  revalidatePath("/ventas")
  revalidatePath("/cooperadora")
  return null
}
