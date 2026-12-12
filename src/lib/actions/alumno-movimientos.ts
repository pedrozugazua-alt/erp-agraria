"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string } | null

const ROLES_BAJA = ["directora", "preceptora", "administrativo", "director_provincial", "inspector"]
const ROLES_ELIMINAR = ["directora", "administrativo", "director_provincial", "inspector"]

// motivo -> estado del alumno
const MOTIVO_ESTADO: Record<string, string> = {
  pase: "pase",
  cambio_escuela: "pase",
  abandono: "abandono",
  egreso: "egresado",
}
const MOTIVO_LABEL: Record<string, string> = {
  pase: "Pase a otra escuela",
  cambio_escuela: "Cambio de escuela",
  abandono: "Abandono",
  egreso: "Egreso",
}

export async function darDeBajaAlumno(args: {
  alumnoId: string
  motivo: string
  escuelaDestino?: string | null
  fecha?: string | null
  observaciones?: string | null
}): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const rol = session.roles[0].rol
  if (!ROLES_BAJA.includes(rol)) return { error: "No tenés permiso para dar de baja alumnos" }
  const escuelaId = session.roles[0].escuela_id

  const estado = MOTIVO_ESTADO[args.motivo]
  if (!estado) return { error: "Motivo inválido" }
  const fecha = args.fecha || new Date().toISOString().slice(0, 10)

  const supabase = await createClient()
  const { error } = await supabase
    .from("alumnos")
    .update({ estado, activo: false })
    .eq("id", args.alumnoId)
    .eq("escuela_id", escuelaId)
  if (error) return { error: error.message }

  // Registrar en la trayectoria
  const partes = [
    args.escuelaDestino ? `Institución destino: ${args.escuelaDestino}.` : null,
    args.observaciones?.trim() || null,
  ].filter(Boolean)
  await supabase.from("alumnos_eventos").insert({
    escuela_id: escuelaId,
    alumno_id: args.alumnoId,
    fecha,
    tipo: "movimiento",
    titulo: `Baja — ${MOTIVO_LABEL[args.motivo] ?? args.motivo}`,
    descripcion: partes.length ? partes.join(" ") : null,
    responsable_id: session.user.id,
  })

  revalidatePath(`/alumnos/${args.alumnoId}`)
  revalidatePath("/alumnos")
  return null
}

export async function reactivarAlumno(args: {
  alumnoId: string
  fecha?: string | null
  escuelaOrigen?: string | null
  observaciones?: string | null
}): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_BAJA.includes(session.roles[0].rol)) return { error: "Sin permiso" }
  const escuelaId = session.roles[0].escuela_id
  const fecha = args.fecha || new Date().toISOString().slice(0, 10)

  const supabase = await createClient()
  const { error } = await supabase
    .from("alumnos")
    .update({ estado: "activo", activo: true })
    .eq("id", args.alumnoId)
    .eq("escuela_id", escuelaId)
  if (error) return { error: error.message }

  const partes = [
    args.escuelaOrigen ? `Escuela de origen: ${args.escuelaOrigen}.` : null,
    args.observaciones?.trim() || null,
  ].filter(Boolean)
  await supabase.from("alumnos_eventos").insert({
    escuela_id: escuelaId,
    alumno_id: args.alumnoId,
    fecha,
    tipo: "movimiento",
    titulo: "Alta / Reactivación",
    descripcion: partes.length ? partes.join(" ") : null,
    responsable_id: session.user.id,
  })

  revalidatePath(`/alumnos/${args.alumnoId}`)
  revalidatePath("/alumnos")
  return null
}

export async function eliminarAlumno(alumnoId: string): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_ELIMINAR.includes(session.roles[0].rol)) return { error: "No tenés permiso para eliminar alumnos" }
  const escuelaId = session.roles[0].escuela_id

  const supabase = await createClient()
  const { error } = await supabase.from("alumnos").delete().eq("id", alumnoId).eq("escuela_id", escuelaId)
  if (error) return { error: error.message }

  revalidatePath("/alumnos")
  return null
}
