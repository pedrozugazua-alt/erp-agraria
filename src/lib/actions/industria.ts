"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

type Result = { error?: string } | null

async function ctx() {
  const session = await getSession()
  return { escuelaId: session?.roles[0]?.escuela_id ?? null, userId: session?.user.id ?? null }
}

type InsumoInput = { insumo_nombre: string; producto_id?: string | null; cantidad: number; unidad: string; costo?: number | null }

// ─── Recetas ──────────────────────────────────────────────────────────────────

export async function crearReceta(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const entorno_id = formData.get("entorno_id") as string
  const nombre = (formData.get("nombre") as string)?.trim()
  const producto_resultante = ((formData.get("producto_resultante") as string) || nombre)?.trim()
  if (!nombre || !producto_resultante) return { error: "Falta el nombre de la receta" }

  let insumos: InsumoInput[] = []
  try { insumos = JSON.parse((formData.get("insumos") as string) || "[]") } catch { return { error: "Error en los insumos" } }
  insumos = insumos.filter((i) => i.insumo_nombre?.trim() && i.cantidad > 0)

  const sb = await createClient()
  const { data: receta, error } = await sb.from("industria_recetas").insert({
    escuela_id: escuelaId,
    entorno_id,
    nombre,
    producto_resultante,
    unidad_resultante: (formData.get("unidad_resultante") as string) || "unidades",
    rinde: Number(String(formData.get("rinde") ?? "").replace(",", ".")) || 1,
    observaciones: (formData.get("observaciones") as string) || null,
  }).select("id").single()
  if (error) return { error: error.message }

  if (insumos.length) {
    const { error: insErr } = await sb.from("industria_receta_insumos").insert(
      insumos.map((i) => ({
        escuela_id: escuelaId, receta_id: receta.id,
        insumo_nombre: i.insumo_nombre.trim(), producto_id: i.producto_id || null,
        cantidad: i.cantidad, unidad: i.unidad || "unidades",
      }))
    )
    if (insErr) return { error: insErr.message }
  }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarReceta(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const recetaId = formData.get("receta_id") as string
  const entorno_id = formData.get("entorno_id") as string
  const nombre = (formData.get("nombre") as string)?.trim()
  const producto_resultante = ((formData.get("producto_resultante") as string) || nombre)?.trim()
  if (!nombre || !producto_resultante) return { error: "Falta el nombre de la receta" }

  let insumos: InsumoInput[] = []
  try { insumos = JSON.parse((formData.get("insumos") as string) || "[]") } catch { return { error: "Error en los insumos" } }
  insumos = insumos.filter((i) => i.insumo_nombre?.trim() && i.cantidad > 0)

  const sb = await createClient()
  const { error } = await sb.from("industria_recetas").update({
    nombre,
    producto_resultante,
    unidad_resultante: (formData.get("unidad_resultante") as string) || "unidades",
    rinde: Number(String(formData.get("rinde") ?? "").replace(",", ".")) || 1,
    observaciones: (formData.get("observaciones") as string) || null,
    activa: formData.get("activa") !== "false",
  }).eq("id", recetaId).eq("escuela_id", escuelaId)
  if (error) return { error: error.message }

  // Reemplazo de insumos
  await sb.from("industria_receta_insumos").delete().eq("receta_id", recetaId)
  if (insumos.length) {
    await sb.from("industria_receta_insumos").insert(
      insumos.map((i) => ({
        escuela_id: escuelaId, receta_id: recetaId,
        insumo_nombre: i.insumo_nombre.trim(), producto_id: i.producto_id || null,
        cantidad: i.cantidad, unidad: i.unidad || "unidades",
      }))
    )
  }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarReceta(formData: FormData): Promise<void> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return
  const sb = await createClient()
  await sb.from("industria_recetas").delete().eq("id", formData.get("receta_id") as string).eq("escuela_id", escuelaId)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

// ─── Elaboraciones ────────────────────────────────────────────────────────────

export async function registrarElaboracion(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId, userId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null
  const producto_resultante = (formData.get("producto_resultante") as string)?.trim()
  const unidad = (formData.get("unidad") as string) || "unidades"
  const cantidad_producida = Number(formData.get("cantidad_producida"))
  if (!producto_resultante) return { error: "¿Qué se elaboró? Falta el producto resultante" }
  if (!(cantidad_producida > 0)) return { error: "La cantidad producida debe ser mayor a cero" }

  let insumos: InsumoInput[] = []
  try { insumos = JSON.parse((formData.get("insumos") as string) || "[]") } catch { return { error: "Error en los insumos" } }
  insumos = insumos.filter((i) => i.insumo_nombre?.trim() && i.cantidad > 0)

  const sb = await createClient()
  const costoTotal = insumos.reduce((s, i) => s + (Number(i.costo) || 0), 0) || null

  const { data: elab, error } = await sb.from("industria_elaboraciones").insert({
    escuela_id: escuelaId,
    entorno_id,
    ciclo_lectivo_id,
    receta_id: (formData.get("receta_id") as string) || null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    producto_resultante,
    unidad,
    cantidad_producida,
    costo_total: costoTotal,
    observaciones: (formData.get("observaciones") as string) || null,
    registrado_por: userId,
  }).select("id").single()
  if (error) return { error: error.message }

  // Insumos consumidos: resolver producto + descontar del stock del entorno
  for (const i of insumos) {
    let productoId = i.producto_id || null
    if (!productoId) productoId = await findOrCreateProducto(sb, escuelaId, i.insumo_nombre.trim(), i.unidad || "unidades")
    await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId, delta: -i.cantidad })
  }
  if (insumos.length) {
    await sb.from("industria_elaboracion_insumos").insert(
      insumos.map((i) => ({
        escuela_id: escuelaId, elaboracion_id: elab.id,
        insumo_nombre: i.insumo_nombre.trim(), producto_id: i.producto_id || null,
        cantidad: i.cantidad, unidad: i.unidad || "unidades", costo: i.costo ?? null,
      }))
    )
  }

  // Producto elaborado → suma al stock del entorno
  const productoElaboradoId = await findOrCreateProducto(sb, escuelaId, producto_resultante, unidad)
  await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId: productoElaboradoId, delta: cantidad_producida })

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarElaboracion(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const id = formData.get("elaboracion_id") as string
  const entorno_id = formData.get("entorno_id") as string
  const producto_resultante = (formData.get("producto_resultante") as string)?.trim()
  const unidad = (formData.get("unidad") as string) || "unidades"
  const cantidad_producida = Number(formData.get("cantidad_producida"))
  if (!producto_resultante) return { error: "¿Qué se elaboró? Falta el producto resultante" }
  if (!(cantidad_producida > 0)) return { error: "La cantidad producida debe ser mayor a cero" }

  let insumos: InsumoInput[] = []
  try { insumos = JSON.parse((formData.get("insumos") as string) || "[]") } catch { return { error: "Error en los insumos" } }
  insumos = insumos.filter((i) => i.insumo_nombre?.trim() && i.cantidad > 0)

  const sb = await createClient()

  // 1) Revertir el stock de la elaboración previa (devolver insumos, quitar elaborado)
  const { data: old } = await sb.from("industria_elaboraciones")
    .select("producto_resultante, unidad, cantidad_producida, industria_elaboracion_insumos(insumo_nombre, producto_id, cantidad, unidad)")
    .eq("id", id).eq("escuela_id", escuelaId).maybeSingle()
  if (old) {
    const viejos = (old.industria_elaboracion_insumos as { insumo_nombre: string; producto_id: string | null; cantidad: number; unidad: string }[]) ?? []
    for (const i of viejos) {
      const productoId = i.producto_id || await findOrCreateProducto(sb, escuelaId, i.insumo_nombre, i.unidad || "unidades")
      await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId, delta: Number(i.cantidad) })
    }
    const prodViejoId = await findOrCreateProducto(sb, escuelaId, old.producto_resultante, old.unidad || "unidades")
    await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId: prodViejoId, delta: -Number(old.cantidad_producida) })
  }

  // 2) Actualizar la cabecera
  const costoTotal = insumos.reduce((s, i) => s + (Number(i.costo) || 0), 0) || null
  const { error } = await sb.from("industria_elaboraciones").update({
    receta_id: (formData.get("receta_id") as string) || null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    producto_resultante,
    unidad,
    cantidad_producida,
    costo_total: costoTotal,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", id).eq("escuela_id", escuelaId)
  if (error) return { error: error.message }

  // 3) Reemplazar insumos + aplicar el stock nuevo
  await sb.from("industria_elaboracion_insumos").delete().eq("elaboracion_id", id)
  for (const i of insumos) {
    const productoId = i.producto_id || await findOrCreateProducto(sb, escuelaId, i.insumo_nombre.trim(), i.unidad || "unidades")
    await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId, delta: -i.cantidad })
  }
  if (insumos.length) {
    await sb.from("industria_elaboracion_insumos").insert(
      insumos.map((i) => ({
        escuela_id: escuelaId, elaboracion_id: id,
        insumo_nombre: i.insumo_nombre.trim(), producto_id: i.producto_id || null,
        cantidad: i.cantidad, unidad: i.unidad || "unidades", costo: i.costo ?? null,
      }))
    )
  }
  const prodNuevoId = await findOrCreateProducto(sb, escuelaId, producto_resultante, unidad)
  await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId: prodNuevoId, delta: cantidad_producida })

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarElaboracion(formData: FormData): Promise<void> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return
  const entorno_id = formData.get("entorno_id") as string
  const id = formData.get("elaboracion_id") as string
  const sb = await createClient()

  // Revertir stock: devolver insumos consumidos, quitar el producto elaborado
  const { data: elab } = await sb.from("industria_elaboraciones")
    .select("producto_resultante, unidad, cantidad_producida, industria_elaboracion_insumos(insumo_nombre, producto_id, cantidad, unidad)")
    .eq("id", id).eq("escuela_id", escuelaId).maybeSingle()

  if (elab) {
    const insumos = (elab.industria_elaboracion_insumos as { insumo_nombre: string; producto_id: string | null; cantidad: number; unidad: string }[]) ?? []
    for (const i of insumos) {
      let productoId = i.producto_id || null
      if (!productoId) productoId = await findOrCreateProducto(sb, escuelaId, i.insumo_nombre, i.unidad || "unidades")
      await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId, delta: Number(i.cantidad) })
    }
    const prodId = await findOrCreateProducto(sb, escuelaId, elab.producto_resultante, elab.unidad || "unidades")
    await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId: prodId, delta: -Number(elab.cantidad_producida) })
  }

  await sb.from("industria_elaboraciones").delete().eq("id", id).eq("escuela_id", escuelaId)
  revalidatePath(`/entornos/${entorno_id}`)
}

