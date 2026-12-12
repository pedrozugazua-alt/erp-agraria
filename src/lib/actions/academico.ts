"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { hoyISO } from "@/lib/utils"

export async function crearAlumno(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: alumno, error } = await supabase
    .from("alumnos")
    .insert({
      escuela_id: escuelaId,
      nombre: formData.get("nombre") as string,
      apellido: formData.get("apellido") as string,
      dni: (formData.get("dni") as string) || null,
      legajo: (formData.get("legajo") as string) || null,
      fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
      estado: "activo",
      tutor_nombre: (formData.get("tutor_nombre") as string) || null,
      tutor_vinculo: (formData.get("tutor_vinculo") as string) || null,
      tutor_telefono: (formData.get("tutor_telefono") as string) || null,
      tutor_email: (formData.get("tutor_email") as string) || null,
    })
    .select("id")
    .single()

  if (error) return { error: error.message }

  // Inscribir al curso si se seleccionó
  const cursoId = formData.get("curso_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  if (cursoId && cicloId && alumno) {
    await supabase.from("inscripciones").insert({
      alumno_id: alumno.id,
      curso_id: cursoId,
      ciclo_lectivo_id: cicloId,
    })
  }

  // Ingreso durante el año: queda en la trayectoria y suma a la matrícula actual (no a la inicial)
  if (alumno && formData.get("tipo_ingreso") === "pase") {
    const origen = (formData.get("escuela_origen") as string)?.trim()
    await supabase.from("alumnos_eventos").insert({
      escuela_id: escuelaId,
      alumno_id: alumno.id,
      fecha: hoyISO(),
      tipo: "movimiento",
      titulo: "Alta — Ingreso por pase",
      descripcion: origen ? `Escuela de origen: ${origen}.` : null,
      responsable_id: session.user.id,
    })
  }

  revalidatePath("/alumnos")
  return null
}

