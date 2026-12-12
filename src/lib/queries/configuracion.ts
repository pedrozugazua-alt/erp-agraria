import { createAdminClient } from "@/lib/supabase/admin"
import type { AppRole } from "@/types/database"

export interface UsuarioConRol {
  id: string
  user_rol_id: string
  nombre: string
  apellido: string
  dni: string | null
  telefono: string | null
  email: string | null
  rol: AppRole
  activo: boolean
  /** Último cambio de acceso (revocado / reactivado), si está registrado. */
  actualizado_at?: string | null
  actualizado_por_nombre?: string | null
}

export async function getUsuariosEscuela(escuelaId: string, activo = true): Promise<UsuarioConRol[]> {
  const supabase = createAdminClient()
  const { data } = await supabase
    .from("user_roles")
    .select(`
      *,
      profiles(id, nombre, apellido, dni, telefono)
    `)
    .eq("escuela_id", escuelaId)
    .eq("activo", activo)
    .order("rol")

  // El email vive en auth.users → lo traemos con el admin client y mapeamos por id.
  const emailPorId = new Map<string, string | null>()
  try {
    const { data: users } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
    for (const u of users?.users ?? []) emailPorId.set(u.id, u.email ?? null)
  } catch { /* si falla, seguimos sin email */ }

  type Row = {
    id: string
    rol: AppRole
    activo: boolean
    actualizado_at?: string | null
    actualizado_por?: string | null
    profiles: { id: string; nombre: string; apellido: string; dni: string | null; telefono: string | null } | null
  }
  const rows = (data ?? []) as unknown as Row[]

  // Nombre de quien hizo el último cambio de acceso (si está registrado)
  const autores = [...new Set(rows.map((r) => r.actualizado_por).filter((x): x is string => !!x))]
  const nombrePorId = new Map<string, string>()
  if (autores.length) {
    const { data: ps } = await supabase.from("profiles").select("id, nombre, apellido").in("id", autores)
    for (const p of (ps ?? []) as { id: string; nombre: string; apellido: string }[]) nombrePorId.set(p.id, `${p.nombre} ${p.apellido}`.trim())
  }

  return rows
    .filter((r) => r.profiles)
    .map((r) => ({
      id: r.profiles!.id,
      user_rol_id: r.id,
      nombre: r.profiles!.nombre,
      apellido: r.profiles!.apellido,
      dni: r.profiles!.dni,
      telefono: r.profiles!.telefono ?? null,
      email: emailPorId.get(r.profiles!.id) ?? null,
      rol: r.rol,
      activo: r.activo,
      actualizado_at: r.actualizado_at ?? null,
      actualizado_por_nombre: r.actualizado_por ? nombrePorId.get(r.actualizado_por) ?? null : null,
    }))
}
