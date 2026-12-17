"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { createAdminClient } from "@/lib/supabase/admin"

type Result = { error?: string } | null

const ROLES_BAJA = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"]
const ROLES_ELIMINAR = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]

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

// Todo lo que cuelga de un alumno (se borra con él)
const TABLAS_DEL_ALUMNO = [
  "calificaciones", "notas_avance", "intensificaciones", "alumnos_materias_estado", "asistencia", "inasistencias_mensuales",
  "alumnos_eventos", "intervenciones_alumno", "documentos_alumno", "alumnos_grupos", "grupo_alumnos", "grupo_integrantes",
  "integracion_alumnos", "inscripciones",
]

/**
 * Elimina DEFINITIVAMENTE un alumno y todos sus datos (para cargas de prueba o
 * duplicados). Para un alumno real que se fue, se usa "Dar de baja / Pase".
 */
export async function eliminarAlumno(alumnoId: string): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_ELIMINAR.includes(session.roles[0].rol)) return { error: "No tenés permiso para eliminar alumnos" }
  const escuelaId = session.roles[0].escuela_id

  // Con el cliente de servicio: RLS no deja borrar en varias de estas tablas
  const admin = createAdminClient()
  const { data: al } = await admin.from("alumnos").select("id").eq("id", alumnoId).eq("escuela_id", escuelaId).maybeSingle()
  if (!al) return { error: "No se encontró el alumno" }
  for (const t of TABLAS_DEL_ALUMNO) {
    const { error } = await admin.from(t).delete().eq("alumno_id", alumnoId)
    if (error && !/does not exist|schema cache/i.test(error.message)) return { error: `No se pudo borrar ${t}: ${error.message}` }
  }
  // Los movimientos de producción no se borran: solo se les saca el alumno
  await admin.from("movimientos").update({ alumno_id: null }).eq("alumno_id", alumnoId)
  const { data, error } = await admin.from("alumnos").delete().eq("id", alumnoId).eq("escuela_id", escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo eliminar" }

  revalidatePath("/alumnos")
  return null
}

// Tablas con curso_id que siguen al alumno si cambia de división en el año
const TABLAS_CON_CURSO = ["calificaciones", "notas_avance", "intensificaciones", "inasistencias_mensuales", "asistencia"]

/**
 * Cambia al alumno de curso/división dentro del ciclo. Si es del mismo año
 * (cambio de división) se llevan sus notas, valoraciones, intensificaciones y
 * asistencia; si es otro año (corrección), solo la asistencia.
 */
export async function cambiarCursoAlumno(args: { alumnoId: string; cursoDestinoId: string; fecha?: string | null; observaciones?: string | null }): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_BAJA.includes(session.roles[0].rol)) return { error: "No tenés permiso para mover alumnos de curso" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  const { data: destino } = await admin.from("cursos").select("id, ciclo_lectivo_id, anio_cursada, division").eq("id", args.cursoDestinoId).eq("escuela_id", escuelaId).maybeSingle()
  if (!destino) return { error: "No se encontró el curso destino" }
  const { data: insc } = await admin.from("inscripciones").select("id, curso_id, cursos(anio_cursada, division)")
    .eq("alumno_id", args.alumnoId).eq("ciclo_lectivo_id", destino.ciclo_lectivo_id).maybeSingle()
  const actual = insc as unknown as { id: string; curso_id: string; cursos: { anio_cursada: number; division: string } | null } | null
  if (actual?.curso_id === destino.id) return { error: "Ya está en ese curso" }

  if (actual) {
    const { error } = await admin.from("inscripciones").update({ curso_id: destino.id }).eq("id", actual.id)
    if (error) return { error: error.message }
    const mismoAnio = actual.cursos?.anio_cursada === destino.anio_cursada
    for (const t of mismoAnio ? TABLAS_CON_CURSO : ["inasistencias_mensuales", "asistencia"]) {
      await admin.from(t).update({ curso_id: destino.id }).eq("alumno_id", args.alumnoId).eq("curso_id", actual.curso_id)
    }
  } else {
    const { error } = await admin.from("inscripciones").insert({ alumno_id: args.alumnoId, curso_id: destino.id, ciclo_lectivo_id: destino.ciclo_lectivo_id, estado: "activo" })
    if (error) return { error: error.message }
  }

  const desde = actual?.cursos ? `${actual.cursos.anio_cursada}° ${actual.cursos.division}` : "sin curso"
  await admin.from("alumnos_eventos").insert({
    escuela_id: escuelaId, alumno_id: args.alumnoId, fecha: args.fecha || new Date().toISOString().slice(0, 10), tipo: "movimiento",
    titulo: `Cambio de curso: ${desde} → ${destino.anio_cursada}° ${destino.division}`,
    descripcion: args.observaciones?.trim() || null, responsable_id: session.user.id,
  })
  revalidatePath(`/alumnos/${args.alumnoId}`)
  revalidatePath("/alumnos")
  revalidatePath("/calificaciones")
  return null
}

