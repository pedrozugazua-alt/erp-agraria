"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { ajustarStock } from "@/lib/actions/_stock-helper"

const num = (v: FormDataEntryValue | null): number | null => {
  if (v == null || v === "") return null
  const n = Number(String(v).replace(",", "."))
  return Number.isFinite(n) ? n : null
}

export async function registrarCanje(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const granoCantidad = num(formData.get("grano_cantidad"))
  const alimentoCantidad = num(formData.get("alimento_cantidad"))
  const alimentoTipo = (formData.get("alimento_tipo") as string)?.trim()
  if (!granoCantidad || granoCantidad <= 0) return { error: "Poné la cantidad de grano entregado" }
  if (!alimentoCantidad || alimentoCantidad <= 0) return { error: "Poné la cantidad de balanceado recibido" }
  if (!alimentoTipo) return { error: "Elegí el tipo de balanceado" }

  const granoProductoId = (formData.get("grano_producto_id") as string) || null
  const alimentoProductoId = (formData.get("alimento_producto_id") as string) || null
  const entornoOrigenId = (formData.get("entorno_origen_id") as string) || null
  const entornoDestinoId = (formData.get("entorno_destino_id") as string) || null

  const { error } = await supabase.from("canjes").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: (formData.get("ciclo_lectivo_id") as string) || null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().slice(0, 10),
    entorno_origen_id: entornoOrigenId,
    entorno_destino_id: entornoDestinoId,
    proveedor: (formData.get("proveedor") as string)?.trim() || null,
    grano: (formData.get("grano") as string)?.trim() || "Maíz",
    grano_producto_id: granoProductoId,
    grano_cantidad: granoCantidad,
    grano_unidad: (formData.get("grano_unidad") as string) || "ton",
    grano_valor_unit_usd: num(formData.get("grano_valor_unit_usd")),
    grano_valor_unit_ars: num(formData.get("grano_valor_unit_ars")),
    tasa_conversion: num(formData.get("tasa_conversion")) ?? 3,
    alimento_tipo: alimentoTipo,
    alimento_producto_id: alimentoProductoId,
    alimento_cantidad: alimentoCantidad,
    alimento_unidad: (formData.get("alimento_unidad") as string) || "ton",
    observaciones: (formData.get("observaciones") as string)?.trim() || null,
  })
  if (error) return { error: error.message }

  // Reflejar en stock real (opcional, si se eligieron productos)
  if (granoProductoId && entornoOrigenId) {
    await ajustarStock(supabase, { escuelaId, entornoId: entornoOrigenId, productoId: granoProductoId, delta: -granoCantidad })
  }
  if (alimentoProductoId && entornoDestinoId) {
    await ajustarStock(supabase, { escuelaId, entornoId: entornoDestinoId, productoId: alimentoProductoId, delta: alimentoCantidad })
  }

  revalidatePath("/alimento")
  revalidatePath("/entornos/[id]", "page")
  revalidatePath("/stock")
  return null
}

export async function eliminarCanje(canjeId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: c } = await supabase
    .from("canjes")
    .select("entorno_origen_id, entorno_destino_id, grano_producto_id, grano_cantidad, alimento_producto_id, alimento_cantidad")
    .eq("id", canjeId)
    .eq("escuela_id", escuelaId)
    .maybeSingle()

  const { data, error } = await supabase.from("canjes").delete().eq("id", canjeId).eq("escuela_id", escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos). Revisá las políticas RLS." }

  // Revertir el stock movido
  const cc = c as {
    entorno_origen_id: string | null; entorno_destino_id: string | null
    grano_producto_id: string | null; grano_cantidad: number
    alimento_producto_id: string | null; alimento_cantidad: number
  } | null
  if (cc?.grano_producto_id && cc.entorno_origen_id) {
    await ajustarStock(supabase, { escuelaId, entornoId: cc.entorno_origen_id, productoId: cc.grano_producto_id, delta: cc.grano_cantidad })
  }
  if (cc?.alimento_producto_id && cc.entorno_destino_id) {
    await ajustarStock(supabase, { escuelaId, entornoId: cc.entorno_destino_id, productoId: cc.alimento_producto_id, delta: -cc.alimento_cantidad })
  }

  revalidatePath("/alimento")
  revalidatePath("/entornos/[id]", "page")
  revalidatePath("/stock")
  return null
}
