import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { resolverDestino } from "@/lib/queries/distribuciones"

// ────────────────────────────────────────────────────────────────────────
// Ventas y salidas de TODOS los entornos. La fuente real es `distribuciones`
// (lo que se carga en cada entorno: leche al kiosco, huevos al comedor, etc.).
// Una salida con precio es una venta; sin precio es entrega (comedor, otro
// entorno, donación).
// ────────────────────────────────────────────────────────────────────────

export interface SalidaRow {
  id: string
  fecha: string
  entorno_id: string
  entorno_nombre: string
  entorno_tipo: string
  producto: string
  cantidad: number
  unidad: string
  precio_unitario: number | null
  monto: number
  destino_label: string
  destino_tipo: string
  es_venta: boolean
}

export async function getSalidas(escuelaId: string, desde: string, hasta: string): Promise<SalidaRow[]> {
  const sb = await createClient()
  type Raw = {
    id: string; fecha: string; entorno_id: string; producto: string; cantidad: number; unidad: string
    precio_unitario: number | null; es_descarte: boolean | null; es_comedor: boolean | null; es_stock: boolean | null
    destino_especial: string | null
    entornos: { nombre: string; tipo: string } | null
    clientes: { nombre: string; tipo: string } | null
    entorno_destino: { nombre: string } | null
  }
  const rows = await fetchAll<Raw>((from, to) =>
    sb.from("distribuciones")
      .select("id, fecha, entorno_id, producto, cantidad, unidad, precio_unitario, es_descarte, es_comedor, es_stock, destino_especial, entornos!entorno_id(nombre, tipo), clientes(nombre, tipo), entorno_destino:entornos!entorno_destino_id(nombre)")
      .eq("escuela_id", escuelaId)
      .gte("fecha", desde).lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .range(from, to),
  )
  return rows
    // "A stock" no es una salida: la producción quedó en el entorno
    .filter((r) => !r.es_stock)
    .map((r) => {
      const { label, tipo } = resolverDestino({
        es_descarte: r.es_descarte, es_comedor: r.es_comedor, es_stock: r.es_stock,
        destino_especial: r.destino_especial, entorno_destino_nombre: r.entorno_destino?.nombre ?? null,
        cliente_nombre: r.clientes?.nombre ?? null, cliente_tipo: r.clientes?.tipo ?? null,
      })
      const monto = (Number(r.precio_unitario) || 0) * Number(r.cantidad)
      return {
        id: r.id, fecha: r.fecha, entorno_id: r.entorno_id,
        entorno_nombre: r.entornos?.nombre?.trim() ?? "—", entorno_tipo: r.entornos?.tipo ?? "",
        producto: r.producto, cantidad: Number(r.cantidad), unidad: r.unidad,
        precio_unitario: r.precio_unitario, monto,
        destino_label: label, destino_tipo: tipo, es_venta: monto > 0,
      }
    })
}