export type DecisionPromocion = "pasa" | "repite" | "egresa" | "no_sigue"

/**
 * Pasar de año: inscribe a los alumnos de un curso en el ciclo siguiente.
 * "pasa" → año siguiente, misma división; "repite" → mismo año; "egresa" (7°) y
 * "no_sigue" → no se inscriben. Crea el ciclo y los cursos que falten (el ciclo
 * nuevo queda INACTIVO: se activa en Configuración → Ciclos cuando empieza).
 * En el ciclo actual la inscripción queda marcada (promovido / repite / egresado).
 */
export async function pasarDeAnio(args: { cursoOrigenId: string; decisiones: { alumnoId: string; decision: DecisionPromocion }[] }): Promise<Result & { inscriptos?: number }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_BAJA.includes(session.roles[0].rol)) return { error: "No tenés permiso" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  const { data: origen } = await admin.from("cursos").select("id, ciclo_lectivo_id, anio_cursada, division, turno, ciclos_lectivos(anio)").eq("id", args.cursoOrigenId).eq("escuela_id", escuelaId).maybeSingle()
  const o = origen as unknown as { id: string; ciclo_lectivo_id: string; anio_cursada: number; division: string; turno: string | null; ciclos_lectivos: { anio: number } | null } | null
  if (!o?.ciclos_lectivos) return { error: "No se encontró el curso" }
  const anioSig = o.ciclos_lectivos.anio + 1

  // Ciclo siguiente (se crea inactivo si no existe)
  let { data: ciclo } = await admin.from("ciclos_lectivos").select("id").eq("escuela_id", escuelaId).eq("anio", anioSig).maybeSingle()
  if (!ciclo) {
    const r = await admin.from("ciclos_lectivos").insert({ escuela_id: escuelaId, anio: anioSig, activo: false }).select("id").single()
    if (r.error) return { error: `No se pudo crear el ciclo ${anioSig}: ${r.error.message}` }
    ciclo = r.data
  }
  const cursoEn = async (anio: number) => {
    const { data } = await admin.from("cursos").select("id").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", ciclo!.id).eq("anio_cursada", anio).eq("division", o.division).maybeSingle()
    if (data) return data.id as string
    const r = await admin.from("cursos").insert({ escuela_id: escuelaId, ciclo_lectivo_id: ciclo!.id, anio_cursada: anio, division: o.division, turno: o.turno }).select("id").single()
    if (r.error) throw new Error(r.error.message)
    return r.data.id as string
  }

  let inscriptos = 0
  try {
    for (const d of args.decisiones) {
      const anioDestino = d.decision === "pasa" ? o.anio_cursada + 1 : d.decision === "repite" ? o.anio_cursada : null
      // Marca en la inscripción del ciclo actual
      const marca = d.decision === "pasa" ? "promovido" : d.decision === "repite" ? "repite" : d.decision === "egresa" ? "egresado" : "no_sigue"
      await admin.from("inscripciones").update({ estado: marca }).eq("alumno_id", d.alumnoId).eq("ciclo_lectivo_id", o.ciclo_lectivo_id)
      // Inscripción del ciclo siguiente (si ya tenía una, se reemplaza)
      await admin.from("inscripciones").delete().eq("alumno_id", d.alumnoId).eq("ciclo_lectivo_id", ciclo.id)
      if (anioDestino == null || anioDestino > 7) continue
      const cursoId = await cursoEn(anioDestino)
      const { error } = await admin.from("inscripciones").insert({
        alumno_id: d.alumnoId, curso_id: cursoId, ciclo_lectivo_id: ciclo.id, estado: "activo",
        condicion: d.decision === "repite" ? "recursante" : "regular",
      })
      if (error) return { error: error.message }
      inscriptos++
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Error creando los cursos" }
  }
  revalidatePath("/alumnos")
  revalidatePath("/configuracion/ciclos")
  return { inscriptos }
}

/** Para la pantalla de pasar de año: cómo quedó cada alumno del curso en el ciclo siguiente. */
export async function estadoPromocionCurso(cursoOrigenId: string): Promise<Record<string, string>> {
  const session = await getSession()
  if (!session?.roles.length) return {}
  const admin = createAdminClient()
  const { data } = await admin.from("inscripciones").select("alumno_id, estado").eq("curso_id", cursoOrigenId)
  return Object.fromEntries(((data ?? []) as { alumno_id: string; estado: string | null }[]).map((r) => [r.alumno_id, r.estado ?? ""]))
}
