import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fetchAll } from "@/lib/supabase/fetch-all"

export interface DocenteOption {
  user_id: string
  rol: string
  nombre: string
  apellido: string
}

export async function getDocentesEscuela(escuelaId: string): Promise<DocenteOption[]> {
  // Con el cliente del usuario, RLS solo deja leer el perfil propio y la lista
  // salía con una sola persona. Se lee con el admin, siempre acotado a la escuela.
  const supabase = createAdminClient()
  const ROLES_DOCENTES = ["directora", "jefe_area", "maestro_seccion", "docente", "preceptora", "equipo_orientacion", "administrativo"]
  const { data } = await supabase
    .from("user_roles")
    .select("user_id, rol, profiles(nombre, apellido)")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .in("rol", ROLES_DOCENTES)

  return ((data ?? []) as unknown as { user_id: string; rol: string; profiles: { nombre: string; apellido: string } | null }[])
    .filter((r) => r.profiles)
    .map((r) => ({ user_id: r.user_id, rol: r.rol, nombre: r.profiles!.nombre, apellido: r.profiles!.apellido }))
    .sort((a, b) => a.apellido.localeCompare(b.apellido))
}

// ── Tipos ─────────────────────────────────────────────────────────────

export interface CicloLectivo {
  id: string
  anio: number
  activo: boolean
  fecha_inicio: string | null
  fecha_fin: string | null
}

export interface Curso {
  id: string
  anio_cursada: number
  division: string
  turno: string | null
  ciclo_lectivo_id: string
  _alumnos_count?: number
}

export interface AlumnoConCurso {
  id: string
  nombre: string
  apellido: string
  dni: string | null
  legajo: string | null
  activo: boolean
  inscripciones: {
    cursos: { anio_cursada: number; division: string; turno: string | null } | null
  }[]
}

export interface GrupoPasantia {
  id: string
  nombre: string
  semana_inicio: number | null
  semana_fin: number | null
  entornos: { id: string; nombre: string; tipo: string } | null
  _alumnos: { id: string; nombre: string; apellido: string }[]
}

export interface Actividad {
  id: string
  titulo: string
  descripcion: string | null
  fecha: string
  fecha_fin: string | null
  tipo: string | null
  entorno_id: string | null
  materia_id: string | null
  creado_por: string | null
  entornos: { nombre: string; tipo: string } | null
  materias: { nombre: string } | null
  creado_por_profile: { nombre: string; apellido: string } | null
}

export interface IntegracionCurricular {
  id: string
  titulo: string
  descripcion: string | null
  fecha_inicio: string | null
  fecha_fin: string | null
  entorno_id: string | null
  ciclo_lectivo_id: string | null
  entornos: { nombre: string; tipo: string } | null
  integracion_materias: { materias: { id: string; nombre: string } | null }[]
  integracion_alumnos: { alumno_id: string }[]
  creado_por_profile: { nombre: string; apellido: string } | null
}

export interface Materia {
  id: string
  nombre: string
  codigo: string | null
  anio: number | null      // año primario (compatibilidad)
  anios: number[]          // todos los años en que se dicta
  campo: string | null
  es_global: boolean       // agrupa sub-materias y muestra su promedio
  materia_padre_id: string | null  // si es componente, la global a la que pertenece
  diseno: string | null    // 'vigente' | 'anterior' | 'comun' | null
}

export interface Grupo {
  id: string
  curso_id: string
  materia_id: string | null
  nombre: string
  alumno_ids: string[]
}

export interface AlumnoRoster {
  id: string
  nombre: string
  apellido: string
}

export interface Horario {
  id: string
  asignacion_id: string
  dia_semana: number       // 1=lunes … 7=domingo
  hora_inicio: string      // "HH:MM:SS"
  hora_fin: string
  aula: string | null
}

export interface AsignacionDocente {
  id: string
  curso_id: string
  materia_id: string
  docente_id: string
  grupo_id: string | null
}

export interface AsignacionDocenteDetalle extends AsignacionDocente {
  docente_nombre: string
  docente_apellido: string
  horarios: Horario[]
}

// ── Queries ───────────────────────────────────────────────────────────

export async function getCicloActivo(escuelaId: string): Promise<CicloLectivo | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ciclos_lectivos")
    .select("id, anio, activo, fecha_inicio, fecha_fin")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .single()
  return data as unknown as CicloLectivo | null
}

export async function getCiclos(escuelaId: string): Promise<CicloLectivo[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("ciclos_lectivos")
    .select("id, anio, activo, fecha_inicio, fecha_fin")
    .eq("escuela_id", escuelaId)
    .order("anio", { ascending: false })
  return (data ?? []) as unknown as CicloLectivo[]
}

