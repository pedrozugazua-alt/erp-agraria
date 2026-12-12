import type { SupabaseClient } from "@supabase/supabase-js"

export async function findOrCreateProducto(
  supabase: SupabaseClient,
  escuelaId: string,
  nombre: string,
  unidad_medida: string
): Promise<string | null> {
  const nombreLimpio = nombre.trim()
  if (!nombreLimpio) return null

  const { data: existente } = await supabase
    .from("productos")
    .select("id")
    .eq("escuela_id", escuelaId)
    .ilike("nombre", nombreLimpio)
    .maybeSingle()

  if (existente) return (existente as { id: string }).id

  const { data: nuevo } = await supabase
    .from("productos")
    .insert({ escuela_id: escuelaId, nombre: nombreLimpio, unidad_medida, activo: true })
    .select("id")
    .single()

  return (nuevo as { id: string } | null)?.id ?? null
}
