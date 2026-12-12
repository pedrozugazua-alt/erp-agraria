import { createClient } from "@/lib/supabase/server"
import type { PermisoMap } from "@/lib/permisos"

export interface RolPermisoRow {
  rol: string
  modulo: string
  puede_ver: boolean
  puede_editar: boolean
}

// Todas las filas de la escuela (para la matriz de configuración).
export async function getPermisosEscuela(escuelaId: string): Promise<RolPermisoRow[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("rol_permisos")
    .select("rol, modulo, puede_ver, puede_editar")
    .eq("escuela_id", escuelaId)
  return (data ?? []) as RolPermisoRow[]
}

// Mapa de permisos de un rol (para el nav y el gating de páginas).
export async function getPermisosRol(escuelaId: string, rol: string): Promise<PermisoMap> {
  const sb = await createClient()
  const { data } = await sb
    .from("rol_permisos")
    .select("modulo, puede_ver, puede_editar")
    .eq("escuela_id", escuelaId)
    .eq("rol", rol)
  const map: PermisoMap = {}
  for (const r of (data ?? []) as { modulo: string; puede_ver: boolean; puede_editar: boolean }[]) {
    map[r.modulo] = { ver: r.puede_ver, editar: r.puede_editar }
  }
  return map
}