// ─── Compra de insumos (caja de cooperadora + stock) ────────────────────────────

type CompraItem = { concepto: string; cantidad: number; unidad: string; precio_unitario: number }

export async function registrarCompraInsumo(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId, userId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const entorno_id = formData.get("entorno_id") as string

  let items: CompraItem[] = []
  try { items = JSON.parse((formData.get("items") as string) || "[]") } catch { return { error: "Error en los ítems" } }
  items = items.filter((i) => i.concepto?.trim() && i.cantidad > 0)
  if (!items.length) return { error: "Agregá al menos un insumo" }

  const sb = await createClient()
  const fecha = (formData.get("fecha") as string) || new Date().toISOString().split("T")[0]
  const subtotal = items.reduce((s, i) => s + i.cantidad * (i.precio_unitario || 0), 0)

  // Movimiento de caja (compra) imputado al entorno Industria
  const { data: mov, error } = await sb.from("caja_movimientos").insert({
    escuela_id: escuelaId,
    tipo: "compra",
    fecha,
    contraparte_tipo: "proveedor",
    contraparte_nombre: (formData.get("proveedor_nombre") as string) || null,
    medio_pago: (formData.get("medio_pago") as string) || "efectivo",
    estado: (formData.get("estado") as string) || "pagado",
    subtotal,
    descuento: null,
    total: subtotal,
    entorno_id,
    observaciones: (formData.get("observaciones") as string) || "Compra de insumos",
    registrado_por: userId,
  }).select("id").single()
  if (error) return { error: error.message }

  for (const i of items) {
    const productoId = await findOrCreateProducto(sb, escuelaId, i.concepto.trim(), i.unidad || "unidades")
    const sub = i.cantidad * (i.precio_unitario || 0)
    await sb.from("caja_items").insert({
      movimiento_id: mov.id, producto_id: productoId, concepto: i.concepto.trim(),
      cantidad: i.cantidad, precio_unitario: i.precio_unitario || 0, subtotal: sub,
    })
    // Insumo entra al stock del entorno
    await ajustarStock(sb, { escuelaId, entornoId: entorno_id, productoId, delta: i.cantidad })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  revalidatePath("/cooperadora")
  return null
}

/** Saca del stock lo que había entrado con una compra y borra sus ítems. */
async function revertirCompra(sb: Awaited<ReturnType<typeof createClient>>, escuelaId: string, compraId: string) {
  const { data: mov } = await sb.from("caja_movimientos").select("id, entorno_id").eq("id", compraId).eq("escuela_id", escuelaId).maybeSingle()
  if (!mov) return null
  const { data: items } = await sb.from("caja_items").select("producto_id, cantidad").eq("movimiento_id", compraId)
  for (const i of (items ?? []) as { producto_id: string | null; cantidad: number }[]) {
    if (i.producto_id) await ajustarStock(sb, { escuelaId, entornoId: mov.entorno_id, productoId: i.producto_id, delta: -Number(i.cantidad) })
  }
  await sb.from("caja_items").delete().eq("movimiento_id", compraId)
  return mov as { id: string; entorno_id: string }
}

/** Corrige una compra de insumos cargada con error: ajusta stock y caja. */
export async function editarCompraInsumo(_prev: Result, formData: FormData): Promise<Result> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const compraId = formData.get("compra_id") as string
  let items: CompraItem[] = []
  try { items = JSON.parse((formData.get("items") as string) || "[]") } catch { return { error: "Error en los ítems" } }
  items = items.filter((i) => i.concepto?.trim() && i.cantidad > 0)
  if (!items.length) return { error: "Agregá al menos un insumo (o borrá la compra)" }
  const sb = await createClient()
  const mov = await revertirCompra(sb, escuelaId, compraId)
  if (!mov) return { error: "No se encontró la compra" }
  const subtotal = items.reduce((s, i) => s + i.cantidad * (i.precio_unitario || 0), 0)
  const { error } = await sb.from("caja_movimientos").update({
    fecha: (formData.get("fecha") as string) || undefined,
    contraparte_nombre: (formData.get("proveedor_nombre") as string) || null,
    medio_pago: (formData.get("medio_pago") as string) || "efectivo",
    estado: (formData.get("estado") as string) || "pagado",
    subtotal, total: subtotal,
    observaciones: (formData.get("observaciones") as string) || "Compra de insumos",
  }).eq("id", compraId)
  if (error) return { error: error.message }
  for (const i of items) {
    const productoId = await findOrCreateProducto(sb, escuelaId, i.concepto.trim(), i.unidad || "unidades")
    await sb.from("caja_items").insert({
      movimiento_id: compraId, producto_id: productoId, concepto: i.concepto.trim(),
      cantidad: i.cantidad, precio_unitario: i.precio_unitario || 0, subtotal: i.cantidad * (i.precio_unitario || 0),
    })
    await ajustarStock(sb, { escuelaId, entornoId: mov.entorno_id, productoId, delta: i.cantidad })
  }
  revalidatePath(`/entornos/${mov.entorno_id}`)
  revalidatePath("/cooperadora")
  return null
}

/** Borra una compra de insumos: saca del stock lo que entró y la quita de la caja. */
export async function eliminarCompraInsumo(compraId: string): Promise<Result> {
  const { escuelaId } = await ctx()
  if (!escuelaId) return { error: "No autorizado" }
  const sb = await createClient()
  const mov = await revertirCompra(sb, escuelaId, compraId)
  if (!mov) return { error: "No se encontró la compra" }
  const { error } = await sb.from("caja_movimientos").delete().eq("id", compraId)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${mov.entorno_id}`)
  revalidatePath("/cooperadora")
  return null
}
