import { createClient } from "@/lib/supabase/server"

export interface EscuelaCentro {
  lat: number
  lng: number
}

/** Punto guardado de la escuela para centrar mapas. Null si todavía no se fijó. */
export async function getEscuelaCentro(escuelaId: string): Promise<EscuelaCentro | null> {
  const sb = await createClient()
  const { data } = await sb
    .from("escuelas")
    .select("lat, lng")
    .eq("id", escuelaId)
    .maybeSingle()
  if (!data || data.lat == null || data.lng == null) return null
  return { lat: Number(data.lat), lng: Number(data.lng) }
}
