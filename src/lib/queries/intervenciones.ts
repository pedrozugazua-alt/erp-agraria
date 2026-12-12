import { createClient } from "@/lib/supabase/server"
import type { ParticipanteIntervencion } from "@/lib/intervenciones-config"

export interface Intervencion {
  id: string
  alumno_id: string
  fecha: string
  motivo: string
  situacion: string | null
  acciones: string | null
  acuerdos: string | null
  seguimiento_fecha: string | null
  participantes: ParticipanteIntervencion[]
  otros_participantes: string | null
  acta_id: string | null
  registrado_por: string | null
  created_at: string
}

/** `tablaFaltante` = todavía no se corrió 20261030_intervenciones_alumno.sql */
export async function getIntervencionesAlumno(alumnoId: string): Promise<{ items: Intervencion[]; tablaFaltante: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("intervenciones_alumno")
    .select("*")
    .eq("alumno_id", alumnoId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
  if (error) return { items: [], tablaFaltante: /intervenciones_alumno/.test(error.message) }
  return { items: (data ?? []) as Intervencion[], tablaFaltante: false }
}
