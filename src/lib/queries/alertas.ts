import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { combinarAusentismo, getInasistenciasMensualesCiclo } from "@/lib/queries/inasistencias-mensuales"
import { clasificar, normalizarCriterio, CRITERIO_DEFAULT, type CriterioAlertas, type SenalesAlumno } from "@/lib/alertas-criterio"

/** Criterio configurado por la escuela (o el de siempre si no hay / falta la tabla). */
export async function getCriterioAlertas(escuelaId: string): Promise<CriterioAlertas> {
  const sb = await createClient()
  const { data, error } = await sb.from("escuela_config").select("config").eq("escuela_id", escuelaId).maybeSingle()
  if (error || !data) return CRITERIO_DEFAULT
  return normalizarCriterio((data as { config: { alertas?: unknown } | null }).config?.alertas)
}

// ────────────────────────────────────────────────────────────────────────
// Alertas pedagógicas / alumnos en riesgo (secciones 1 y 5/6 del spec).
//
// Calcula un nivel de riesgo por alumno combinando señales que YA existen
// en la base — no requiere schema nuevo:
//   · materias desaprobadas (promedio de calificaciones < 7)
//   · inasistencias (% de ausencias sobre lo registrado)
//   · materias en recursada
//   · materias adeudadas (pendiente / previa / desaprobada en el estado)
// ────────────────────────────────────────────────────────────────────────

const NOTA_APROBACION = 7
const ESTADO_RECURSADA = "recursada"
const ESTADOS_ADEUDA = ["pendiente", "previa", "desaprobada"] as const

export type NivelRiesgo = "alto" | "medio"

export interface FactorAlerta {
  tipo: "desaprobadas" | "faltas" | "recursadas" | "pendientes" | "discontinua" | "en_proceso"
  texto: string
  grave: boolean
}

export interface AlertaAlumno {
  alumno_id: string
  nombre: string
  apellido: string
  dni: string | null
  curso_label: string
  anio: number | null
  nivel: NivelRiesgo
  factores: FactorAlerta[]
}

export interface AlertasData {
  alumnos: AlertaAlumno[]
  totalEvaluados: number
  alto: number
  medio: number
  sinAlerta: number
  /** Señales crudas de todos los evaluados (para la vista previa al ajustar el criterio). */
  senales: SenalesAlumno[]
  criterio: CriterioAlertas
}

export interface AlertasFiltros {
  cursoId?: string
  nivel?: NivelRiesgo
  busqueda?: string
  faltasUmbral?: number
}

const EMPTY: AlertasData = { alumnos: [], totalEvaluados: 0, alto: 0, medio: 0, sinAlerta: 0, senales: [], criterio: CRITERIO_DEFAULT }

