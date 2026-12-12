import { createClient } from "@/lib/supabase/server"
import type { Valoracion } from "@/lib/notas-avance-config"

export interface BoletinMateria {
  materia_id: string
  nombre: string
  codigo: string | null
  campo: string | null
  anio: number | null
  /** instancia (1er_avance / 2do_avance) -> valoración */
  avances: Record<string, Valoracion>
  /** observaciones de la última instancia con texto */
  observaciones: string | null
  /** estado en alumnos_materias_estado del ciclo (recursada/previa/etc) */
  estado: string | null
}

export interface BoletinIntensificacion {
  materia_nombre: string
  instancia: string
  resultado: string
  nota: number | null
}

export interface BoletinData {
  alumno: { id: string; nombre: string; apellido: string; dni: string | null; legajo: string | null }
  curso_label: string
  ciclo_anio: number | null
  materias: BoletinMateria[]
  intensificaciones: BoletinIntensificacion[]
}

/**
 * Junta todo lo necesario para imprimir el boletín de notas de avance de un
 * alumno: materias cursadas con su valoración por instancia, estados (previa/
 * recursada) e intensificaciones del ciclo. Devuelve null si no se encuentra
 * al alumno. Resiliente a tablas inexistentes (devuelve secciones vacías).
 */
export async function getBoletinAlumno(
  escuelaId: string,
  alumnoId: string,
  cicloId?: string,
): Promise<BoletinData | null> {
  const supabase = await createClient()

  const { data: alu } = await supabase
    .from("alumnos")
    .select("id, nombre, apellido, dni, legajo")
    .eq("id", alumnoId)
    .maybeSingle()
  if (!alu) return null
  const alumno = alu as BoletinData["alumno"]

  // Inscripción del ciclo (o la más reciente) para ubicar curso + ciclo
  const { data: insData } = await supabase
    .from("inscripciones")
    .select("ciclo_lectivo_id, curso_id, ciclos_lectivos(anio), cursos(anio_cursada, division, turno)")
    .eq("alumno_id", alumnoId)
    .order("created_at", { ascending: false })

  const inscripciones = (insData ?? []) as unknown as {
    ciclo_lectivo_id: string; curso_id: string
    ciclos_lectivos: { anio: number } | null
    cursos: { anio_cursada: number; division: string; turno: string | null } | null
  }[]

  const insc = (cicloId && inscripciones.find((i) => i.ciclo_lectivo_id === cicloId)) || inscripciones[0] || null
  const cursoId = insc?.curso_id ?? null
  const cicloActual = insc?.ciclo_lectivo_id ?? cicloId ?? null
  const curso_label = insc?.cursos
    ? `${insc.cursos.anio_cursada}° ${insc.cursos.division}${insc.cursos.turno ? ` · ${insc.cursos.turno}` : ""}`
    : "—"
  const ciclo_anio = insc?.ciclos_lectivos?.anio ?? null

  // Notas de avance del alumno en su curso (todas las instancias)
  const materiasMap = new Map<string, BoletinMateria>()
  if (cursoId) {
    const { data: av } = await supabase
      .from("notas_avance")
      .select("materia_id, instancia, valoracion, observaciones, materias(nombre, codigo, campo, anio)")
      .eq("curso_id", cursoId)
      .eq("alumno_id", alumnoId)

    for (const a of (av ?? []) as unknown as {
      materia_id: string; instancia: string; valoracion: Valoracion | null; observaciones: string | null
      materias: { nombre: string; codigo: string | null; campo: string | null; anio: number | null } | null
    }[]) {
      let m = materiasMap.get(a.materia_id)
      if (!m) {
        m = {
          materia_id: a.materia_id,
          nombre: a.materias?.nombre ?? "—",
          codigo: a.materias?.codigo ?? null,
          campo: a.materias?.campo ?? null,
          anio: a.materias?.anio ?? null,
          avances: {},
          observaciones: null,
          estado: null,
        }
        materiasMap.set(a.materia_id, m)
      }
      if (a.valoracion) m.avances[a.instancia] = a.valoracion
      if (a.observaciones) m.observaciones = a.observaciones
    }
  }

  // Estados de materia del ciclo (recursada/previa/etc)
  if (cicloActual) {
    const { data: est } = await supabase
      .from("alumnos_materias_estado")
      .select("materia_id, estado")
      .eq("alumno_id", alumnoId)
      .eq("ciclo_lectivo_id", cicloActual)
    for (const e of (est ?? []) as { materia_id: string; estado: string }[]) {
      const m = materiasMap.get(e.materia_id)
      if (m) m.estado = e.estado
    }
  }

  // Intensificaciones del ciclo
  const intensificaciones: BoletinIntensificacion[] = []
  if (cicloActual) {
    const { data: ints } = await supabase
      .from("intensificaciones")
      .select("instancia, resultado, nota, materias(nombre)")
      .eq("alumno_id", alumnoId)
      .eq("ciclo_lectivo_id", cicloActual)
    for (const i of (ints ?? []) as unknown as {
      instancia: string; resultado: string; nota: number | null; materias: { nombre: string } | null
    }[]) {
      intensificaciones.push({
        materia_nombre: i.materias?.nombre ?? "—",
        instancia: i.instancia,
        resultado: i.resultado,
        nota: i.nota,
      })
    }
  }

  const materias = [...materiasMap.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))

  return { alumno, curso_label, ciclo_anio, materias, intensificaciones }
}

