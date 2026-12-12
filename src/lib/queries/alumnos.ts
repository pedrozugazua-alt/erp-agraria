import { createClient } from "@/lib/supabase/server"

export interface AlumnoDetalle {
  id: string
  nombre: string
  apellido: string
  dni: string | null
  legajo: string | null
  fecha_nacimiento: string | null
  estado: string
  tutor_nombre: string | null
  tutor_vinculo: string | null
  tutor_telefono: string | null
  tutor_email: string | null
  observaciones: string | null
  // Campos extendidos (Fase 1 ficha alumno)
  foto_url: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  residente: boolean | null
  transporte_tipo: string | null
  beca_tipo: string | null
  libro: string | null
  matricula: string | null
  condicion_academica: string | null
  inscripciones: {
    curso_id: string
    ciclo_lectivo_id: string
    cursos: { anio_cursada: number; division: string; turno: string | null } | null
  }[]
}

export interface DocumentoAlumno {
  id: string
  tipo: string
  nombre_archivo: string
  storage_path: string
  created_at: string
  signed_url?: string
}

export interface GrupoConAlumnos {
  id: string
  nombre: string
  curso_id: string
  ciclo_lectivo_id: string
  alumnos: { id: string; nombre: string; apellido: string }[]
}

export interface RotacionGrupo {
  id: string
  grupo_id: string
  grupo_nombre: string
  entorno_id: string
  entorno_nombre: string
  entorno_tipo: string
  fecha_inicio: string
  fecha_fin: string
  observaciones: string | null
}

export async function getAlumnoById(alumnoId: string): Promise<AlumnoDetalle | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("alumnos")
    .select(`
      id, nombre, apellido, dni, legajo, fecha_nacimiento, estado,
      tutor_nombre, tutor_vinculo, tutor_telefono, tutor_email, observaciones,
      foto_url, telefono, email, direccion, residente, transporte_tipo,
      beca_tipo, libro, matricula, condicion_academica,
      inscripciones(curso_id, ciclo_lectivo_id, cursos(anio_cursada, division, turno))
    `)
    .eq("id", alumnoId)
    .single()
  return data as unknown as AlumnoDetalle | null
}

export async function getDocumentosAlumno(alumnoId: string): Promise<DocumentoAlumno[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("documentos_alumno")
    .select("id, tipo, nombre_archivo, storage_path, created_at")
    .eq("alumno_id", alumnoId)
    .order("created_at", { ascending: false })

  if (!data?.length) return []

  const docs = data as unknown as DocumentoAlumno[]

  const withUrls = await Promise.all(
    docs.map(async (doc) => {
      const { data: urlData } = await supabase.storage
        .from("documentos-alumnos")
        .createSignedUrl(doc.storage_path, 3600)
      return { ...doc, signed_url: urlData?.signedUrl }
    })
  )

  return withUrls
}

export async function getGruposByCiclo(
  escuelaId: string,
  cicloId: string
): Promise<GrupoConAlumnos[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("grupos")
    .select(`
      id, nombre, curso_id, ciclo_lectivo_id,
      alumnos_grupos(alumnos(id, nombre, apellido))
    `)
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("nombre")

  if (!data) return []

  return (data as unknown as {
    id: string; nombre: string; curso_id: string; ciclo_lectivo_id: string
    alumnos_grupos: { alumnos: { id: string; nombre: string; apellido: string } | null }[]
  }[]).map((g) => ({
    id: g.id,
    nombre: g.nombre,
    curso_id: g.curso_id,
    ciclo_lectivo_id: g.ciclo_lectivo_id,
    alumnos: g.alumnos_grupos.map((ag) => ag.alumnos).filter(Boolean) as { id: string; nombre: string; apellido: string }[],
  }))
}

export async function getRotacionesByCiclo(
  escuelaId: string,
  cicloId: string
): Promise<RotacionGrupo[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("rotaciones_grupo")
    .select(`
      id, grupo_id, entorno_id, fecha_inicio, fecha_fin, observaciones,
      grupos(nombre),
      entornos(nombre, tipo)
    `)
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha_inicio")

  if (!data) return []

  return (data as unknown as {
    id: string; grupo_id: string; entorno_id: string
    fecha_inicio: string; fecha_fin: string; observaciones: string | null
    grupos: { nombre: string } | null
    entornos: { nombre: string; tipo: string } | null
  }[]).map((r) => ({
    id: r.id,
    grupo_id: r.grupo_id,
    grupo_nombre: r.grupos?.nombre ?? "",
    entorno_id: r.entorno_id,
    entorno_nombre: r.entornos?.nombre ?? "",
    entorno_tipo: r.entornos?.tipo ?? "",
    fecha_inicio: r.fecha_inicio,
    fecha_fin: r.fecha_fin,
    observaciones: r.observaciones,
  }))
}
