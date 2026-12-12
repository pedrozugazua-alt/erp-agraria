import { createClient } from "@/lib/supabase/server"

// ────────────────────────────────────────────────────────────────────────
// Recursantes (sección 7 del spec). Trabaja sobre `alumnos_materias_estado`,
// que ya usa el resto de la app — no requiere schema nuevo.
//
// Definición operativa:
//   · recursante  = alumno con ≥1 materia en estado "recursada" en el ciclo.
//   · adeudadas   = materias en estado pendiente / previa / desaprobada
//                   (se muestran como contexto de la trayectoria).
// ────────────────────────────────────────────────────────────────────────

const ESTADO_RECURSADA = "recursada"
const ESTADOS_ADEUDA = ["pendiente", "previa", "desaprobada"] as const

export interface MateriaEstadoChip {
  materia_id: string
  nombre: string
  estado: string
  nota_final: number | null
}

export interface RecursanteRow {
  alumno_id: string
  nombre: string
  apellido: string
  dni: string | null
  curso_label: string
  anio: number | null
  recursadas: MateriaEstadoChip[]
  adeudadas: MateriaEstadoChip[]
  /** Repite el año completo (condición "recursante" en legajo o inscripción). */
  anioCompleto: boolean
}

export interface RecursantesData {
  recursantes: RecursanteRow[]
  totalRecursantes: number
  totalMateriasRecursadas: number
  totalAnioCompleto: number
  materiasMasRecursadas: { materia_id: string; nombre: string; cantidad: number }[]
  porCurso: { label: string; anio: number; cantidad: number }[]
}

export interface RecursantesFiltros {
  cursoId?: string
  busqueda?: string
}

const EMPTY: RecursantesData = {
  recursantes: [],
  totalRecursantes: 0,
  totalMateriasRecursadas: 0,
  totalAnioCompleto: 0,
  materiasMasRecursadas: [],
  porCurso: [],
}

