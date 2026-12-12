import { createClient } from "@/lib/supabase/server"

export interface VentaItem {
  id: string
  producto_id: string | null
  producto_nombre: string
  descripcion: string | null
  entorno_id: string | null
  cantidad: number
  unidad_medida: string
  precio_unitario: number
  subtotal: number
}

export interface Venta {
  id: string
  fecha: string
  cliente_nombre: string | null
  cliente_apellido: string | null
  cliente_cuit_cuil: string | null
  medio_pago: string
  subtotal: number
  descuento: number | null
  total: number
  estado: string
  comprobante_tipo: string | null
  comprobante_numero: string | null
  comprobante_cae: string | null
  observaciones: string | null
  created_at: string
  venta_items: VentaItem[]
}

export interface VentaListItem {
  id: string
  fecha: string
  cliente_nombre: string | null
  cliente_apellido: string | null
  cliente_cuit_cuil: string | null
  medio_pago: string
  total: number
  estado: string
  comprobante_numero: string | null
  comprobante_cae: string | null
  created_at: string
  _items_count: number
}

export async function getVentas(escuelaId: string, limit = 100): Promise<VentaListItem[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ventas")
    .select(`
      id, fecha, cliente_nombre, cliente_apellido, cliente_cuit_cuil,
      medio_pago, total, estado, comprobante_numero, comprobante_cae, created_at,
      venta_items(id)
    `)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit)

  return ((data ?? []) as unknown as (Omit<VentaListItem, "_items_count"> & { venta_items: { id: string }[] })[])
    .map((v) => ({ ...v, _items_count: v.venta_items?.length ?? 0 }))
}

export async function getVentaDetalle(ventaId: string): Promise<Venta | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ventas")
    .select(`
      id, fecha, cliente_nombre, cliente_apellido, cliente_cuit_cuil,
      medio_pago, subtotal, descuento, total, estado,
      comprobante_tipo, comprobante_numero, comprobante_cae,
      observaciones, created_at,
      venta_items(id, producto_id, producto_nombre, descripcion, entorno_id, cantidad, unidad_medida, precio_unitario, subtotal)
    `)
    .eq("id", ventaId)
    .single()
  return data as unknown as Venta | null
}