/**
 * Boletines de todos los alumnos de un curso, en pocas queries (batch),
 * para impresión masiva. Ordenados por apellido.
 */
export async function getBoletinesCurso(
  cursoId: string,
  cicloId: string,
): Promise<{ curso_label: string; ciclo_anio: number | null; boletines: BoletinData[] }> {
  const supabase = await createClient()

  // Curso + ciclo (para etiqueta común)
  const { data: curso } = await supabase
    .from("cursos")
    .select("anio_cursada, division, turno, ciclos_lectivos(anio)")
    .eq("id", cursoId)
    .maybeSingle()
  const c = curso as unknown as {
    anio_cursada: number; division: string; turno: string | null; ciclos_lectivos: { anio: number } | null
  } | null
  const curso_label = c ? `${c.anio_cursada}° ${c.division}${c.turno ? ` · ${c.turno}` : ""}` : "—"
  const ciclo_anio = c?.ciclos_lectivos?.anio ?? null

  // Alumnos del curso
  const { data: insData } = await supabase
    .from("inscripciones")
    .select("alumnos!inner(id, nombre, apellido, dni, legajo)")
    .eq("curso_id", cursoId)
    .eq("ciclo_lectivo_id", cicloId)
  const alumnos = ((insData ?? []) as unknown as {
    alumnos: { id: string; nombre: string; apellido: string; dni: string | null; legajo: string | null }
  }[])
    .map((i) => i.alumnos)
    .filter(Boolean)
    .sort((a, b) => a.apellido.localeCompare(b.apellido))

  if (!alumnos.length) return { curso_label, ciclo_anio, boletines: [] }
  const alumnoIds = alumnos.map((a) => a.id)

  // Datos académicos del curso en batch
  const [{ data: av }, { data: est }, { data: ints }] = await Promise.all([
    supabase
      .from("notas_avance")
      .select("alumno_id, materia_id, instancia, valoracion, observaciones, materias(nombre, codigo, campo, anio)")
      .eq("curso_id", cursoId),
    supabase
      .from("alumnos_materias_estado")
      .select("alumno_id, materia_id, estado")
      .eq("ciclo_lectivo_id", cicloId)
      .in("alumno_id", alumnoIds),
    supabase
      .from("intensificaciones")
      .select("alumno_id, instancia, resultado, nota, materias(nombre)")
      .eq("ciclo_lectivo_id", cicloId)
      .in("alumno_id", alumnoIds),
  ])

  // Materias por alumno
  const matsPorAlumno = new Map<string, Map<string, BoletinMateria>>()
  for (const a of (av ?? []) as unknown as {
    alumno_id: string; materia_id: string; instancia: string; valoracion: Valoracion | null; observaciones: string | null
    materias: { nombre: string; codigo: string | null; campo: string | null; anio: number | null } | null
  }[]) {
    let porMat = matsPorAlumno.get(a.alumno_id)
    if (!porMat) { porMat = new Map(); matsPorAlumno.set(a.alumno_id, porMat) }
    let m = porMat.get(a.materia_id)
    if (!m) {
      m = {
        materia_id: a.materia_id,
        nombre: a.materias?.nombre ?? "—",
        codigo: a.materias?.codigo ?? null,
        campo: a.materias?.campo ?? null,
        anio: a.materias?.anio ?? null,
        avances: {}, observaciones: null, estado: null,
      }
      porMat.set(a.materia_id, m)
    }
    if (a.valoracion) m.avances[a.instancia] = a.valoracion
    if (a.observaciones) m.observaciones = a.observaciones
  }

  for (const e of (est ?? []) as { alumno_id: string; materia_id: string; estado: string }[]) {
    const m = matsPorAlumno.get(e.alumno_id)?.get(e.materia_id)
    if (m) m.estado = e.estado
  }

  const intsPorAlumno = new Map<string, BoletinIntensificacion[]>()
  for (const i of (ints ?? []) as unknown as {
    alumno_id: string; instancia: string; resultado: string; nota: number | null; materias: { nombre: string } | null
  }[]) {
    const arr = intsPorAlumno.get(i.alumno_id) ?? []
    arr.push({ materia_nombre: i.materias?.nombre ?? "—", instancia: i.instancia, resultado: i.resultado, nota: i.nota })
    intsPorAlumno.set(i.alumno_id, arr)
  }

  const boletines: BoletinData[] = alumnos.map((alumno) => ({
    alumno,
    curso_label,
    ciclo_anio,
    materias: [...(matsPorAlumno.get(alumno.id)?.values() ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    intensificaciones: intsPorAlumno.get(alumno.id) ?? [],
  }))

  return { curso_label, ciclo_anio, boletines }
}