export async function getAlertasPedagogicas(
  escuelaId: string,
  cicloId: string,
  filtros: AlertasFiltros = {},
): Promise<AlertasData> {
  const supabase = await createClient()
  const base = await getCriterioAlertas(escuelaId)
  const criterio = filtros.faltasUmbral != null ? { ...base, faltasCritico: filtros.faltasUmbral } : base

  // Cursos del ciclo (+ filtro)
  const { data: cursosData } = await supabase
    .from("cursos")
    .select("id, anio_cursada, division, turno")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)

  let cursos = (cursosData ?? []) as unknown as {
    id: string; anio_cursada: number; division: string; turno: string | null
  }[]
  if (filtros.cursoId) cursos = cursos.filter((c) => c.id === filtros.cursoId)
  const cursoIds = cursos.map((c) => c.id)
  if (!cursoIds.length) return { ...EMPTY, criterio }

  // Universo de alumnos = inscriptos del ciclo en esos cursos
  const inscripciones = await safe(async () => {
    const { data } = await supabase
      .from("inscripciones")
      .select("alumno_id, curso_id, alumnos!inner(id, nombre, apellido, dni, activo)")
      .eq("ciclo_lectivo_id", cicloId)
      .in("curso_id", cursoIds)
    return (data ?? []) as unknown as {
      alumno_id: string
      curso_id: string
      alumnos: { id: string; nombre: string; apellido: string; dni: string | null; activo: boolean } | null
    }[]
  })

  const cursoById = new Map(cursos.map((c) => [c.id, c]))
  type Info = { nombre: string; apellido: string; dni: string | null; curso_label: string; anio: number | null }
  const alumnoInfo = new Map<string, Info>()
  for (const i of inscripciones) {
    if (!i.alumnos || i.alumnos.activo === false) continue
    const c = cursoById.get(i.curso_id)
    alumnoInfo.set(i.alumno_id, {
      nombre: i.alumnos.nombre,
      apellido: i.alumnos.apellido,
      dni: i.alumnos.dni,
      curso_label: c ? `${c.anio_cursada}° ${c.division}${c.turno ? ` (${c.turno})` : ""}` : "—",
      anio: c?.anio_cursada ?? null,
    })
  }
  const alumnoIds = [...alumnoInfo.keys()]
  if (!alumnoIds.length) return { ...EMPTY, criterio }

  const [estados, asistencia, calificaciones, avances] = await Promise.all([
    safe(async () => {
      const { data } = await supabase
        .from("alumnos_materias_estado")
        .select("alumno_id, estado")
        .eq("ciclo_lectivo_id", cicloId)
        .in("alumno_id", alumnoIds)
      return (data ?? []) as unknown as { alumno_id: string; estado: string }[]
    }),
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("asistencia")
        .select("alumno_id, fecha, presente, justificado")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as { alumno_id: string; presente: boolean; justificado: boolean }[]
    }),
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("calificaciones")
        .select("alumno_id, materia_id, nota")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as { alumno_id: string; materia_id: string; nota: number | null }[]
    }),
    safe(async () => {
      const data = await fetchAll((desde, hasta) => supabase
        .from("notas_avance")
        .select("alumno_id, valoracion")
        .eq("ciclo_lectivo_id", cicloId)
        .in("curso_id", cursoIds)
        .range(desde, hasta))
      return data as unknown as { alumno_id: string; valoracion: string | null }[]
    }),
  ])

  // Trayectorias por alumno (notas de avance)
  const discontinua = new Map<string, number>()
  const enProceso = new Map<string, number>()
  for (const a of avances) {
    if (a.valoracion === "discontinua") discontinua.set(a.alumno_id, (discontinua.get(a.alumno_id) ?? 0) + 1)
    else if (a.valoracion === "en_proceso") enProceso.set(a.alumno_id, (enProceso.get(a.alumno_id) ?? 0) + 1)
  }

  // Recursadas / adeudadas por alumno
  const recursadas = new Map<string, number>()
  const pendientes = new Map<string, number>()
  for (const e of estados) {
    if (e.estado === ESTADO_RECURSADA) recursadas.set(e.alumno_id, (recursadas.get(e.alumno_id) ?? 0) + 1)
    else if ((ESTADOS_ADEUDA as readonly string[]).includes(e.estado))
      pendientes.set(e.alumno_id, (pendientes.get(e.alumno_id) ?? 0) + 1)
  }

  // Inasistencias por alumno
  // (registro diario + planilla mensual de concurrencia)
  const mensuales = await getInasistenciasMensualesCiclo(cicloId, cursoIds).catch(() => [])
  const asist = combinarAusentismo(asistencia, mensuales)

  // Materias desaprobadas por alumno (promedio < 7 entre materias con nota)
  const notasPorAlumnoMateria = new Map<string, number[]>()
  for (const c of calificaciones) {
    if (c.nota == null) continue
    const k = `${c.alumno_id}::${c.materia_id}`
    const arr = notasPorAlumnoMateria.get(k) ?? []
    arr.push(c.nota)
    notasPorAlumnoMateria.set(k, arr)
  }
  const desaprobadas = new Map<string, number>()
  for (const [k, notas] of notasPorAlumnoMateria) {
    const alumnoId = k.split("::")[0]
    const prom = notas.reduce((s, n) => s + n, 0) / notas.length
    if (prom < NOTA_APROBACION) desaprobadas.set(alumnoId, (desaprobadas.get(alumnoId) ?? 0) + 1)
  }

  // Construir alertas por alumno
  const alumnos: AlertaAlumno[] = []
  let alto = 0, medio = 0, sinAlerta = 0
  const totalEvaluados = alumnoIds.length

  const senales: SenalesAlumno[] = []
  for (const id of alumnoIds) {
    const info = alumnoInfo.get(id)!
    const a = asist.get(id)
    const sen: SenalesAlumno = {
      desaprobadas: desaprobadas.get(id) ?? 0, recursadas: recursadas.get(id) ?? 0, pendientes: pendientes.get(id) ?? 0,
      ted: discontinua.get(id) ?? 0, tep: enProceso.get(id) ?? 0,
      faltasPct: a && a.total > 0 ? Math.round((a.aus / a.total) * 100) : null,
    }
    senales.push(sen)
    const { nivel, factores } = clasificar(sen, criterio)
    if (!nivel) { sinAlerta++; continue }
    if (nivel === "alto") alto++; else medio++
    alumnos.push({ alumno_id: id, nombre: info.nombre, apellido: info.apellido, dni: info.dni, curso_label: info.curso_label, anio: info.anio, nivel, factores })
  }

  // Filtros de UI
  let filtrados = alumnos
  if (filtros.nivel) filtrados = filtrados.filter((a) => a.nivel === filtros.nivel)
  if (filtros.busqueda) {
    const q = filtros.busqueda.toLowerCase()
    filtrados = filtrados.filter(
      (a) => a.apellido.toLowerCase().includes(q) || a.nombre.toLowerCase().includes(q) || (a.dni ?? "").includes(q),
    )
  }

  const ordenNivel: Record<NivelRiesgo, number> = { alto: 0, medio: 1 }
  filtrados.sort(
    (a, b) =>
      ordenNivel[a.nivel] - ordenNivel[b.nivel] ||
      b.factores.length - a.factores.length ||
      a.apellido.localeCompare(b.apellido),
  )

  return { alumnos: filtrados, totalEvaluados, alto, medio, sinAlerta, senales, criterio }
}

async function safe<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn()
  } catch {
    return []
  }
}
