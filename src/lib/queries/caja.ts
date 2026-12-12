import { createClient } from "@/lib/supabase/server"

export interface CajaItem {
  id: string
  producto_id: string | null
  concepto: string
  cantidad: number
  precio_unitario: number
  subtotal: number
}

export interface CajaMovimiento {
  id: string
  tipo: string                  // venta | ingreso | gasto | compra
  fecha: string
  comprobante_clase: string | null
  comprobante_numero: string | null
  contraparte_tipo: string | null
  contraparte_nombre: string | null
  contraparte_apellido: string | null
  contraparte_cuit: string | null
  contraparte_contacto: string | null
  medio_pago: string
  estado: string                // cobrado | pagado | pendiente | anulado
  subtotal: number
  descuento: number | null
  total: number
  observaciones: string | null
  cheque_numero?: string | null
  cheque_banco?: string | null
  cheque_fecha_cobro?: string | null
  created_at: string
  items: CajaItem[]
}

const ENTRAN = ["venta", "ingreso"]

export function esIngreso(tipo: string): boolean {
  return ENTRAN.includes(tipo)
}

export async function getCajaMovimientos(escuelaId: string, limit = 300): Promise<CajaMovimiento[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_movimientos")
    .select(`*, caja_items ( id, producto_id, concepto, cantidad, precio_unitario, subtotal )`)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit)

  return (data ?? []).map((m: Record<string, unknown>) => ({
    ...(m as unknown as CajaMovimiento),
    items: ((m.caja_items as CajaItem[]) ?? []),
  })) as CajaMovimiento[]
}

export async function getCajaMovimiento(id: string, escuelaId: string): Promise<CajaMovimiento | null> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_movimientos")
    .select(`*, caja_items ( id, producto_id, concepto, cantidad, precio_unitario, subtotal )`)
    .eq("id", id)
    .eq("escuela_id", escuelaId)
    .maybeSingle()

  if (!data) return null
  return {
    ...(data as unknown as CajaMovimiento),
    items: ((data.caja_items as CajaItem[]) ?? []),
  } as CajaMovimiento
}

/** Balance de la caja de cooperadora (fuente única). Excluye anulados. */
export async function getBalanceCajaResumen(escuelaId: string): Promise<{
  totalIngresos: number
  totalEgresos: number
  saldo: number
}> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_movimientos")
    .select("tipo, total, estado")
    .eq("escuela_id", escuelaId)

  const vivos = ((data ?? []) as { tipo: string; total: number; estado: string }[])
    .filter((r) => r.estado !== "anulado")
  const totalIngresos = vivos.filter((r) => ENTRAN.includes(r.tipo)).reduce((s, r) => s + r.total, 0)
  const totalEgresos = vivos.filter((r) => !ENTRAN.includes(r.tipo)).reduce((s, r) => s + r.total, 0)
  return { totalIngresos, totalEgresos, saldo: totalIngresos - totalEgresos }
}

export interface CajaAdjunto {
  id: string
  nombre_archivo: string
  storage_path: string
  content_type: string | null
  created_at: string
  signed_url: string | null
}

/** Adjuntos (facturas/comprobantes) de un movimiento, con URL firmada para verlos. */
export async function getCajaAdjuntos(movimientoId: string, escuelaId: string): Promise<CajaAdjunto[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("caja_adjuntos")
    .select("id, nombre_archivo, storage_path, content_type, created_at")
    .eq("movimiento_id", movimientoId)
    .eq("escuela_id", escuelaId)
    .order("created_at", { ascending: true })

  const rows = (data ?? []) as Omit<CajaAdjunto, "signed_url">[]
  const out: CajaAdjunto[] = []
  for (const r of rows) {
    const { data: signed } = await sb.storage.from("comprobantes").createSignedUrl(r.storage_path, 3600)
    out.push({ ...r, signed_url: signed?.signedUrl ?? null })
  }
  return out
}

/** Próximo número de comprobante (preview). En el alta se recalcula de forma autoritativa. */
export async function getProximoComprobante(escuelaId: string): Promise<string> {
  const sb = await createClient()
  const { count } = await sb
    .from("caja_movimientos")
    .select("id", { count: "exact", head: true })
    .eq("escuela_id", escuelaId)
    .not("comprobante_numero", "is", null)
  return formatComprobante((count ?? 0) + 1)
}

export function formatComprobante(n: number): string {
  return `0001-${String(n).padStart(8, "0")}`
}

export interface CajaResumen {
  ingresosMes: number
  variacionPct: number | null
  mesLabel: string
  comprobantes: number
  comprobantesPendientes: number
  productoEstrella: string | null
  productoEstrellaPct: number | null
  clientes: number
  clientesRecurrentes: number
}

const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

export function calcularResumen(movs: CajaMovimiento[]): CajaResumen {
  const hoy = new Date()
  const mesActual = hoy.toISOString().slice(0, 7)      // YYYY-MM
  const prev = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)
  const mesPrevio = prev.toISOString().slice(0, 7)

  const vivos = movs.filter((m) => m.estado !== "anulado")

  const ingresosMes = vivos
    .filter((m) => esIngreso(m.tipo) && m.fecha.startsWith(mesActual))
    .reduce((s, m) => s + m.total, 0)
  const ingresosPrev = vivos
    .filter((m) => esIngreso(m.tipo) && m.fecha.startsWith(mesPrevio))
    .reduce((s, m) => s + m.total, 0)
  const variacionPct = ingresosPrev > 0 ? Math.round(((ingresosMes - ingresosPrev) / ingresosPrev) * 100) : null

  const conComprobante = vivos.filter((m) => m.comprobante_numero)
  const comprobantesPendientes = vivos.filter((m) => m.estado === "pendiente").length

  // Producto estrella (por facturación) entre ventas
  const porProducto = new Map<string, number>()
  let totalVentas = 0
  for (const m of vivos.filter((x) => x.tipo === "venta")) {
    for (const it of m.items) {
      porProducto.set(it.concepto, (porProducto.get(it.concepto) ?? 0) + it.subtotal)
      totalVentas += it.subtotal
    }
  }
  let productoEstrella: string | null = null
  let productoEstrellaPct: number | null = null
  if (porProducto.size > 0 && totalVentas > 0) {
    const [nombre, monto] = [...porProducto.entries()].sort((a, b) => b[1] - a[1])[0]
    productoEstrella = nombre
    productoEstrellaPct = Math.round((monto / totalVentas) * 100)
  }

  // Clientes (contraparte tipo cliente con nombre)
  const conteoCliente = new Map<string, number>()
  for (const m of vivos.filter((x) => x.contraparte_tipo === "cliente")) {
    const key = `${m.contraparte_apellido ?? ""} ${m.contraparte_nombre ?? ""}`.trim().toLowerCase()
    if (!key) continue
    conteoCliente.set(key, (conteoCliente.get(key) ?? 0) + 1)
  }
  const clientes = conteoCliente.size
  const clientesRecurrentes = [...conteoCliente.values()].filter((c) => c > 1).length

  return {
    ingresosMes,
    variacionPct,
    mesLabel: MESES[hoy.getMonth()],
    comprobantes: conComprobante.length,
    comprobantesPendientes,
    productoEstrella,
    productoEstrellaPct,
    clientes,
    clientesRecurrentes,
  }
}
