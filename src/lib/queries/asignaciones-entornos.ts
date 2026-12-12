import { createClient } from "@/lib/supabase/server"

/** Todas las asignaciones usuario↔entorno de la escuela (para la config). */
export async function getAsignacionesEntornos(escuelaId: string): Promise<{ user_id: string; entorno_id: string }[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("usuario_entornos")
    .select("user_id, entorno_id")
    .eq("escuela_id", escuelaId)
  return (data ?? []) as { user_id: string; entorno_id: string }[]
}

/** Filtra una lista de entornos por los asignados al usuario. Sin asignaciones = ve todos. */
export function filtrarPorAsignacion<T extends { id: string }>(entornos: T[], asignados: string[]): T[] {
  if (asignados.length === 0) return entornos
  const set = new Set(asignados)
  return entornos.filter((e) => set.has(e.id))
}

/** Entornos asignados a un usuario (para scopear sus vistas/carga). Vacío = ve todos. */
export async function getEntornosDeUsuario(userId: string): Promise<string[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("usuario_entornos")
    .select("entorno_id")
    .eq("user_id", userId)
  return (data ?? []).map((r) => (r as { entorno_id: string }).entorno_id)
}
