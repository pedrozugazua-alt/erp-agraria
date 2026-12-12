"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { permisoCargarNota } from "@/lib/auth/gate"
import { cargaSinRestriccion } from "@/lib/permisos"
import { ventanaAbierta } from "@/lib/queries/ventanas-carga"
import type { Valoracion } from "@/lib/notas-avance-config"

export async function guardarNotaAvance(args: {
  cursoId: string
  cicloId: string
  materiaId: string
  alumnoId: string
  instancia: string
  valoracion: Valoracion | null
  observaciones: string | null
}): Promise<{ error?: string } | null> {
  const ok = await permisoCargarNota("notas-avance", args)
  if ("error" in ok) return { error: ok.error }
  const { session, escuelaId } = ok

  // Candado por ventana de carga: dirección/admin lo ignoran.
  if (!cargaSinRestriccion(ok.rol) && !(await ventanaAbierta(escuelaId, args.cicloId, "avance", args.instancia))) {
    return { error: "La carga de esta instancia de avance está cerrada por dirección." }
  }

  const supabase = await createClient()
  const obs = args.observaciones?.trim() || null

  // Sin valoración ni observación → borrar el registro si existe.
  if (!args.valoracion && !obs) {
    const { error } = await supabase
      .from("notas_avance")
      .delete()
      .eq("curso_id", args.cursoId)
      .eq("materia_id", args.materiaId)
      .eq("alumno_id", args.alumnoId)
      .eq("instancia", args.instancia)
    if (error) return { error: error.message }
    revalidatePath("/notas-avance")
    return null
  }

  const { error } = await supabase.from("notas_avance").upsert(
    {
      escuela_id: escuelaId,
      ciclo_lectivo_id: args.cicloId,
      curso_id: args.cursoId,
      materia_id: args.materiaId,
      alumno_id: args.alumnoId,
      instancia: args.instancia,
      valoracion: args.valoracion,
      observaciones: obs,
      registrado_por: session!.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "curso_id,materia_id,alumno_id,instancia" },
  )

  if (error) return { error: error.message }
  revalidatePath("/notas-avance")
  return null
}
