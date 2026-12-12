import { createClient } from "@/lib/supabase/server"

export interface Cuenta {
  id: string
  nombre: string
  tipo: "ingreso" | "egreso"
}

export interface MovimientoFinanciero {
  id: string
  tipo: "ingreso" | "egreso"
  monto: number
  fecha: string
  concepto: string
  comprobante: string | null
  cuentas: { nombre: string; tipo: string } | null
  entornos: { nombre: string } | null
  registrador: { nombre: string; apellido: string } | null
}

export interface BalanceCuenta {
  cuenta: Cuenta
  total: number
}

export async function getCuentas(escuelaId: string): Promise<Cuenta[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("cuentas")
    .select("id, nombre, tipo")
    .eq("escuela_id", escuelaId)
    .order("tipo")
    .order("nombre")
  return (data ?? []) as unknown as Cuenta[]
}

export async function getMovimientosFinancieros(
  escuelaId: string,
  opts: { limit?: number; tipo?: string } = {}
): Promise<MovimientoFinanciero[]> {
  const supabase = await createClient()
  let query = supabase
    .from("movimientos_financieros")
    .select(`
      id, tipo, monto, fecha, concepto, comprobante,
      cuentas(nombre, tipo),
      entornos(nombre),
      registrador:profiles!registrado_por(nombre, apellido)
    `)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 100)

  if (opts.tipo) query = query.eq("tipo", opts.tipo)

  const { data } = await query
  return (data ?? []) as unknown as MovimientoFinanciero[]
}

export async function getBalanceResumen(escuelaId: string): Promise<{
  totalIngresos: number
  totalEgresos: number
  saldo: number
}> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("movimientos_financieros")
    .select("tipo, monto")
    .eq("escuela_id", escuelaId)

  const ingresos = (data ?? []).filter((m: { tipo: string }) => m.tipo === "ingreso")
    .reduce((s: number, m: { monto: number }) => s + m.monto, 0)
  const egresos = (data ?? []).filter((m: { tipo: string }) => m.tipo === "egreso")
    .reduce((s: number, m: { monto: number }) => s + m.monto, 0)

  return { totalIngresos: ingresos, totalEgresos: egresos, saldo: ingresos - egresos }
}
