import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { combinarAusentismo, getInasistenciasMensualesCiclo } from "@/lib/queries/inasistencias-mensuales"

// ────────────────────────────────────────────────────────────────────────
// Panel macro institucional de seguimiento académico.
//
// Reutiliza únicamente tablas/columnas que ya consulta el resto de la app
// (calificaciones, alumnos_materias_estado, asistencia, inscripciones,
// cursos, materias, asignacion_docentes), por lo que no depende de schema
// nuevo. Cada sub-consulta está aislada en try/catch: si una tabla no existe
// en la DB, ese bloque devuelve vacío y el panel sigue funcionando.
// ────────────────────────────────────────────────────────────────────────

const NOTA_APROBACION = 7 // régimen bonaerense

// Estados de materia que cuentan como "materia adeudada / en seguimiento"
const ESTADOS_PENDIENTE = ["pendiente", "previa", "desaprobada"] as const
const ESTADO_RECURSADA = "recursada"

export interface PanelFiltros {
  /** % de ausencias por encima del cual el alumno es "inasistencia crítica" */
  faltasUmbral: number
  /** ciclo básico (años 1-3) o superior (años 4-6); undefined = todos */
  banda?: "basico" | "superior"
  /** filtra por año de cursada (1..6); tiene prioridad sobre `banda` */
  anio?: number
  /** filtra por un curso puntual; tiene prioridad sobre `anio` y `banda` */
  cursoId?: string
}

export interface PanelResumen {
  totalAlumnos: number
  aprobados: number
  conPendientes: number
  recursantes: number
  inasistenciasCriticas: number
  /** null = módulo todavía no construido (se muestra como "próximamente") */
  intensificacion: number | null
  reeb: number | null
  /** alumnos distintos con al menos una situación de alerta */
  alertas: number
  // Trayectorias (notas de avance TEA/TEP/TED)
  sostenidas: number
  enProceso: number
  discontinuas: number
}

export interface TrayectoriaCurso {
  curso_id: string
  label: string
  anio: number
  sostenida: number
  en_proceso: number
  discontinua: number
  total: number
}

export interface MateriaRiesgo {
  materia_id: string
  nombre: string
  total: number
  enRiesgo: number // en proceso + discontinua
  discontinua: number
  pct: number // % en riesgo
}

export interface AprobacionCurso {
  curso_id: string
  label: string
  anio: number
  totalNotas: number
  aprobadas: number
  pct: number // % de aprobación
}

export interface RankingMateria {
  materia_id: string
  nombre: string
  total: number
  desaprobadas: number
  pct: number // % de desaprobación
}

export interface RankingDocente {
  docente_id: string
  nombre: string
  total: number
  desaprobadas: number
  pct: number // % de desaprobación
}

export interface PanelData {
  resumen: PanelResumen
  aprobacionPorCurso: AprobacionCurso[]
  materiasDesaprobadas: RankingMateria[]
  docentesDesaprobacion: RankingDocente[]
  trayectoriaPorCurso: TrayectoriaCurso[]
  materiasRiesgo: MateriaRiesgo[]
}

interface CursoRow {
  id: string
  anio_cursada: number
  division: string
  turno: string | null
}

function cursoLabel(c: { anio_cursada: number; division: string }) {
  return `${c.anio_cursada}° ${c.division}`
}