export async function getCursos(escuelaId: string, cicloId: string): Promise<Curso[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("cursos")
    .select("id, anio_cursada, division, turno, ciclo_lectivo_id")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("anio_cursada")
    .order("division")
  return (data ?? []) as unknown as Curso[]
}

export async function getAlumnos(
  escuelaId: string,
  opts: { cicloId?: string; cursoId?: string; busqueda?: string } = {}
): Promise<AlumnoConCurso[]> {
  const supabase = await createClient()

  let query = supabase
    .from("alumnos")
    .select(`
      id, nombre, apellido, dni, legajo, activo,
      inscripciones(
        cursos(anio_cursada, division, turno)
      )
    `)
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("apellido")
    .order("nombre")

  if (opts.busqueda) {
    query = query.or(
      `apellido.ilike.%${opts.busqueda}%,nombre.ilike.%${opts.busqueda}%,dni.ilike.%${opts.busqueda}%`
    )
  }

  const { data } = await query
  return (data ?? []) as unknown as AlumnoConCurso[]
}

export async function getAlumnosPorCurso(
  escuelaId: string,
  cicloId: string
): Promise<Record<string, AlumnoConCurso[]>> {
  const supabase = await createClient()

  const { data } = await supabase
    .from("inscripciones")
    .select(`
      curso_id,
      cursos(id, anio_cursada, division, turno),
      alumnos(id, nombre, apellido, dni, legajo, activo)
    `)
    .eq("ciclo_lectivo_id", cicloId)

  if (!data) return {}

  const result: Record<string, AlumnoConCurso[]> = {}
  for (const ins of data as unknown as {
    curso_id: string
    cursos: { anio_cursada: number; division: string } | null
    alumnos: AlumnoConCurso | null
  }[]) {
    if (!ins.alumnos || !ins.cursos) continue
    const key = ins.curso_id
    if (!result[key]) result[key] = []
    result[key].push(ins.alumnos)
  }
  return result
}

export async function getGruposPasantia(
  escuelaId: string,
  cicloId: string
): Promise<GrupoPasantia[]> {
  const supabase = await createClient()

  const { data } = await supabase
    .from("grupos_pasantia")
    .select(`
      id, nombre, semana_inicio, semana_fin,
      entornos(id, nombre, tipo),
      grupo_alumnos(
        alumnos(id, nombre, apellido)
      )
    `)
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("nombre")

  if (!data) return []

  return (data as unknown as {
    id: string
    nombre: string
    semana_inicio: number | null
    semana_fin: number | null
    entornos: { id: string; nombre: string; tipo: string } | null
    grupo_alumnos: { alumnos: { id: string; nombre: string; apellido: string } | null }[]
  }[]).map((g) => ({
    id: g.id,
    nombre: g.nombre,
    semana_inicio: g.semana_inicio,
    semana_fin: g.semana_fin,
    entornos: g.entornos,
    _alumnos: g.grupo_alumnos.map((ga) => ga.alumnos).filter(Boolean) as { id: string; nombre: string; apellido: string }[],
  }))
}

export async function getActividades(
  escuelaId: string,
  opts: {
    entornoId?: string
    materiaId?: string
    tipo?: string
    creadoPor?: string
    cicloId?: string
    limit?: number
    fechaInicio?: string
    fechaFin?: string
  } = {}
): Promise<Actividad[]> {
  const supabase = await createClient()

  let query = supabase
    .from("actividades")
    .select(`
      id, titulo, descripcion, fecha, fecha_fin, tipo, entorno_id, materia_id, creado_por,
      entornos(nombre, tipo),
      materias(nombre),
      creado_por_profile:profiles!creado_por(nombre, apellido)
    `)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: true })
    .limit(opts.limit ?? 200)

  if (opts.entornoId) query = query.eq("entorno_id", opts.entornoId)
  if (opts.materiaId) query = query.eq("materia_id", opts.materiaId)
  if (opts.tipo) query = query.eq("tipo", opts.tipo)
  if (opts.creadoPor) query = query.eq("creado_por", opts.creadoPor)
  if (opts.cicloId) query = query.eq("ciclo_lectivo_id", opts.cicloId)
  if (opts.fechaInicio) query = query.gte("fecha", opts.fechaInicio)
  if (opts.fechaFin) query = query.lte("fecha", opts.fechaFin)

  const { data } = await query
  return (data ?? []) as unknown as Actividad[]
}

export async function getIntegraciones(
  escuelaId: string,
  cicloId?: string
): Promise<IntegracionCurricular[]> {
  const supabase = await createClient()

  let query = supabase
    .from("integraciones_curriculares")
    .select(`
      id, titulo, descripcion, fecha_inicio, fecha_fin, entorno_id, ciclo_lectivo_id,
      entornos(nombre, tipo),
      integracion_materias(materias(id, nombre)),
      integracion_alumnos(alumno_id),
      creado_por_profile:profiles!creado_por(nombre, apellido)
    `)
    .eq("escuela_id", escuelaId)
    .order("created_at", { ascending: false })

  if (cicloId) query = query.eq("ciclo_lectivo_id", cicloId)

  const { data } = await query
  return (data ?? []) as unknown as IntegracionCurricular[]
}