export async function crearCurso(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("cursos").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: formData.get("ciclo_lectivo_id") as string,
    anio_cursada: Number(formData.get("anio_cursada")),
    division: formData.get("division") as string,
    turno: (formData.get("turno") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/alumnos")
  revalidatePath("/configuracion", "layout")
  return null
}

export async function editarCurso(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const cursoId = formData.get("curso_id") as string
  if (!cursoId) return { error: "Falta el curso" }
  const division = (formData.get("division") as string)?.trim()
  if (!division) return { error: "La división es obligatoria" }

  const { data, error } = await supabase
    .from("cursos")
    .update({
      anio_cursada: Number(formData.get("anio_cursada")),
      division,
      turno: (formData.get("turno") as string) || null,
    })
    .eq("id", cursoId)
    .eq("escuela_id", escuelaId)
    .select("id")

  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (sin permisos de edición). Revisá las políticas RLS." }
  revalidatePath("/alumnos")
  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarCurso(cursoId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  // No borrar si tiene alumnos inscriptos o docentes asignados
  const [{ count: insc }, { count: asig }] = await Promise.all([
    supabase.from("inscripciones").select("*", { count: "exact", head: true }).eq("curso_id", cursoId),
    supabase.from("asignacion_docentes").select("*", { count: "exact", head: true }).eq("curso_id", cursoId),
  ])
  if (insc) return { error: `El curso tiene ${insc} alumno(s) inscripto(s). Movélos o desinscribilos antes de borrar.` }
  if (asig) return { error: `El curso tiene ${asig} materia(s) con docente asignado. Quitá las asignaciones antes de borrar.` }

  const { data, error } = await supabase.from("cursos").delete().eq("id", cursoId).eq("escuela_id", escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos). Revisá las políticas RLS." }
  revalidatePath("/alumnos")
  revalidatePath("/configuracion", "layout")
  return null
}

export async function crearCicloLectivo(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const anio = Number(formData.get("anio"))

  // Solo puede haber un ciclo activo
  await supabase
    .from("ciclos_lectivos")
    .update({ activo: false })
    .eq("escuela_id", escuelaId)

  const { error } = await supabase.from("ciclos_lectivos").insert({
    escuela_id: escuelaId,
    anio,
    activo: true,
    fecha_inicio: (formData.get("fecha_inicio") as string) || null,
    fecha_fin: (formData.get("fecha_fin") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/alumnos")
  revalidatePath("/pasantias")
  revalidatePath("/configuracion", "layout")
  return null
}

export async function editarCicloLectivo(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const cicloId = formData.get("ciclo_id") as string
  if (!cicloId) return { error: "Falta el ciclo" }
  const activo = formData.get("activo") === "on"

  // Si se marca como activo, desactivar el resto
  if (activo) {
    await supabase.from("ciclos_lectivos").update({ activo: false }).eq("escuela_id", escuelaId)
  }

  const { data, error } = await supabase
    .from("ciclos_lectivos")
    .update({
      anio: Number(formData.get("anio")),
      activo,
      fecha_inicio: (formData.get("fecha_inicio") as string) || null,
      fecha_fin: (formData.get("fecha_fin") as string) || null,
    })
    .eq("id", cicloId)
    .eq("escuela_id", escuelaId)
    .select("id")

  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (sin permisos de edición). Revisá las políticas RLS." }
  revalidatePath("/alumnos")
  revalidatePath("/pasantias")
  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarCicloLectivo(cicloId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  // No borrar un ciclo que tiene cursos cargados (evita borrados en cascada masivos)
  const { count } = await supabase
    .from("cursos")
    .select("*", { count: "exact", head: true })
    .eq("ciclo_lectivo_id", cicloId)
  if (count) return { error: `El ciclo tiene ${count} curso(s). Borralos primero o dejá el ciclo como inactivo.` }

  const { data, error } = await supabase.from("ciclos_lectivos").delete().eq("id", cicloId).eq("escuela_id", escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos). Revisá las políticas RLS." }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function crearGrupoPasantia(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: grupo, error } = await supabase
    .from("grupos_pasantia")
    .insert({
      escuela_id: escuelaId,
      ciclo_lectivo_id: formData.get("ciclo_lectivo_id") as string,
      nombre: formData.get("nombre") as string,
      entorno_id: (formData.get("entorno_id") as string) || null,
      semana_inicio: formData.get("semana_inicio") ? Number(formData.get("semana_inicio")) : null,
      semana_fin: formData.get("semana_fin") ? Number(formData.get("semana_fin")) : null,
    })
    .select("id")
    .single()

  if (error) return { error: error.message }

  // Asignar alumnos al grupo
  const alumnosStr = formData.get("alumno_ids") as string
  if (alumnosStr && grupo) {
    const ids = JSON.parse(alumnosStr) as string[]
    if (ids.length) {
      await supabase.from("grupo_alumnos").insert(
        ids.map((id) => ({ grupo_pasantia_id: grupo.id, alumno_id: id }))
      )
    }
  }

  revalidatePath("/pasantias")
  return null
}

export async function crearActividad(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("actividades").insert({
    escuela_id: escuelaId,
    titulo: formData.get("titulo") as string,
    descripcion: (formData.get("descripcion") as string) || null,
    fecha: formData.get("fecha") as string,
    fecha_fin: (formData.get("fecha_fin") as string) || null,
    tipo: (formData.get("tipo") as string) || null,
    entorno_id: (formData.get("entorno_id") as string) || null,
    materia_id: (formData.get("materia_id") as string) || null,
    ciclo_lectivo_id: (formData.get("ciclo_lectivo_id") as string) || null,
    creado_por: session.user.id,
  })

  if (error) return { error: error.message }
  revalidatePath("/actividades")
  return null
}

export async function crearIntegracion(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { data: integracion, error } = await supabase
    .from("integraciones_curriculares")
    .insert({
      escuela_id: escuelaId,
      titulo: formData.get("titulo") as string,
      descripcion: (formData.get("descripcion") as string) || null,
      entorno_id: (formData.get("entorno_id") as string) || null,
      ciclo_lectivo_id: (formData.get("ciclo_lectivo_id") as string) || null,
      fecha_inicio: (formData.get("fecha_inicio") as string) || null,
      fecha_fin: (formData.get("fecha_fin") as string) || null,
      creado_por: session.user.id,
    })
    .select("id")
    .single()

  if (error) return { error: error.message }
  if (!integracion) return { error: "Error al crear la integración" }

  // Materias participantes
  const materiasStr = formData.get("materia_ids") as string
  if (materiasStr) {
    const ids = JSON.parse(materiasStr) as string[]
    if (ids.length) {
      await supabase.from("integracion_materias").insert(
        ids.map((id) => ({ integracion_id: integracion.id, materia_id: id }))
      )
    }
  }

  // Nómina de alumnos
  const alumnosStr = formData.get("alumno_ids") as string
  if (alumnosStr) {
    const ids = JSON.parse(alumnosStr) as string[]
    if (ids.length) {
      await supabase.from("integracion_alumnos").insert(
        ids.map((id) => ({ integracion_id: integracion.id, alumno_id: id }))
      )
    }
  }

  revalidatePath("/integraciones")
  return null
}

export async function editarIntegracion(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const supabase = await createClient()

  const integracionId = formData.get("integracion_id") as string

  const { error } = await supabase.from("integraciones_curriculares").update({
    titulo:        formData.get("titulo") as string,
    descripcion:   (formData.get("descripcion") as string) || null,
    entorno_id:    (formData.get("entorno_id") as string) || null,
    fecha_inicio:  (formData.get("fecha_inicio") as string) || null,
    fecha_fin:     (formData.get("fecha_fin") as string) || null,
  }).eq("id", integracionId)

  if (error) return { error: error.message }

  // Reemplazar materias
  await supabase.from("integracion_materias").delete().eq("integracion_id", integracionId)
  const mids = JSON.parse((formData.get("materia_ids") as string) || "[]") as string[]
  if (mids.length) {
    await supabase.from("integracion_materias").insert(mids.map((id) => ({ integracion_id: integracionId, materia_id: id })))
  }

  // Reemplazar alumnos
  await supabase.from("integracion_alumnos").delete().eq("integracion_id", integracionId)
  const aids = JSON.parse((formData.get("alumno_ids") as string) || "[]") as string[]
  if (aids.length) {
    await supabase.from("integracion_alumnos").insert(aids.map((id) => ({ integracion_id: integracionId, alumno_id: id })))
  }

  revalidatePath("/integraciones")
  return null
}

export async function eliminarIntegracion(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const supabase = await createClient()

  const integracionId = formData.get("integracion_id") as string
  const { error } = await supabase.from("integraciones_curriculares").delete().eq("id", integracionId)
  if (error) return { error: error.message }

  revalidatePath("/integraciones")
  return null
}