export async function getPanelAcademico(
  escuelaId: string,
  cicloId: string,
  filtros: PanelFiltros,
): Promise<PanelData> {
  const supabase = await createClient()

  // 1. Cursos del ciclo (y filtro por año / curso)
  const { data: cursosData } = await supabase
    .from("cursos")
    .select("id, anio_cursada, division, turno")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("anio_cursada")
    .order("division")

  let cursos = (cursosData ?? []) as unknown as CursoRow[]
  if (filtros.cursoId) cursos = cursos.filter((c) => c.id === filtros.cursoId)
  else if (filtros.anio) cursos = cursos.filter((c) => c.anio_cursada === filtros.anio)
  else if (filtros.banda === "basico") cursos = cursos.filter((c) => c.anio_cursada <= 3)
  else if (filtros.banda === "superior") cursos = cursos.filter((c) => c.anio_cursada >= 4)

  const cursoIds = cursos.map((c) => c.id)
  const cursoById = new Map(cursos.map((c) => [c.id, c]))

  const empty: PanelData = {
    resumen: {
      totalAlumnos: 0, aprobados: 0, conPendientes: 0, recursantes: 0,
      inasistenciasCriticas: 0, intensificacion: null, reeb: null, alertas: 0,
      sostenidas: 0, enProceso: 0, discontinuas: 0,
    },
    aprobacionPorCurso: [],
    materiasDesaprobadas: [],
    docentesDesaprobacion: [],
    trayectoriaPorCurso: [],
    materiasRiesgo: [],
  }
  if (!cursoIds.length) return empty

  // 2. Inscripciones del ciclo en esos cursos (define el universo de alumnos)
  const inscripciones = await safe(async () => {
    const { data } = await supabase
      .from("inscripciones")
      .select("alumno_id, curso_id, alumnos!inner(id, activo)")
      .eq("ciclo_lectivo_id", cicloId)
      .in("curso_id", cursoIds)
    return (data ?? []) as unknown as {
      alumno_id: string
      curso_id: string
      alumnos: { id: string; activo: boolean } | null
    }[]
  })

  const alumnosActivos = inscripciones.filter((i) => i.alumnos?.activo !== false)
  const alumnoIds = [...new Set(alumnosActivos.map((i) => i.alumno_id))]
  const totalAlumnos = alumnoIds.length

  // Corre el resto en paralelo
  const [estados, asistencia, calificaciones, materias, asignaciones, intensif, reebCasos, avances] = await Promise.all([
    // 3. Estados de materia por alumno (recursantes / pendientes)
    alumnoIds.length
      ? safe(async () => {
          const { data } = await supabase
            .from("alumnos_materias_estado")
            .select("alumno_id, estado")
            .eq("ciclo_lectivo_id", cicloId)
            .in("alumno_id", alumnoIds)
          return (data ?? []) as unknown as { alumno_id: string; estado: string }[]
        })
      : Promise.resolve([] as { alumno_id: string; estado: string }[]),
    // 4. Asistencia del ciclo (inasistencias críticas)
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("asistencia")
        .select("alumno_id, fecha, presente, justificado")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as {
        alumno_id: string; presente: boolean; justificado: boolean
      }[]
    }),
    // 5. Calificaciones del ciclo (aprobación / desaprobación)
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("calificaciones")
        .select("alumno_id, materia_id, curso_id, nota")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as {
        alumno_id: string; materia_id: string; curso_id: string; nota: number | null
      }[]
    }),
    // catálogo de materias
    safe(async () => {
      const { data } = await supabase
        .from("materias")
        .select("id, nombre")
        .eq("escuela_id", escuelaId)
      return (data ?? []) as unknown as { id: string; nombre: string }[]
    }),
    // asignaciones docente ↔ curso ↔ materia
    safe(async () => {
      const { data } = await supabase
        .from("asignacion_docentes")
        .select("curso_id, materia_id, docente_id, profiles!docente_id(nombre, apellido)")
        .in("curso_id", cursoIds)
      return (data ?? []) as unknown as {
        curso_id: string; materia_id: string; docente_id: string
        profiles: { nombre: string; apellido: string } | null
      }[]
    }),
    // intensificaciones del ciclo (alumnos intensificando, dentro del alcance)
    alumnoIds.length
      ? safe(async () => {
          const { data } = await supabase
            .from("intensificaciones")
            .select("alumno_id")
            .eq("escuela_id", escuelaId)
            .eq("ciclo_lectivo_id", cicloId)
            .in("alumno_id", alumnoIds)
          return (data ?? []) as unknown as { alumno_id: string }[]
        })
      : Promise.resolve([] as { alumno_id: string }[]),
    // casos REEB abiertos / en seguimiento del ciclo (a nivel escuela)
    safe(async () => {
      const { data } = await supabase
        .from("reeb_casos")
        .select("id")
        .eq("escuela_id", escuelaId)
        .eq("ciclo_lectivo_id", cicloId)
        .neq("estado", "cerrado")
      return (data ?? []) as unknown as { id: string }[]
    }),
    // notas de avance del ciclo (trayectorias TEA/TEP/TED)
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("notas_avance")
        .select("materia_id, curso_id, valoracion")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as {
        materia_id: string; curso_id: string; valoracion: string | null
      }[]
    }),
  ])

  // ── Recursantes / pendientes ──
  const recursanteSet = new Set<string>()
  const pendienteSet = new Set<string>()
  for (const e of estados) {
    if (e.estado === ESTADO_RECURSADA) recursanteSet.add(e.alumno_id)
    else if ((ESTADOS_PENDIENTE as readonly string[]).includes(e.estado)) pendienteSet.add(e.alumno_id)
  }

  // ── Inasistencias críticas ──
  // (registro diario + planilla mensual de concurrencia)
  const mensuales = await getInasistenciasMensualesCiclo(cicloId, cursoIds).catch(() => [])
  const asistByAlumno = combinarAusentismo(asistencia, mensuales)
  const inasistenciaCriticaSet = new Set<string>()
  for (const [aId, { aus, total }] of asistByAlumno) {
    if (total > 0 && (aus / total) * 100 > filtros.faltasUmbral) inasistenciaCriticaSet.add(aId)
  }

  // ── Resumen ──
  const alertasSet = new Set<string>([
    ...pendienteSet, ...recursanteSet, ...inasistenciaCriticaSet,
  ])
  const aprobados = alumnoIds.filter(
    (id) => !pendienteSet.has(id) && !recursanteSet.has(id),
  ).length

  // ── Trayectorias (notas de avance) por curso y por materia ──
  const trayCurso = new Map<string, { sostenida: number; en_proceso: number; discontinua: number }>()
  const trayMateria = new Map<string, { total: number; enRiesgo: number; discontinua: number }>()
  let sostenidas = 0, enProceso = 0, discontinuas = 0
  for (const a of avances) {
    if (!a.valoracion) continue
    if (a.valoracion === "sostenida") sostenidas++
    else if (a.valoracion === "en_proceso") enProceso++
    else if (a.valoracion === "discontinua") discontinuas++

    const tc = trayCurso.get(a.curso_id) ?? { sostenida: 0, en_proceso: 0, discontinua: 0 }
    if (a.valoracion === "sostenida") tc.sostenida++
    else if (a.valoracion === "en_proceso") tc.en_proceso++
    else if (a.valoracion === "discontinua") tc.discontinua++
    trayCurso.set(a.curso_id, tc)

    const tm = trayMateria.get(a.materia_id) ?? { total: 0, enRiesgo: 0, discontinua: 0 }
    tm.total++
    if (a.valoracion === "en_proceso" || a.valoracion === "discontinua") tm.enRiesgo++
    if (a.valoracion === "discontinua") tm.discontinua++
    trayMateria.set(a.materia_id, tm)
  }

  const resumen: PanelResumen = {
    totalAlumnos,
    aprobados,
    conPendientes: pendienteSet.size,
    recursantes: recursanteSet.size,
    inasistenciasCriticas: inasistenciaCriticaSet.size,
    intensificacion: new Set(intensif.map((i) => i.alumno_id)).size,
    reeb: reebCasos.length,
    alertas: alertasSet.size,
    sostenidas,
    enProceso,
    discontinuas,
  }

  // ── Aprobación por curso (sobre calificaciones con nota) ──
  const porCurso = new Map<string, { total: number; aprobadas: number }>()
  // ── Materias más desaprobadas ──
  const porMateria = new Map<string, { total: number; desaprobadas: number }>()
  // ── Docentes con más desaprobación ──
  const docenteByCursoMateria = new Map<string, { docente_id: string; nombre: string }>()
  for (const a of asignaciones) {
    docenteByCursoMateria.set(`${a.curso_id}::${a.materia_id}`, {
      docente_id: a.docente_id,
      nombre: a.profiles ? `${a.profiles.apellido}, ${a.profiles.nombre}` : "—",
    })
  }
  const porDocente = new Map<string, { nombre: string; total: number; desaprobadas: number }>()

  for (const c of calificaciones) {
    if (c.nota == null) continue
    const aprob = c.nota >= NOTA_APROBACION

    const pc = porCurso.get(c.curso_id) ?? { total: 0, aprobadas: 0 }
    pc.total++
    if (aprob) pc.aprobadas++
    porCurso.set(c.curso_id, pc)

    const pm = porMateria.get(c.materia_id) ?? { total: 0, desaprobadas: 0 }
    pm.total++
    if (!aprob) pm.desaprobadas++
    porMateria.set(c.materia_id, pm)

    const doc = docenteByCursoMateria.get(`${c.curso_id}::${c.materia_id}`)
    if (doc) {
      const pd = porDocente.get(doc.docente_id) ?? { nombre: doc.nombre, total: 0, desaprobadas: 0 }
      pd.total++
      if (!aprob) pd.desaprobadas++
      porDocente.set(doc.docente_id, pd)
    }
  }

  const materiaNombre = new Map(materias.map((m) => [m.id, m.nombre]))

  const aprobacionPorCurso: AprobacionCurso[] = [...porCurso.entries()]
    .map(([curso_id, v]) => {
      const c = cursoById.get(curso_id)
      return {
        curso_id,
        label: c ? cursoLabel(c) : "—",
        anio: c?.anio_cursada ?? 0,
        totalNotas: v.total,
        aprobadas: v.aprobadas,
        pct: v.total > 0 ? Math.round((v.aprobadas / v.total) * 100) : 0,
      }
    })
    .sort((a, b) => a.anio - b.anio || a.label.localeCompare(b.label))

  const materiasDesaprobadas: RankingMateria[] = [...porMateria.entries()]
    .map(([materia_id, v]) => ({
      materia_id,
      nombre: materiaNombre.get(materia_id) ?? "—",
      total: v.total,
      desaprobadas: v.desaprobadas,
      pct: v.total > 0 ? Math.round((v.desaprobadas / v.total) * 100) : 0,
    }))
    .filter((m) => m.desaprobadas > 0)
    .sort((a, b) => b.pct - a.pct || b.desaprobadas - a.desaprobadas)
    .slice(0, 10)

  const docentesDesaprobacion: RankingDocente[] = [...porDocente.entries()]
    .map(([docente_id, v]) => ({
      docente_id,
      nombre: v.nombre,
      total: v.total,
      desaprobadas: v.desaprobadas,
      pct: v.total > 0 ? Math.round((v.desaprobadas / v.total) * 100) : 0,
    }))
    .filter((d) => d.desaprobadas > 0)
    .sort((a, b) => b.pct - a.pct || b.desaprobadas - a.desaprobadas)
    .slice(0, 10)

  const trayectoriaPorCurso: TrayectoriaCurso[] = [...trayCurso.entries()]
    .map(([curso_id, v]) => {
      const c = cursoById.get(curso_id)
      return {
        curso_id,
        label: c ? cursoLabel(c) : "—",
        anio: c?.anio_cursada ?? 0,
        sostenida: v.sostenida,
        en_proceso: v.en_proceso,
        discontinua: v.discontinua,
        total: v.sostenida + v.en_proceso + v.discontinua,
      }
    })
    .filter((t) => t.total > 0)
    .sort((a, b) => a.anio - b.anio || a.label.localeCompare(b.label))

  const materiasRiesgo: MateriaRiesgo[] = [...trayMateria.entries()]
    .map(([materia_id, v]) => ({
      materia_id,
      nombre: materiaNombre.get(materia_id) ?? "—",
      total: v.total,
      enRiesgo: v.enRiesgo,
      discontinua: v.discontinua,
      pct: v.total > 0 ? Math.round((v.enRiesgo / v.total) * 100) : 0,
    }))
    .filter((m) => m.enRiesgo > 0)
    .sort((a, b) => b.discontinua - a.discontinua || b.pct - a.pct)
    .slice(0, 10)

  return { resumen, aprobacionPorCurso, materiasDesaprobadas, docentesDesaprobacion, trayectoriaPorCurso, materiasRiesgo }
}

/** Ejecuta una sub-consulta y devuelve [] si la tabla no existe / falla. */
async function safe<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn()
  } catch {
    return []
  }
}
