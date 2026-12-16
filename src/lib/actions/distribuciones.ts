"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

type Result = { error?: string } | null

type LineaInput = {
  /** Token de destino unificado (ver camposDestino): __comedor__/__kiosco__/__cooperadora__/__stock__/__descarte__/__entorno__<id>/<uuid cliente>. */
  destino: string
  cantidad: number
  precio_unitario: number | null
}

/** Prefijo del valor del selector cuando el destino es otro entorno de la escuela. */
const ENTORNO_PREFIX = "__entorno__"

async function escuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

/** Traduce el valor de destino (del selector) a los campos de la fila de distribución. */
function camposDestino(destino: string): {
  cliente_id: string | null; es_descarte: boolean; es_stock: boolean; es_comedor: boolean; destino_especial: string | null; entorno_destino_id: string | null
} {
  const base = { cliente_id: null as string | null, es_descarte: false, es_stock: false, es_comedor: false, destino_especial: null as string | null, entorno_destino_id: null as string | null }
  switch (destino) {
    case "__descarte__":    return { ...base, es_descarte: true }
    case "__stock__":       return { ...base, es_stock: true }
    case "__comedor__":     return { ...base, es_comedor: true }
    case "__kiosco__":      return { ...base, destino_especial: "kiosco" }
    case "__cooperadora__": return { ...base, destino_especial: "cooperadora" }
    case "__proyecto__":    return { ...base, destino_especial: "proyecto" }
    default:
      if (destino?.startsWith(ENTORNO_PREFIX)) return { ...base, entorno_destino_id: destino.slice(ENTORNO_PREFIX.length) || null }
      return { ...base, cliente_id: destino || null }  // uuid de cliente
  }
}

/** Efecto de una salida sobre el stock. factor=+1 aplica (como al crearla), -1 revierte. */
type EfectoDistribucion = { entorno_id: string; producto: string; unidad: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null }
async function ajustarStockDistribucion(
  sb: Awaited<ReturnType<typeof createClient>>,
  escuela_id: string,
  d: EfectoDistribucion,
  factor: 1 | -1,
): Promise<void> {
  if (!d.cantidad) return
  const productoId = await findOrCreateProducto(sb, escuela_id, d.producto, d.unidad)
  // Lo que no queda "a stock" descuenta del entorno origen.
  if (!d.es_stock) {
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: d.entorno_id, productoId, delta: -d.cantidad * factor })
  }
  // Transferencia a otro entorno → suma al receptor.
  if (d.entorno_destino_id) {
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: d.entorno_destino_id, productoId, delta: d.cantidad * factor })
  }
}

