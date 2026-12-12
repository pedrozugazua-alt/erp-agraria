import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import { INSTANCIAS_AVANCE } from "@/lib/notas-avance-config"

export interface DocenteCarga {
  docente_id: string
  docente: string
  count: number
  detalle: string[] // "3° 1 · Matemática · 1er Avance"
}

export interface DocenteDesaprobados {
  docente_id: string
  docente: string
  total: number
  materias: string[]
}

export interface IntegracionItem {
  titulo: string
  autor: string
  entorno: string | null
  fecha: string | null
}

export interface DashboardDirectivo {
  instanciasAbiertas: string[]
  cargaPendiente: DocenteCarga[]
  totalCargaPendiente: number
  sinAsignacion: boolean // no hay asignaciones cargadas → no se puede medir
  docentesDesaprobados: DocenteDesaprobados[]
  integraciones: IntegracionItem[]
  totalIntegraciones: number
}

const EMPTY: DashboardDirectivo = {
  instanciasAbiertas: [], cargaPendiente: [], totalCargaPendiente: 0,
  sinAsignacion: true, docentesDesaprobados: [], integraciones: [], totalIntegraciones: 0,
}

type Asignacion = {
  docente_id: string
  curso_id: string
  materia_id: string
  profiles: { nombre: string; apellido: string } | null
  cursos: { anio_cursada: number; division: string } | null
  materias: { nombre: string } | null
}

