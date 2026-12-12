import { createClient } from "@/lib/supabase/server"

export interface KioscoStock {
  producto: string
  unidad: string
  disponible: number
}

export interface DestinoStock {
  producto: string
  unidad: string
  disponible: number
}

export async function getStockDestino(escuelaId: string, destino: "comedor" | "cooperadora"): Promise<DestinoStock[]> {
  const supabase = await createClient()

  const { data: entradasDist } = await supabase
    .from("distribuciones")
    .select("producto, unidad, cantidad")
    .eq("escuela_id", escuelaId)
    .eq("destino_especial", destino)

  const { data: entradasMov } = await supabase
    .from("movimientos")
    .select("cantidad, unidad_medida, productos(nombre), recursos(nombre)")
    .eq("escuela_id", escuelaId)
    .eq("destino_especial", destino)

  const entradasMovMapped = (entradasMov ?? []).map((m) => {
    const r = m as unknown as { cantidad: number; unidad_medida: string; productos: { nombre: string } | null; recursos: { nombre: string } | null }
    return { producto: r.productos?.nombre ?? r.recursos?.nombre ?? "—", unidad: r.unidad_medida, cantidad: r.cantidad }
  })

  const entradas = [...(entradasDist ?? []), ...entradasMovMapped]
  if (!entradas.length) return []

  const stock: Record<string, { unidad: string; disponible: number }> = {}
  for (const e of entradas) {
    const key = e.producto.toLowerCase().trim()
    if (!stock[key]) stock[key] = { unidad: e.unidad, disponible: 0 }
    stock[key].disponible += Number(e.cantidad)
  }

  return Object.entries(stock)
    .map(([producto, v]) => ({ producto, unidad: v.unidad, disponible: parseFloat(v.disponible.toFixed(3)) }))
    .filter((s) => s.disponible > 0)
}

export async function getStockKiosco(escuelaId: string): Promise<KioscoStock[]> {
  const supabase = await createClient()

  // Entradas desde distribuciones (tab Salidas de cada entorno)
  const { data: entradasDist } = await supabase
    .from("distribuciones")
    .select("producto, unidad, cantidad")
    .eq("escuela_id", escuelaId)
    .eq("destino_especial", "kiosco")

  // Entradas desde movimientos (dialog movimientos con destino kiosco)
  const { data: entradasMov } = await supabase
    .from("movimientos")
    .select("cantidad, unidad_medida, productos(nombre), recursos(nombre)")
    .eq("escuela_id", escuelaId)
    .eq("destino_especial", "kiosco")

  const entradasMovMapped = (entradasMov ?? []).map((m) => {
    const r = m as unknown as { cantidad: number; unidad_medida: string; productos: { nombre: string } | null; recursos: { nombre: string } | null }
    return {
      producto: r.productos?.nombre ?? r.recursos?.nombre ?? "—",
      unidad: r.unidad_medida,
      cantidad: r.cantidad,
    }
  })

  const entradas = [...(entradasDist ?? []), ...entradasMovMapped]
  if (!entradas.length) return []

  const { data: ventasActivas } = await supabase
    .from("ventas")
    .select("id")
    .eq("escuela_id", escuelaId)
    .neq("estado", "anulada")

  const ventaIds = (ventasActivas ?? []).map((v: { id: string }) => v.id)

  let salidas: { producto_nombre: string; cantidad: number }[] = []
  if (ventaIds.length > 0) {
    const { data } = await supabase
      .from("venta_items")
      .select("producto_nombre, cantidad")
      .in("venta_id", ventaIds)
    salidas = data ?? []
  }

  const stock: Record<string, { unidad: string; disponible: number }> = {}

  for (const e of entradas) {
    const key = e.producto.toLowerCase().trim()
    if (!stock[key]) stock[key] = { unidad: e.unidad, disponible: 0 }
    stock[key].disponible += Number(e.cantidad)
  }

  for (const s of salidas) {
    const key = s.producto_nombre.toLowerCase().trim()
    if (stock[key]) stock[key].disponible -= Number(s.cantidad)
  }

  return Object.entries(stock)
    .map(([producto, v]) => ({ producto, unidad: v.unidad, disponible: parseFloat(v.disponible.toFixed(3)) }))
    .filter((s) => s.disponible > 0)
}