/** Edita una salida ya registrada: su destino y/o cantidad/precio. Reajusta el stock. */
export async function editarDistribucion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const id = formData.get("distribucion_id") as string
  const entorno_id = formData.get("entorno_id") as string
  const cantidad = Number(formData.get("cantidad"))
  if (!(cantidad > 0)) return { error: "La cantidad debe ser mayor a cero" }

  const sb = await createClient()
  const { data: old } = await sb.from("distribuciones")
    .select("producto, unidad, cantidad, es_stock, entorno_destino_id, entorno_id")
    .eq("id", id).eq("escuela_id", escuela_id).maybeSingle()

  const nuevos = camposDestino(formData.get("destino") as string)
  const { error } = await sb.from("distribuciones").update({
    ...nuevos,
    cantidad,
    precio_unitario: formData.get("precio_unitario") ? Number(formData.get("precio_unitario")) : null,
  }).eq("id", id).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }

  // Revertir el efecto viejo y aplicar el nuevo (destino/cantidad pudieron cambiar).
  if (old) {
    const o = old as EfectoDistribucion
    await ajustarStockDistribucion(sb, escuela_id, o, -1)
    await ajustarStockDistribucion(sb, escuela_id, { entorno_id: o.entorno_id, producto: o.producto, unidad: o.unidad, cantidad, es_stock: nuevos.es_stock, entorno_destino_id: nuevos.entorno_destino_id }, 1)
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

/** Agrega una salida nueva a una ordeña/postura existente (subfila en el desplegable). */
export async function agregarDistribucion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const entorno_id = formData.get("entorno_id") as string
  const cantidad = Number(formData.get("cantidad"))
  if (!(cantidad > 0)) return { error: "La cantidad debe ser mayor a cero" }

  const producto = (formData.get("producto") as string) || "Leche"
  const unidad = (formData.get("unidad") as string) || "L"
  const campos = camposDestino(formData.get("destino") as string)

  const sb = await createClient()
  const { error } = await sb.from("distribuciones").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id: (formData.get("ciclo_lectivo_id") as string) || null,
    fecha: formData.get("fecha") as string,
    producto,
    unidad,
    ...campos,
    cantidad,
    precio_unitario: formData.get("precio_unitario") ? Number(formData.get("precio_unitario")) : null,
  })
  if (error) return { error: error.message }

  // Nueva salida → descuenta del stock del entorno (y suma al receptor si es transferencia).
  await ajustarStockDistribucion(sb, escuela_id, { entorno_id, producto, unidad, cantidad, es_stock: campos.es_stock, entorno_destino_id: campos.entorno_destino_id }, 1)

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarDistribucion(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const id = formData.get("distribucion_id") as string

  // Traer la fila antes de borrar para revertir su efecto en el stock.
  const { data: old } = await sb.from("distribuciones")
    .select("producto, unidad, cantidad, es_stock, entorno_destino_id, entorno_id")
    .eq("id", id).eq("escuela_id", escuela_id).maybeSingle()

  await sb.from("distribuciones").delete().eq("id", id).eq("escuela_id", escuela_id)

  if (old) await ajustarStockDistribucion(sb, escuela_id, old as EfectoDistribucion, -1)

  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function registrarDistribuciones(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const fecha = formData.get("fecha") as string
  const producto = (formData.get("producto") as string).trim()
  const unidad = (formData.get("unidad") as string).trim()
  const observaciones = (formData.get("observaciones") as string) || null

  let lineas: LineaInput[]
  try {
    lineas = JSON.parse(formData.get("lineas") as string)
  } catch {
    return { error: "Error en los datos del formulario" }
  }

  // Cada línea: traducimos su token de destino a los campos de la fila
  const procesadas = lineas
    .filter((l) => l.cantidad > 0)
    .map((l) => ({ campos: camposDestino(l.destino), cantidad: l.cantidad, precio_unitario: l.precio_unitario ?? null }))

  const rows = procesadas.map((p) => ({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    ...p.campos,
    fecha,
    producto,
    unidad,
    cantidad: p.cantidad,
    precio_unitario: p.precio_unitario,
    observaciones,
  }))

  if (!rows.length) return { error: "Ingresá al menos una cantidad mayor a cero" }

  const sb = await createClient()

  // Asegurar que el producto esté en el catálogo (normaliza nombres)
  const productoId = await findOrCreateProducto(sb, escuela_id, producto, unidad)

  const { error } = await sb.from("distribuciones").insert(rows)

  if (error) return { error: error.message }

  // Salida → descuenta del stock del entorno (lo que se queda "a stock" no sale)
  const totalSalida = procesadas.filter((p) => !p.campos.es_stock).reduce((s, p) => s + p.cantidad, 0)
  await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: -totalSalida })

  // Transferencia a otro entorno → suma al stock del entorno receptor (mismo producto)
  for (const p of procesadas) {
    if (p.campos.entorno_destino_id) {
      await ajustarStock(sb, { escuelaId: escuela_id, entornoId: p.campos.entorno_destino_id, productoId, delta: p.cantidad })
    }
  }

  // Venta a cliente con precio → entra a la caja de cooperadora (una sola caja)
  try {
    const ventas = procesadas.filter((p) => p.campos.cliente_id && (p.precio_unitario ?? 0) > 0)
    if (ventas.length > 0) {
      const session = await getSession()
      const userId = session?.user.id ?? null
      const ids = [...new Set(ventas.map((p) => p.campos.cliente_id as string))]
      const { data: clientesData } = await sb.from("clientes").select("id, nombre").in("id", ids)
      const nombrePorId = new Map(((clientesData ?? []) as { id: string; nombre: string }[]).map((c) => [c.id, c.nombre]))

      for (const l of ventas) {
        const sub = l.cantidad * (l.precio_unitario as number)
        const { data: mov } = await sb.from("caja_movimientos").insert({
          escuela_id,
          tipo: "venta",
          fecha,
          contraparte_tipo: "cliente",
          contraparte_nombre: nombrePorId.get(l.campos.cliente_id as string) ?? null,
          medio_pago: "efectivo",
          estado: "cobrado",
          subtotal: sub,
          descuento: null,
          total: sub,
          entorno_id,
          observaciones: `Venta de producción · ${producto}`,
          registrado_por: userId,
        }).select("id").single()
        if (mov) {
          await sb.from("caja_items").insert({
            movimiento_id: (mov as { id: string }).id,
            concepto: producto,
            cantidad: l.cantidad,
            precio_unitario: l.precio_unitario,
            subtotal: sub,
          })
        }
      }
    }
  } catch { /* no romper la salida si la caja falla */ }

  revalidatePath(`/entornos/${entorno_id}`)
  revalidatePath("/cooperadora")
  return null
}
