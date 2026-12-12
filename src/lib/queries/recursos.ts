import { createClient } from "@/lib/supabase/server"

export interface RecursoEntorno {
  id: string
  nombre: string
  tipo: string | null
  cantidad: number
  estado: string | null
  descripcion: string | null
}

export async function getRecursosEntorno(entornoId: string): Promise<RecursoEntorno[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("recursos")
    .select("id, nombre, tipo, cantidad, estado, descripcion")
    .eq("entorno_id", entornoId)
    .order("tipo", { nullsFirst: false })
    .order("nombre")
  return (data ?? []) as RecursoEntorno[]
}
