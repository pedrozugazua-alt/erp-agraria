import { createClient } from "@/lib/supabase/server"

export interface CargaCombustible {
  id: string
  fecha: string
  tipo: "nafta" | "gasoil"
  destino: string
  vehiculo_id: string | null
  litros: number
  precio_litro: number | null
  responsable: string | null
  observaciones: string | null
}

export async function getCargasCombustible(escuelaId: string, desde: string, hasta: string): Promise<CargaCombustible[]> {
  const sb = await createClient()
  const out: CargaCombustible[] = []
  for (let from = 0; ; from += 1000) {
    const { data } = await sb
      .from("combustible_cargas")
      .select("id, fecha, tipo, destino, vehiculo_id, litros, precio_litro, responsable, observaciones")
      .eq("escuela_id", escuelaId)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + 999)
    const rows = (data ?? []) as CargaCombustible[]
    out.push(...rows.map((r) => ({ ...r, litros: Number(r.litros), precio_litro: r.precio_litro == null ? null : Number(r.precio_litro) })))
    if (rows.length < 1000) break
  }
  return out
}

/** Cargas de los últimos `dias` días: el form simple las usa para destinos habituales, último precio y "ya cargado". */
export async function getCargasRecientes(escuelaId: string, dias = 400): Promise<CargaCombustible[]> {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return getCargasCombustible(escuelaId, d.toLocaleDateString("en-CA"), new Date().toLocaleDateString("en-CA"))
}

/** Destinos ya usados (para el autocompletar del formulario). */
export async function getDestinosCombustible(escuelaId: string): Promise<string[]> {
  const sb = await createClient()
  const { data } = await sb.from("combustible_cargas").select("destino").eq("escuela_id", escuelaId).limit(2000)
  return [...new Set(((data ?? []) as { destino: string }[]).map((d) => d.destino.trim()))].sort((a, b) => a.localeCompare(b))
}
