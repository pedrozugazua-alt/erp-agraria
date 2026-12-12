import { createClient } from "@/lib/supabase/server"

export interface Canje {
  id: string
  fecha: string
  entorno_origen_id: string | null
  entorno_origen_nombre: string | null
  entorno_destino_id: string | null
  entorno_destino_nombre: string | null
  proveedor: string | null
  grano: string
  grano_cantidad: number
  grano_unidad: string
  grano_valor_unit_usd: number | null
  grano_valor_unit_ars: number | null
  tasa_conversion: number
  alimento_tipo: string
  alimento_cantidad: number
  alimento_unidad: string
  observaciones: string | null
}

export async function getCanjes(escuelaId: string, cicloId: string): Promise<Canje[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("canjes")
    .select(`
      id, fecha, entorno_origen_id, entorno_destino_id, proveedor,
      grano, grano_cantidad, grano_unidad, grano_valor_unit_usd, grano_valor_unit_ars,
      tasa_conversion, alimento_tipo, alimento_cantidad, alimento_unidad, observaciones,
      entorno_origen:entornos!entorno_origen_id(nombre),
      entorno_destino:entornos!entorno_destino_id(nombre)
    `)
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return ((data ?? []) as unknown as (Omit<Canje, "entorno_origen_nombre" | "entorno_destino_nombre"> & {
    entorno_origen: { nombre: string } | null
    entorno_destino: { nombre: string } | null
  })[]).map((c) => ({
    ...c,
    entorno_origen_nombre: c.entorno_origen?.nombre ?? null,
    entorno_destino_nombre: c.entorno_destino?.nombre ?? null,
  }))
}
