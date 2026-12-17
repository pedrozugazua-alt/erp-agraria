"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

const PUEDE_CONFIGURAR = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]

export async function setPermiso(
  rol: string,
  modulo: string,
  ver: boolean,
  editar: boolean
): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const activeRol = session.roles[0].rol
  if (!PUEDE_CONFIGURAR.includes(activeRol)) return { error: "No tenés permiso para configurar permisos" }
  const escuelaId = session.roles[0].escuela_id
  const sb = await createClient()

  const editarFinal = ver && editar // no se puede editar lo que no se ve

  const { error } = await sb.from("rol_permisos").upsert(
    {
      escuela_id: escuelaId,
      rol,
      modulo,
      puede_ver: ver,
      puede_editar: editarFinal,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "escuela_id,rol,modulo" }
  )
  if (error) return { error: error.message }

  revalidatePath("/configuracion/permisos")
  revalidatePath("/", "layout") // refresca el menú en toda la app
  return null
}
