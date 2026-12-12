import { createClient } from "@/lib/supabase/server"

// Helpers de lotes de parrilleros (sin "use server": no son acciones).
type SB = Awaited<ReturnType<typeof createClient>>

/**
 * Cierra el lote cuando no le quedan aves (faenadas + bajas >= inicial) y lo
 * reabre si una corrección vuelve a dejar aves vivas. Se llama después de
 * CUALQUIER cambio en bajas o faenas: antes solo lo hacía "registrar faena",
 * y un lote que llegaba a 0 por una baja o una edición quedaba activo.
 */
export async function sincronizarEstadoLote(sb: SB, loteId: string | null | undefined) {
  if (!loteId) return
  const [{ data: lote }, { data: faenas }, { data: bajas }] = await Promise.all([
    sb.from("parrillero_lotes").select("cantidad_inicial, estado").eq("id", loteId).maybeSingle(),
    sb.from("parrillero_faenas").select("cantidad_faenados, fecha_faena").eq("lote_id", loteId),
    sb.from("parrillero_mortalidad").select("cantidad, fecha").eq("lote_id", loteId),
  ])
  const l = lote as { cantidad_inicial: number; estado: string } | null
  if (!l || !l.cantidad_inicial) return
  const f = (faenas ?? []) as { cantidad_faenados: number; fecha_faena: string }[]
  const b = (bajas ?? []) as { cantidad: number; fecha: string }[]
  const salieron = f.reduce((s, r) => s + Number(r.cantidad_faenados ?? 0), 0) + b.reduce((s, r) => s + Number(r.cantidad ?? 0), 0)

  if (salieron >= l.cantidad_inicial && l.estado === "activo") {
    const ultima = [...f.map((r) => r.fecha_faena), ...b.map((r) => r.fecha)].filter(Boolean).sort().pop() ?? null
    await sb.from("parrillero_lotes").update({ estado: "faenado", fecha_cierre: ultima }).eq("id", loteId)
  } else if (salieron < l.cantidad_inicial && l.estado === "faenado") {
    await sb.from("parrillero_lotes").update({ estado: "activo", fecha_cierre: null }).eq("id", loteId)
  }
}

/** Kg con que una faena entra al stock de Pollo (canal; si no hay, vivo). */
export const kgFaena = (r: { peso_canal_total_kg: number | null; peso_vivo_total_kg: number | null } | null) =>
  r ? Number(r.peso_canal_total_kg ?? r.peso_vivo_total_kg ?? 0) : 0