export async function getDashboardDirectivo(escuelaId: string, cicloId: string): Promise<DashboardDirectivo> {
  const sb = await createClient()

  // ── Asignaciones docente↔materia↔curso (base de todo el cruce) ──
  const { data: asigData } = await sb
    .from("asignacion_docentes")
    .select("docente_id, curso_id, materia_id, profiles!docente_id(nombre, apellido), cursos(anio_cursada, division), materias(nombre)")
    .eq("escuela_id", escuelaId)
    .eq("ciclo_lectivo_id", cicloId)
  const asignaciones = (asigData ?? []) as unknown as Asignacion[]
  if (!asignaciones.length) return EMPTY

  const nombreDocente = (a: Asignacion) => a.profiles ? `${a.profiles.apellido}, ${a.profiles.nombre}` : "—"
  const labelCurso = (a: Asignacion) => a.cursos ? `${a.cursos.anio_cursada}° ${a.cursos.division}` : "—"
  const cursoMateriaDocente = new Map<string, Asignacion>() // `${curso}_${materia}` -> asignación (para desaprobados)
  for (const a of asignaciones) cursoMateriaDocente.set(`${a.curso_id}_${a.materia_id}`, a)

  // ── Ventanas abiertas (qué instancia se está cargando hoy) ──
  const { data: venData } = await sb
    .from("ventanas_carga").select("tipo, clave, abierta")
    .eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId).eq("abierta", true)
  const avancesAbiertos = new Set<string>()
  const cuatriAbiertos = new Set<string>()
  for (const v of (venData ?? []) as { tipo: string; clave: string }[]) {
    if (v.tipo === "avance") avancesAbiertos.add(v.clave)
    else if (v.tipo === "cuatrimestre") cuatriAbiertos.add(v.clave)
  }

  // Labels de las instancias abiertas
  const instanciasAbiertas: string[] = []
  const avanceLabel: Record<string, string> = {}
  for (const inst of INSTANCIAS_AVANCE) if (avancesAbiertos.has(inst.id)) { instanciasAbiertas.push(inst.label); avanceLabel[inst.id] = inst.label }
  const periodoLabel: Record<string, string> = {}
  if (cuatriAbiertos.size) {
    const { data: per } = await sb.from("periodos_evaluacion").select("id, nombre").in("id", [...cuatriAbiertos])
    for (const p of (per ?? []) as { id: string; nombre: string }[]) { periodoLabel[p.id] = p.nombre; instanciasAbiertas.push(p.nombre) }
  }

  // ── Carga pendiente: qué asignación no tiene nota en la instancia abierta ──
  const cargaPorDocente = new Map<string, DocenteCarga>()
  const bumpCarga = (a: Asignacion, detalle: string) => {
    let d = cargaPorDocente.get(a.docente_id)
    if (!d) { d = { docente_id: a.docente_id, docente: nombreDocente(a), count: 0, detalle: [] }; cargaPorDocente.set(a.docente_id, d) }
    d.count++
    if (d.detalle.length < 6) d.detalle.push(detalle)
  }

  if (avancesAbiertos.size) {
    const na = await fetchAll<{ curso_id: string; materia_id: string; instancia: string }>((d, h) => sb.from("notas_avance").select("curso_id, materia_id, instancia").eq("ciclo_lectivo_id", cicloId).range(d, h))
    const cargados = new Set(na.map((r: { curso_id: string; materia_id: string; instancia: string }) => `${r.curso_id}_${r.materia_id}_${r.instancia}`))
    for (const a of asignaciones) for (const inst of avancesAbiertos) {
      if (!cargados.has(`${a.curso_id}_${a.materia_id}_${inst}`)) bumpCarga(a, `${labelCurso(a)} · ${a.materias?.nombre ?? "—"} · ${avanceLabel[inst]}`)
    }
  }
  if (cuatriAbiertos.size) {
    const cal = await fetchAll<{ curso_id: string; materia_id: string; periodo_id: string }>((d, h) => sb.from("calificaciones").select("curso_id, materia_id, periodo_id").eq("ciclo_lectivo_id", cicloId).range(d, h))
    const cargados = new Set(cal.map((r: { curso_id: string; materia_id: string; periodo_id: string }) => `${r.curso_id}_${r.materia_id}_${r.periodo_id}`))
    for (const a of asignaciones) for (const per of cuatriAbiertos) {
      if (!cargados.has(`${a.curso_id}_${a.materia_id}_${per}`)) bumpCarga(a, `${labelCurso(a)} · ${a.materias?.nombre ?? "—"} · ${periodoLabel[per]}`)
    }
  }
  const cargaPendiente = [...cargaPorDocente.values()].sort((x, y) => y.count - x.count)
  const totalCargaPendiente = cargaPendiente.reduce((s, d) => s + d.count, 0)

  // ── Docentes con más desaprobados (calificaciones < 7) ──
  const desaprobadosPorDocente = new Map<string, { a: Asignacion; alumnos: Set<string>; materias: Set<string> }>()
  const notas = await fetchAll((d, h) => sb.from("calificaciones").select("curso_id, materia_id, alumno_id, nota").eq("ciclo_lectivo_id", cicloId).lt("nota", 7).range(d, h))
  for (const n of notas as { curso_id: string; materia_id: string; alumno_id: string; nota: number }[]) {
    const a = cursoMateriaDocente.get(`${n.curso_id}_${n.materia_id}`)
    if (!a) continue
    let d = desaprobadosPorDocente.get(a.docente_id)
    if (!d) { d = { a, alumnos: new Set(), materias: new Set() }; desaprobadosPorDocente.set(a.docente_id, d) }
    d.alumnos.add(`${n.alumno_id}_${n.materia_id}`)
    if (a.materias?.nombre) d.materias.add(a.materias.nombre)
  }
  const docentesDesaprobados = [...desaprobadosPorDocente.values()]
    .map((d) => ({ docente_id: d.a.docente_id, docente: nombreDocente(d.a), total: d.alumnos.size, materias: [...d.materias] }))
    .sort((x, y) => y.total - x.total)

  // ── Integraciones curriculares (quién y cuándo) ──
  const { data: intData } = await sb
    .from("integraciones_curriculares")
    .select("titulo, fecha_inicio, created_at, profiles!creado_por(nombre, apellido), entornos(nombre)")
    .eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId)
    .order("created_at", { ascending: false })
  const intRows = (intData ?? []) as unknown as {
    titulo: string; fecha_inicio: string | null; created_at: string
    profiles: { nombre: string; apellido: string } | null; entornos: { nombre: string } | null
  }[]
  const integraciones: IntegracionItem[] = intRows.slice(0, 8).map((i) => ({
    titulo: i.titulo,
    autor: i.profiles ? `${i.profiles.apellido}, ${i.profiles.nombre}` : "—",
    entorno: i.entornos?.nombre ?? null,
    fecha: i.fecha_inicio ?? i.created_at?.slice(0, 10) ?? null,
  }))

  return {
    instanciasAbiertas,
    cargaPendiente,
    totalCargaPendiente,
    sinAsignacion: false,
    docentesDesaprobados,
    integraciones,
    totalIntegraciones: intRows.length,
  }
}
