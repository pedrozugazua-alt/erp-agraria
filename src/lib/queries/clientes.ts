import { createClient } from "@/lib/supabase/server"

export interface Cliente {
  id: string
  nombre: string
  tipo: string
  entorno_ref_id: string | null
  activo: boolean
  observaciones: string | null
}

export async function getClientes(escuelaId: string): Promise<Cliente[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("clientes")
    .select("id, nombre, tipo, entorno_ref_id, activo, observaciones")
    .eq("escuela_id", escuelaId)
    .order("nombre")
  return (data ?? []) as unknown as Cliente[]
}
