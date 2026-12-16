import { createClient } from "@/lib/supabase/server"
import { getOrdenMaterias, ordenarMaterias } from "@/lib/queries/academico"
import type { Valoracion } from "@/lib/notas-avance-config"

export type EstadoMateria =
  | "cursando"
  | "aprobada"
  | "desaprobada"
  | "previa"
  | "pendiente"
  | "recursada"
  | "equivalencia"
  | "libre"

export interface MateriaEstadoRow {
  id: string | null  // null si no hay registro aún
  materia_id: string
  materia_nombre: string
  materia_codigo: string | null
  materia_anio: number | null
  materia_campo: string | null
  ciclo_lectivo_id: string | null
  ciclo_anio: number | null
  estado: EstadoMateria
  nota_final: number | null
  fecha_aprobacion: string | null
  observaciones: string | null
  updated_at: string | null
  /** nota numérica por período de evaluación (cuatrimestre) del ciclo activo */
  notas_periodo: Record<string, number | null>
  /** valoración por instancia de avance (1er_avance / 2do_avance) del ciclo activo */
  avances: Record<string, Valoracion>
  /** notas de intensificación del ciclo activo: 1c / 2c / diciembre / febrero */
  intensif: Record<string, number | "ausente" | null>
  /** materia global (agrupa componentes; sus notas son el promedio) */
  es_global: boolean
  /** nombre de la materia global de la que es componente (si aplica) */
  padre_nombre: string | null
}

export interface PeriodoCol {
  id: string
  nombre: string
  numero: number
}

export interface MateriasEstadoAlumno {
  materias: MateriaEstadoRow[]
  periodos: PeriodoCol[]
}

export interface InscripcionAcademica {
  id: string
  ciclo_lectivo_id: string
  ciclo_anio: number | null
  curso_id: string
  curso_label: string
  condicion: string | null
  promedio: number | null
  fecha_inicio: string | null
  fecha_fin: string | null
  estado: string | null
}

/**
 * Trae las materias del alumno (las de su año de cursada + cualquier materia con
 * registro académico de otros años, p.ej. previas) cruzadas con su estado y con
 * las notas cuatrimestrales (tabla `calificaciones`) del ciclo activo.
 * Si no hay registro de estado, devuelve estado por defecto "pendiente".
 */
