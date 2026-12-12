"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { cargaSinRestriccion } from "@/lib/permisos"
import type { TipoVentana } from "@/lib/queries/ventanas-carga"

/**
 * Abre o cierra una ventana de carga de notas. Solo dirección/administración.
 */
export async function setVentanaCarga(
  cicloId: string,
  tipo: TipoVentana,
  clave: string,
  abierta: boolean,
): Promise<{ error?: string } | null> {
  const session = await getSession()
  const rol = session?.roles[0]
  if (!rol) return { error: "No autorizado" }
  if (!cargaSinRestriccion(rol.rol)) return { error: "Solo dirección puede cambiar las ventanas de carga." }

  const supabase = await createClient()
  const { error } = await supabase.from("ventanas_carga").upsert(
    {
      escuela_id: rol.escuela_id,
      ciclo_lectivo_id: cicloId,
      tipo,
      clave,
      abierta,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "ciclo_lectivo_id,tipo,clave" },
  )
  if (error) return { error: error.message }

  revalidatePath("/configuracion/ventanas-carga")
  revalidatePath("/calificaciones")
  revalidatePath("/notas-avance")
  return null
}