export async function getMaterias(escuelaId: string): Promise<Materia[]> {
  const supabase = await createClient()
  // select("*") para ser resiliente a que la migración de es_global/materia_padre_id
  // no esté corrida todavía (columnas ausentes → default).
  const { data } = await supabase
    .from("materias")
    .select("*")
    .eq("escuela_id", escuelaId)
    .order("anio")
    .order("nombre")
  return ((data ?? []) as unknown as (Omit<Materia, "anios" | "es_global" | "materia_padre_id" | "diseno"> & {
    anios: number[] | null; es_global?: boolean; materia_padre_id?: string | null; diseno?: string | null
  })[]).map((m) => ({
    ...m,
    anios: m.anios?.length ? m.anios : m.anio != null ? [m.anio] : [],
    es_global: m.es_global ?? false,
    materia_padre_id: m.materia_padre_id ?? null,
    diseno: m.diseno ?? null,
  }))
}

export async function getGrupos(escuelaId: string, cicloId: string): Promise<Grupo[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("grupos")
    .select("id, curso_id, materia_id, nombre, grupo_integrantes(alumno_id)")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("nombre")

  return ((data ?? []) as unknown as {
    id: string
    curso_id: string
    materia_id: string | null
    nombre: string
    grupo_integrantes: { alumno_id: string }[] | null
  }[]).map((g) => ({
    id: g.id,
    curso_id: g.curso_id,
    materia_id: g.materia_id,
    nombre: g.nombre,
    alumno_ids: (g.grupo_integrantes ?? []).map((x) => x.alumno_id),
  }))
}

// Roster de alumnos por curso (id → lista), para repartir en grupos
export async function getRosterPorCurso(
  escuelaId: string,
  cicloId: string
): Promise<Record<string, AlumnoRoster[]>> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("inscripciones")
    .select("curso_id, alumnos(id, nombre, apellido, activo)")
    .eq("ciclo_lectivo_id", cicloId)

  const result: Record<string, AlumnoRoster[]> = {}
  for (const ins of (data ?? []) as unknown as {
    curso_id: string
    alumnos: { id: string; nombre: string; apellido: string; activo: boolean } | null
  }[]) {
    if (!ins.alumnos || ins.alumnos.activo === false) continue
    if (!result[ins.curso_id]) result[ins.curso_id] = []
    result[ins.curso_id].push({ id: ins.alumnos.id, nombre: ins.alumnos.nombre, apellido: ins.alumnos.apellido })
  }
  for (const k of Object.keys(result)) {
    result[k].sort((a, b) => a.apellido.localeCompare(b.apellido))
  }
  return result
}

export async function getAsignaciones(
  escuelaId: string,
  cicloId: string
): Promise<AsignacionDocenteDetalle[]> {
  const supabase = await createClient()

  const { data: cursoData } = await supabase
    .from("cursos")
    .select("id")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)

  const cursoIds = ((cursoData ?? []) as { id: string }[]).map((c) => c.id)
  if (!cursoIds.length) return []

  const { data } = await supabase
    .from("asignacion_docentes")
    .select(`
      id, curso_id, materia_id, docente_id, grupo_id,
      profiles!docente_id(nombre, apellido),
      horarios(id, asignacion_id, dia_semana, hora_inicio, hora_fin, aula)
    `)
    .in("curso_id", cursoIds)

  return ((data ?? []) as unknown as {
    id: string
    curso_id: string
    materia_id: string
    docente_id: string
    grupo_id: string | null
    profiles: { nombre: string; apellido: string } | null
    horarios: Horario[] | null
  }[]).map((a) => ({
    id: a.id,
    curso_id: a.curso_id,
    materia_id: a.materia_id,
    docente_id: a.docente_id,
    grupo_id: a.grupo_id,
    docente_nombre: a.profiles?.nombre ?? "",
    docente_apellido: a.profiles?.apellido ?? "",
    horarios: (a.horarios ?? []).sort((x, y) =>
      x.dia_semana - y.dia_semana || x.hora_inicio.localeCompare(y.hora_inicio)
    ),
  }))
}

// Scope de un docente: qué cursos y qué materias (por curso) tiene asignados.
// Se usa para que en carga de notas vea solo lo suyo.
export interface ScopeDocente {
  cursoIds: Set<string>
  materiasPorCurso: Map<string, Set<string>> // curso_id -> materia_ids
}