export async function getMateriasEstadoAlumno(
  escuelaId: string,
  alumnoId: string,
  cicloId?: string,
): Promise<MateriasEstadoAlumno> {
  const supabase = await createClient()

  // Catálogo de materias de la escuela. `anios` (plural) son todos los años en que
  // se dicta; `anio` (singular) es el primario y suele estar null en multi-año.
  const { data: materias } = await supabase
    .from("materias")
    .select("*")  // "*" para incluir es_global/materia_padre_id si ya existen (resiliente)
    .eq("escuela_id", escuelaId)
    .order("anio")
    .order("nombre")

  // Inscripción del alumno (del ciclo activo o la más reciente) -> curso -> año de cursada,
  // para scopear el catálogo al año que le corresponde al alumno.
  const { data: insData } = await supabase
    .from("inscripciones")
    .select("ciclo_lectivo_id, curso_id, cursos(anio_cursada)")
    .eq("alumno_id", alumnoId)
    .order("created_at", { ascending: false })
  const inscripciones = (insData ?? []) as unknown as {
    ciclo_lectivo_id: string; curso_id: string; cursos: { anio_cursada: number } | null
  }[]
  const inscActiva = (cicloId && inscripciones.find((i) => i.ciclo_lectivo_id === cicloId)) || inscripciones[0] || null
  const anioCursada = inscActiva?.cursos?.anio_cursada ?? null
  const cursoActivo = inscActiva?.curso_id ?? null

  // Estados del alumno en TODOS los ciclos (después agrupamos por materia + ciclo más reciente si hace falta)
  const { data: estados } = await supabase
    .from("alumnos_materias_estado")
    .select("id, materia_id, ciclo_lectivo_id, estado, nota_final, fecha_aprobacion, observaciones, updated_at, ciclos_lectivos(anio)")
    .eq("alumno_id", alumnoId)

  // Períodos de evaluación (cuatrimestres) del ciclo activo
  const periodos: PeriodoCol[] = []
  if (cicloId) {
    const { data: per } = await supabase
      .from("periodos_evaluacion")
      .select("id, nombre, numero")
      .eq("escuela_id", escuelaId)
      .eq("ciclo_lectivo_id", cicloId)
      .order("numero")
    for (const p of (per ?? []) as { id: string; nombre: string; numero: number }[]) {
      periodos.push({ id: p.id, nombre: p.nombre, numero: p.numero })
    }
  }

  // Notas cuatrimestrales del alumno en su curso/ciclo: materia_id -> periodo_id -> nota
  const notasPorMateria = new Map<string, Record<string, number | null>>()
  if (cicloId && cursoActivo && periodos.length) {
    const { data: cal } = await supabase
      .from("calificaciones")
      .select("materia_id, periodo_id, nota")
      .eq("alumno_id", alumnoId)
      .eq("ciclo_lectivo_id", cicloId)
      .eq("curso_id", cursoActivo)
    for (const c of (cal ?? []) as { materia_id: string; periodo_id: string; nota: number | null }[]) {
      let r = notasPorMateria.get(c.materia_id)
      if (!r) { r = {}; notasPorMateria.set(c.materia_id, r) }
      r[c.periodo_id] = c.nota
    }
  }

  // Notas de avance (valoraciones bimestrales) del alumno en su curso: materia_id -> instancia -> valoracion
  const avancesPorMateria = new Map<string, Record<string, Valoracion>>()
  if (cursoActivo) {
    const { data: av } = await supabase
      .from("notas_avance")
      .select("materia_id, instancia, valoracion")
      .eq("alumno_id", alumnoId)
      .eq("curso_id", cursoActivo)
    for (const a of (av ?? []) as { materia_id: string; instancia: string; valoracion: Valoracion | null }[]) {
      if (!a.valoracion) continue
      let r = avancesPorMateria.get(a.materia_id)
      if (!r) { r = {}; avancesPorMateria.set(a.materia_id, r) }
      r[a.instancia] = a.valoracion
    }
  }

  // Intensificaciones del ciclo (1c / 2c / diciembre / febrero): materia_id -> instancia -> nota
  const intensifPorMateria = new Map<string, Record<string, number | "ausente" | null>>()
  if (cicloId) {
    const { data: it } = await supabase
      .from("intensificaciones")
      .select("materia_id, instancia, nota, resultado")
      .eq("alumno_id", alumnoId)
      .eq("ciclo_lectivo_id", cicloId)
    for (const x of (it ?? []) as { materia_id: string; instancia: string; nota: number | null; resultado: string | null }[]) {
      let r = intensifPorMateria.get(x.materia_id)
      if (!r) { r = {}; intensifPorMateria.set(x.materia_id, r) }
      r[x.instancia] = x.nota ?? (x.resultado === "ausente" ? "ausente" : null)
    }
  }

  // Index por materia+ciclo
  const byKey = new Map<string, {
    id: string; estado: EstadoMateria; nota_final: number | null; fecha_aprobacion: string | null;
    observaciones: string | null; updated_at: string; ciclo_lectivo_id: string | null; ciclo_anio: number | null
  }>()
  const materiasConRegistro = new Set<string>()
  for (const e of (estados ?? []) as unknown as {
    id: string; materia_id: string; ciclo_lectivo_id: string | null; estado: EstadoMateria; nota_final: number | null;
    fecha_aprobacion: string | null; observaciones: string | null; updated_at: string;
    ciclos_lectivos: { anio: number } | null
  }[]) {
    const key = `${e.materia_id}::${e.ciclo_lectivo_id ?? "none"}`
    byKey.set(key, {
      id: e.id, estado: e.estado, nota_final: e.nota_final, fecha_aprobacion: e.fecha_aprobacion,
      observaciones: e.observaciones, updated_at: e.updated_at,
      ciclo_lectivo_id: e.ciclo_lectivo_id, ciclo_anio: e.ciclos_lectivos?.anio ?? null,
    })
    materiasConRegistro.add(e.materia_id)
  }
  for (const id of notasPorMateria.keys()) materiasConRegistro.add(id)
  for (const id of avancesPorMateria.keys()) materiasConRegistro.add(id)
  for (const id of intensifPorMateria.keys()) materiasConRegistro.add(id)

  // Metadata de materias globales (Agrosistemas): hijos por padre + nombres.
  type MateriaCat = { id: string; nombre: string; codigo: string | null; anio: number | null; anios: number[] | null; campo: string | null; es_global?: boolean; materia_padre_id?: string | null }
  const materiaList = (materias ?? []) as MateriaCat[]
  const nombrePorId = new Map(materiaList.map((m) => [m.id, m.nombre]))
  const hijosPorPadre = new Map<string, string[]>()
  for (const m of materiaList) {
    if (m.materia_padre_id) {
      if (!hijosPorPadre.has(m.materia_padre_id)) hijosPorPadre.set(m.materia_padre_id, [])
      hijosPorPadre.get(m.materia_padre_id)!.push(m.id)
    }
  }
  // Nota de una global por período: se PROMEDIA sólo si todos sus componentes
  // aprueban (≥ NOTA_APROBACION). Si alguno quedó desaprobado, la global no
  // promedia: al alumno le queda la nota más baja (la desaprobada).
  // Ej: componentes 6,10,10 → queda 6 (no 8,67). Con 7,10,10 → 9 (promedio).
  const NOTA_APROBACION = 7 // régimen bonaerense
  const notaGlobal = (globalId: string): Record<string, number | null> => {
    const acc: Record<string, number[]> = {}
    for (const h of hijosPorPadre.get(globalId) ?? []) {
      const notasH = notasPorMateria.get(h)
      if (!notasH) continue
      for (const [p, n] of Object.entries(notasH)) { if (n != null) (acc[p] ??= []).push(n) }
    }
    const out: Record<string, number | null> = {}
    for (const [p, arr] of Object.entries(acc)) {
      if (!arr.length) { out[p] = null; continue }
      const todasAprueban = arr.every((n) => n >= NOTA_APROBACION)
      out[p] = todasAprueban ? arr.reduce((s, x) => s + x, 0) / arr.length : Math.min(...arr)
    }
    return out
  }
  // Una global cuenta como "con registro" si algún hijo tiene notas cargadas.
  for (const m of materiaList) {
    if (m.es_global && (hijosPorPadre.get(m.id) ?? []).some((h) => notasPorMateria.has(h))) materiasConRegistro.add(m.id)
  }

  // Si tengo cicloId, devuelvo materias del ciclo (default pendiente). Si no, devuelvo último estado por materia.
  const rows: MateriaEstadoRow[] = []
  for (const m of materiaList) {
    // Años efectivos en que se dicta la materia (array > primario > vacío)
    const aniosMateria = m.anios?.length ? m.anios : m.anio != null ? [m.anio] : []
    const enAnioCursada = anioCursada != null && aniosMateria.includes(anioCursada)
    const tieneRegistro = materiasConRegistro.has(m.id)

    // Scope: si conozco el año del alumno, muestro sólo las materias de ese año
    // + cualquier materia que tenga registro académico (previas/recursadas de otros años).
    if (anioCursada != null && !enAnioCursada && !tieneRegistro) continue

    // Año bajo el que se agrupa en la vista del alumno: el de su cursada si la dicta
    // ahí; si no (previa de otro año), el primero de sus años.
    const materiaAnio = enAnioCursada ? anioCursada : aniosMateria[0] ?? null

    const esGlobal = m.es_global ?? false
    const padreNombre = m.materia_padre_id ? (nombrePorId.get(m.materia_padre_id) ?? null) : null
    const notas = esGlobal ? notaGlobal(m.id) : (notasPorMateria.get(m.id) ?? {})
    const avances = avancesPorMateria.get(m.id) ?? {}
    if (cicloId) {
      const k = `${m.id}::${cicloId}`
      const e = byKey.get(k)
      rows.push({
        id: e?.id ?? null,
        materia_id: m.id, materia_nombre: m.nombre, materia_codigo: m.codigo, materia_anio: materiaAnio, materia_campo: m.campo,
        ciclo_lectivo_id: cicloId, ciclo_anio: e?.ciclo_anio ?? null,
        estado: e?.estado ?? "pendiente",
        nota_final: e?.nota_final ?? null,
        fecha_aprobacion: e?.fecha_aprobacion ?? null,
        observaciones: e?.observaciones ?? null,
        updated_at: e?.updated_at ?? null,
        notas_periodo: notas,
        avances,
        intensif: intensifPorMateria.get(m.id) ?? {},
        es_global: esGlobal,
        padre_nombre: padreNombre,
      })
    } else {
      // Sin ciclo: tomar el estado más reciente entre todos los registros de esta materia
      const candidates = Array.from(byKey.entries())
        .filter(([k]) => k.startsWith(`${m.id}::`))
        .map(([, v]) => v)
        .sort((a, b) => (b.ciclo_anio ?? 0) - (a.ciclo_anio ?? 0))
      const top = candidates[0]
      rows.push({
        id: top?.id ?? null,
        materia_id: m.id, materia_nombre: m.nombre, materia_codigo: m.codigo, materia_anio: materiaAnio, materia_campo: m.campo,
        ciclo_lectivo_id: top?.ciclo_lectivo_id ?? null,
        ciclo_anio: top?.ciclo_anio ?? null,
        estado: top?.estado ?? "pendiente",
        nota_final: top?.nota_final ?? null,
        fecha_aprobacion: top?.fecha_aprobacion ?? null,
        observaciones: top?.observaciones ?? null,
        updated_at: top?.updated_at ?? null,
        notas_periodo: notas,
        avances,
        intensif: intensifPorMateria.get(m.id) ?? {},
        es_global: esGlobal,
        padre_nombre: padreNombre,
      })
    }
  }
  // Mismo orden de materias que eligió la escuela para el año (Calificaciones / Notas de avance)
  const orden = anioCursada != null ? await getOrdenMaterias(anioCursada) : []
  const materiasOrdenadas = orden.length
    ? ordenarMaterias(rows.map((r, i) => ({ id: r.materia_id, nombre: r.materia_nombre, i })), orden).map((x) => rows[x.i])
    : rows
  return { materias: materiasOrdenadas, periodos }
}