export async function getRecursantes(
  escuelaId: string,
  cicloId: string,
  filtros: RecursantesFiltros = {},
): Promise<RecursantesData> {
  const supabase = await createClient()

  // 1. Estados de materia "interesantes" del ciclo
  const estados = await safe(async () => {
    const { data } = await supabase
      .from("alumnos_materias_estado")
      .select("alumno_id, estado, nota_final, materias(id, nombre)")
      .eq("ciclo_lectivo_id", cicloId)
      .in("estado", [ESTADO_RECURSADA, ...ESTADOS_ADEUDA])
    return (data ?? []) as unknown as {
      alumno_id: string
      estado: string
      nota_final: number | null
      materias: { id: string; nombre: string } | null
    }[]
  })
  // 1b. Repitentes del año completo (marcados en el legajo o en la inscripción)
  const [repLegajo, repInscripcion] = await Promise.all([
    safe(async () => {
      const { data } = await supabase
        .from("alumnos")
        .select("id")
        .eq("escuela_id", escuelaId)
        .eq("condicion_academica", "recursante")
      return (data ?? []) as { id: string }[]
    }),
    safe(async () => {
      const { data } = await supabase
        .from("inscripciones")
        .select("alumno_id")
        .eq("ciclo_lectivo_id", cicloId)
        .eq("condicion", "recursante")
      return (data ?? []) as { alumno_id: string }[]
    }),
  ])
  const repitentes = new Set([...repLegajo.map((r) => r.id), ...repInscripcion.map((r) => r.alumno_id)])

  if (!estados.length && !repitentes.size) return EMPTY

  const alumnoIds = [...new Set([...estados.map((e) => e.alumno_id), ...repitentes])]

  // 2. Datos de alumnos + 3. curso del ciclo (en paralelo)
  const [alumnos, inscripciones] = await Promise.all([
    safe(async () => {
      const { data } = await supabase
        .from("alumnos")
        .select("id, nombre, apellido, dni, activo")
        .eq("escuela_id", escuelaId)
        .in("id", alumnoIds)
      return (data ?? []) as unknown as {
        id: string; nombre: string; apellido: string; dni: string | null; activo: boolean
      }[]
    }),
    safe(async () => {
      const { data } = await supabase
        .from("inscripciones")
        .select("alumno_id, curso_id, cursos(id, anio_cursada, division, turno)")
        .eq("ciclo_lectivo_id", cicloId)
        .in("alumno_id", alumnoIds)
      return (data ?? []) as unknown as {
        alumno_id: string
        curso_id: string
        cursos: { id: string; anio_cursada: number; division: string; turno: string | null } | null
      }[]
    }),
  ])

  const alumnoById = new Map(alumnos.map((a) => [a.id, a]))
  const cursoByAlumno = new Map(
    inscripciones
      .filter((i) => i.cursos)
      .map((i) => [i.alumno_id, i.cursos!]),
  )

  // Agrupar estados por alumno
  const porAlumno = new Map<string, { recursadas: MateriaEstadoChip[]; adeudadas: MateriaEstadoChip[] }>()
  for (const e of estados) {
    if (!e.materias) continue
    const acc = porAlumno.get(e.alumno_id) ?? { recursadas: [], adeudadas: [] }
    const chip: MateriaEstadoChip = {
      materia_id: e.materias.id, nombre: e.materias.nombre, estado: e.estado, nota_final: e.nota_final,
    }
    if (e.estado === ESTADO_RECURSADA) acc.recursadas.push(chip)
    else acc.adeudadas.push(chip)
    porAlumno.set(e.alumno_id, acc)
  }

  for (const id of repitentes) if (!porAlumno.has(id)) porAlumno.set(id, { recursadas: [], adeudadas: [] })

  // Construir filas: recursantes (≥1 recursada o año completo), alumno activo
  let recursantes: RecursanteRow[] = []
  for (const [alumnoId, { recursadas, adeudadas }] of porAlumno) {
    const anioCompleto = repitentes.has(alumnoId)
    if (recursadas.length === 0 && !anioCompleto) continue
    const a = alumnoById.get(alumnoId)
    if (!a || a.activo === false) continue
    const curso = cursoByAlumno.get(alumnoId)
    recursantes.push({
      alumno_id: alumnoId,
      nombre: a.nombre,
      apellido: a.apellido,
      dni: a.dni,
      curso_label: curso ? `${curso.anio_cursada}° ${curso.division}${curso.turno ? ` (${curso.turno})` : ""}` : "—",
      anio: curso?.anio_cursada ?? null,
      recursadas: recursadas.sort((x, y) => x.nombre.localeCompare(y.nombre)),
      adeudadas: adeudadas.sort((x, y) => x.nombre.localeCompare(y.nombre)),
      anioCompleto,
    })
  }

  // Stats sobre el universo completo (antes de filtros de UI)
  const totalRecursantes = recursantes.length
  const totalMateriasRecursadas = recursantes.reduce((s, r) => s + r.recursadas.length, 0)
  const totalAnioCompleto = recursantes.filter((r) => r.anioCompleto).length

  const materiaCount = new Map<string, { nombre: string; cantidad: number }>()
  for (const r of recursantes) {
    for (const m of r.recursadas) {
      const acc = materiaCount.get(m.materia_id) ?? { nombre: m.nombre, cantidad: 0 }
      acc.cantidad++
      materiaCount.set(m.materia_id, acc)
    }
  }
  const materiasMasRecursadas = [...materiaCount.entries()]
    .map(([materia_id, v]) => ({ materia_id, nombre: v.nombre, cantidad: v.cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 10)

  const cursoCount = new Map<string, { anio: number; cantidad: number }>()
  for (const r of recursantes) {
    const acc = cursoCount.get(r.curso_label) ?? { anio: r.anio ?? 0, cantidad: 0 }
    acc.cantidad++
    cursoCount.set(r.curso_label, acc)
  }
  const porCurso = [...cursoCount.entries()]
    .map(([label, v]) => ({ label, anio: v.anio, cantidad: v.cantidad }))
    .sort((a, b) => a.anio - b.anio || a.label.localeCompare(b.label))

  // Filtros de UI (no afectan las stats globales de arriba)
  if (filtros.cursoId) {
    const cursoSel = inscripciones.find((i) => i.curso_id === filtros.cursoId)?.cursos
    if (cursoSel) {
      const label = `${cursoSel.anio_cursada}° ${cursoSel.division}${cursoSel.turno ? ` (${cursoSel.turno})` : ""}`
      recursantes = recursantes.filter((r) => r.curso_label === label)
    } else {
      recursantes = []
    }
  }
  if (filtros.busqueda) {
    const q = filtros.busqueda.toLowerCase()
    recursantes = recursantes.filter(
      (r) =>
        r.apellido.toLowerCase().includes(q) ||
        r.nombre.toLowerCase().includes(q) ||
        (r.dni ?? "").includes(q),
    )
  }

  recursantes.sort(
    (a, b) =>
      Number(b.anioCompleto) - Number(a.anioCompleto) ||
      b.recursadas.length - a.recursadas.length ||
      a.apellido.localeCompare(b.apellido),
  )

  return {
    recursantes,
    totalRecursantes,
    totalAnioCompleto,
    totalMateriasRecursadas,
    materiasMasRecursadas,
    porCurso,
  }
}

async function safe<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn()
  } catch {
    return []
  }
}