export async function getScopeDocente(
  escuelaId: string,
  cicloId: string,
  docenteId: string
): Promise<ScopeDocente> {
  const supabase = await createClient()

  const { data: cursoData } = await supabase
    .from("cursos")
    .select("id")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)

  const cursoIds = ((cursoData ?? []) as { id: string }[]).map((c) => c.id)
  const scope: ScopeDocente = { cursoIds: new Set(), materiasPorCurso: new Map() }
  if (!cursoIds.length) return scope

  const { data } = await supabase
    .from("asignacion_docentes")
    .select("curso_id, materia_id")
    .eq("docente_id", docenteId)
    .in("curso_id", cursoIds)

  for (const a of (data ?? []) as { curso_id: string; materia_id: string }[]) {
    scope.cursoIds.add(a.curso_id)
    if (!scope.materiasPorCurso.has(a.curso_id)) scope.materiasPorCurso.set(a.curso_id, new Set())
    scope.materiasPorCurso.get(a.curso_id)!.add(a.materia_id)
  }
  return scope
}

/**
 * Materias efectivamente asignadas a un curso (por cualquier docente) en el ciclo.
 * Se usa para que la carga de notas muestre solo las materias del curso, no todo
 * el catálogo. Devuelve null si el curso no tiene ninguna asignación (para poder
 * caer al filtro por año y no dejar la pantalla vacía).
 */
export async function getMateriasAsignadasCurso(cursoId: string): Promise<Set<string> | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("asignacion_docentes")
    .select("materia_id")
    .eq("curso_id", cursoId)
  const set = new Set<string>()
  for (const a of (data ?? []) as { materia_id: string }[]) if (a.materia_id) set.add(a.materia_id)
  return set.size ? set : null
}

/**
 * Materias que se muestran en las grillas de carga de un curso:
 * las del año del curso + las asignadas a un docente + las que ya tienen
 * registros (notas o avances) en el curso. Antes, con UNA sola asignación el
 * curso mostraba solo esa materia y escondía el resto aunque tuviera notas.
 * Se excluyen las globales (se calculan, no se cargan) y las del año que
 * duplican por nombre a una que ya tiene registros (ej. "Historia"/"Historía").
 */
export async function getMateriasDelCurso(
  materiasTodas: Materia[],
  curso: { id: string; anio_cursada: number }
): Promise<Materia[]> {
  const supabase = await createClient()
  const [asignadas, cal, avance] = await Promise.all([
    getMateriasAsignadasCurso(curso.id).catch(() => null),
    fetchAll<{ materia_id: string }>((d, h) => supabase.from("calificaciones").select("materia_id").eq("curso_id", curso.id).range(d, h)).catch(() => []),
    fetchAll<{ materia_id: string }>((d, h) => supabase.from("notas_avance").select("materia_id").eq("curso_id", curso.id).range(d, h)).catch(() => []),
  ])
  const conRegistro = new Set<string>()
  for (const r of [...cal, ...avance]) conRegistro.add(r.materia_id)

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "")
  const nombresConRegistro = new Set(materiasTodas.filter((m) => conRegistro.has(m.id)).map((m) => norm(m.nombre)))

  const lista = materiasTodas.filter((m) => {
    if (m.es_global) return false
    if (conRegistro.has(m.id) || asignadas?.has(m.id)) return true
    return m.anios.includes(curso.anio_cursada) && !nombresConRegistro.has(norm(m.nombre))
  })
  return ordenarMaterias(lista, await getOrdenMaterias(curso.anio_cursada))
}

/** Orden de las materias que eligió la escuela para un año (vacío = alfabético). */
export async function getOrdenMaterias(anioCursada: number): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("orden_materias").select("materia_ids").eq("anio_cursada", anioCursada).limit(1)
  if (error) return [] // tabla todavía no creada (20261212_orden_materias.sql)
  return ((data?.[0] as { materia_ids: string[] } | undefined)?.materia_ids) ?? []
}

/** Las del orden elegido primero, en ese orden; las demás después, alfabéticas. */
export function ordenarMaterias<T extends { id: string; nombre: string }>(materias: T[], orden: string[]): T[] {
  const pos = new Map(orden.map((id, i) => [id, i]))
  return [...materias].sort((a, b) => (pos.get(a.id) ?? 1e6) - (pos.get(b.id) ?? 1e6) || a.nombre.localeCompare(b.nombre))
}

export async function getAlumnosPorIds(ids: string[]): Promise<AlumnoConCurso[]> {
  if (!ids.length) return []
  const supabase = await createClient()
  const { data } = await supabase
    .from("alumnos")
    .select("id, nombre, apellido, dni, legajo, activo, inscripciones(cursos(anio_cursada, division, turno))")
    .in("id", ids)
    .order("apellido")
  return (data ?? []) as unknown as AlumnoConCurso[]
}