export async function getInscripcionesAlumno(alumnoId: string): Promise<InscripcionAcademica[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("inscripciones")
    .select(`
      id, ciclo_lectivo_id, curso_id, condicion, promedio, fecha_inicio, fecha_fin, estado,
      ciclos_lectivos(anio),
      cursos(anio_cursada, division, turno)
    `)
    .eq("alumno_id", alumnoId)
    .order("created_at", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string; ciclo_lectivo_id: string; curso_id: string;
    condicion: string | null; promedio: number | null; fecha_inicio: string | null; fecha_fin: string | null; estado: string | null;
    ciclos_lectivos: { anio: number } | null;
    cursos: { anio_cursada: number; division: string; turno: string | null } | null;
  }[]).map((r) => ({
    id: r.id, ciclo_lectivo_id: r.ciclo_lectivo_id, curso_id: r.curso_id,
    condicion: r.condicion, promedio: r.promedio, fecha_inicio: r.fecha_inicio, fecha_fin: r.fecha_fin, estado: r.estado,
    ciclo_anio: r.ciclos_lectivos?.anio ?? null,
    curso_label: r.cursos ? `${r.cursos.anio_cursada}° ${r.cursos.division}${r.cursos.turno ? ` · ${r.cursos.turno}` : ""}` : "—",
  }))
}
