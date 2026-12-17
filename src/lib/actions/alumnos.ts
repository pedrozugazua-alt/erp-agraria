"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

export async function actualizarAlumno(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const alumnoId = formData.get("alumno_id") as string

  const { error } = await supabase
    .from("alumnos")
    .update({
      nombre: formData.get("nombre") as string,
      apellido: formData.get("apellido") as string,
      dni: (formData.get("dni") as string) || null,
      legajo: (formData.get("legajo") as string) || null,
      fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
      estado: (formData.get("estado") as string) || "activo",
      tutor_nombre: (formData.get("tutor_nombre") as string) || null,
      tutor_vinculo: (formData.get("tutor_vinculo") as string) || null,
      tutor_telefono: (formData.get("tutor_telefono") as string) || null,
      tutor_email: (formData.get("tutor_email") as string) || null,
      observaciones: (formData.get("observaciones") as string) || null,
      // Fase 1: campos extendidos
      foto_url:            (formData.get("foto_url") as string) || null,
      telefono:            (formData.get("telefono") as string) || null,
      email:               (formData.get("email") as string) || null,
      direccion:           (formData.get("direccion") as string) || null,
      residente:           formData.get("residente") === "true",
      transporte_tipo:     (formData.get("transporte_tipo") as string) || null,
      beca_tipo:           (formData.get("beca_tipo") as string) || null,
      libro:               (formData.get("libro") as string) || null,
      matricula:           (formData.get("matricula") as string) || null,
      condicion_academica: (formData.get("condicion_academica") as string) || null,
    })
    .eq("id", alumnoId)
    .eq("escuela_id", escuelaId)

  if (error) return { error: error.message }
  revalidatePath(`/alumnos/${alumnoId}`)
  revalidatePath("/alumnos")
  return null
}

export async function subirDocumento(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const alumnoId = formData.get("alumno_id") as string
  const tipo = (formData.get("tipo") as string) || "otro"
  const file = formData.get("archivo") as File

  if (!file || file.size === 0) return { error: "Seleccioná un archivo" }
  if (file.size > 5 * 1024 * 1024) return { error: "El archivo no puede superar 5 MB" }

  const ext = file.name.split(".").pop() ?? "bin"
  const storagePath = `${escuelaId}/${alumnoId}/${Date.now()}_${tipo}.${ext}`

  const bytes = await file.arrayBuffer()
  const { error: uploadError } = await supabase.storage
    .from("documentos-alumnos")
    .upload(storagePath, bytes, { contentType: file.type })

  if (uploadError) return { error: uploadError.message }

  const { error } = await supabase.from("documentos_alumno").insert({
    escuela_id: escuelaId,
    alumno_id: alumnoId,
    tipo,
    nombre_archivo: file.name,
    storage_path: storagePath,
  })

  if (error) {
    await supabase.storage.from("documentos-alumnos").remove([storagePath])
    return { error: error.message }
  }

  revalidatePath(`/alumnos/${alumnoId}`)
  return null
}

export async function eliminarDocumento(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const docId = formData.get("id") as string
  const storagePath = formData.get("storage_path") as string
  const alumnoId = formData.get("alumno_id") as string

  await supabase.storage.from("documentos-alumnos").remove([storagePath])
  await supabase.from("documentos_alumno").delete()
    .eq("id", docId)
    .eq("escuela_id", escuelaId)

  revalidatePath(`/alumnos/${alumnoId}`)
}

export async function crearGrupo(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("grupos").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: formData.get("ciclo_lectivo_id") as string,
    curso_id: formData.get("curso_id") as string,
    nombre: formData.get("nombre") as string,
  })

  if (error) return { error: error.message }
  revalidatePath("/alumnos")
  return null
}

export async function toggleAlumnoGrupo(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()

  const alumnoId = formData.get("alumno_id") as string
  const grupoId = formData.get("grupo_id") as string
  const accion = formData.get("accion") as string

  if (accion === "agregar") {
    await supabase.from("alumnos_grupos").insert({ alumno_id: alumnoId, grupo_id: grupoId })
  } else {
    await supabase.from("alumnos_grupos").delete()
      .eq("alumno_id", alumnoId)
      .eq("grupo_id", grupoId)
  }

  revalidatePath("/alumnos")
}

export async function crearRotacion(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { error } = await supabase.from("rotaciones_grupo").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: formData.get("ciclo_lectivo_id") as string,
    grupo_id: formData.get("grupo_id") as string,
    entorno_id: formData.get("entorno_id") as string,
    fecha_inicio: formData.get("fecha_inicio") as string,
    fecha_fin: formData.get("fecha_fin") as string,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/alumnos")
  return null
}

export async function eliminarRotacion(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  await supabase.from("rotaciones_grupo").delete()
    .eq("id", formData.get("id") as string)
    .eq("escuela_id", escuelaId)

  revalidatePath("/alumnos")
}

const ROLES_RESIDENTES = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector", "equipo_orientacion"]

// Marca/desmarca residentes en bloque (desde la nómina).
export async function guardarResidentes(cambios: { id: string; residente: boolean }[]): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  if (!ROLES_RESIDENTES.includes(session.roles[0].rol)) return { error: "No tenés permiso para modificar residentes" }
  const escuelaId = session.roles[0].escuela_id
  if (!cambios.length) return null

  const supabase = await createClient()
  for (const valor of [true, false]) {
    const ids = cambios.filter((c) => c.residente === valor).map((c) => c.id)
    if (!ids.length) continue
    const { data, error } = await supabase
      .from("alumnos")
      .update({ residente: valor })
      .in("id", ids)
      .eq("escuela_id", escuelaId)
      .select("id")
    if (error) return { error: error.message }
    if ((data?.length ?? 0) < ids.length) return { error: "Algunos alumnos no se pudieron actualizar (permisos)" }
  }
  revalidatePath("/alumnos")
  revalidatePath("/asistencia")
  return null
}
