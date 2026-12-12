"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { hoyISO } from "@/lib/utils"
import { MOTIVOS_INTERVENCION, ROLES_INTERVIENEN, motivoLabel, type ParticipanteIntervencion } from "@/lib/intervenciones-config"

type Result = { error?: string } | null

export interface IntervencionInput {
  id?: string
  alumnoId: string
  cicloId: string | null
  fecha: string
  motivo: string
  situacion: string
  acciones: string
  acuerdos: string
  seguimientoFecha: string | null
  participantes: ParticipanteIntervencion[]
  otrosParticipantes: string
}

export async function guardarIntervencion(input: IntervencionInput): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_INTERVIENEN.includes(session.roles[0].rol)) return { error: "Tu rol no puede registrar intervenciones" }
  const escuelaId = session.roles[0].escuela_id

  if (!MOTIVOS_INTERVENCION.some((m) => m.id === input.motivo)) return { error: "Elegí el motivo" }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fecha)) return { error: "Fecha inválida" }
  if (input.fecha > hoyISO()) return { error: "La fecha de la intervención no puede ser futura" }
  if (!input.participantes.length && !input.otrosParticipantes.trim()) return { error: "Indicá quién intervino" }
  if (!input.situacion.trim()) return { error: "Describí la situación" }

  const fila = {
    escuela_id: escuelaId,
    alumno_id: input.alumnoId,
    ciclo_lectivo_id: input.cicloId,
    fecha: input.fecha,
    motivo: input.motivo,
    situacion: input.situacion.trim(),
    acciones: input.acciones.trim() || null,
    acuerdos: input.acuerdos.trim() || null,
    seguimiento_fecha: input.seguimientoFecha || null,
    participantes: input.participantes,
    otros_participantes: input.otrosParticipantes.trim() || null,
    updated_at: new Date().toISOString(),
  }

  const supabase = await createClient()
  if (input.id) {
    const { data, error } = await supabase.from("intervenciones_alumno").update(fila)
      .eq("id", input.id).eq("escuela_id", escuelaId).select("id")
    if (error) return { error: error.message }
    if (!data?.length) return { error: "No se pudo editar (sin permiso o ya no existe)" }
  } else {
    const { data, error } = await supabase.from("intervenciones_alumno")
      .insert({ ...fila, registrado_por: session.user.id }).select("id").single()
    if (error) {
      if (/intervenciones_alumno/.test(error.message)) return { error: "Falta crear la tabla: correr 20261030_intervenciones_alumno.sql en Supabase" }
      return { error: error.message }
    }
    // También queda en la trayectoria del alumno
    const quienes = input.participantes.map((p) => p.nombre).concat(input.otrosParticipantes.trim() ? [input.otrosParticipantes.trim()] : [])
    await supabase.from("alumnos_eventos").insert({
      escuela_id: escuelaId,
      alumno_id: input.alumnoId,
      fecha: input.fecha,
      tipo: "reunion",
      titulo: `Intervención institucional — ${motivoLabel(input.motivo)}`,
      descripcion: `Participantes: ${quienes.join(", ")}. ${input.situacion.trim()}`.slice(0, 1000),
      responsable_id: session.user.id,
      referencia_tipo: "intervencion",
      referencia_id: data.id,
    })
  }

  revalidatePath(`/alumnos/${input.alumnoId}`)
  return null
}

export async function eliminarIntervencion(id: string, alumnoId: string): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_INTERVIENEN.includes(session.roles[0].rol)) return { error: "Sin permiso" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()
  const { data, error } = await supabase.from("intervenciones_alumno").delete()
    .eq("id", id).eq("escuela_id", escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo eliminar" }
  await supabase.from("alumnos_eventos").delete().eq("referencia_tipo", "intervencion").eq("referencia_id", id)
  revalidatePath(`/alumnos/${alumnoId}`)
  return null
}
