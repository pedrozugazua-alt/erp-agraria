import { createClient } from "@/lib/supabase/server"

export interface AlumnoEvento {
  id: string
  alumno_id: string
  fecha: string
  tipo: string
  titulo: string
  descripcion: string | null
  responsable_id: string | null
  responsable_nombre: string | null
  referencia_tipo: string | null
  referencia_id: string | null
  adjuntos_urls: string[] | null
  created_at: string
}

export async function getEventosAlumno(alumnoId: string): Promise<AlumnoEvento[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("alumnos_eventos")
    .select(`
      id, alumno_id, fecha, tipo, titulo, descripcion,
      responsable_id, referencia_tipo, referencia_id, adjuntos_urls, created_at,
      responsable:profiles!responsable_id(nombre, apellido)
    `)
    .eq("alumno_id", alumnoId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })

  return ((data ?? []) as unknown as (Omit<AlumnoEvento, "responsable_nombre"> & {
    responsable: { nombre: string; apellido: string } | null
  })[]).map((e) => ({
    ...e,
    responsable_nombre: e.responsable ? `${e.responsable.apellido}, ${e.responsable.nombre}` : null,
  }))
}
