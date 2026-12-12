import { createClient } from "@/lib/supabase/server"
import { hoyISO } from "@/lib/utils"
import type { CicloLectivo, Curso } from "@/lib/queries/academico"

// ────────────────────────────────────────────────────────────────────────
// Nómina del ciclo + matrícula.
//
//   · Matrícula inicial = inscriptos del ciclo − los que ingresaron durante
//     el año (evento "Alta…" en la trayectoria, sin baja previa).
//   · Matrícula actual  = inscriptos activos (las bajas por pase/abandono
//     salen solas, porque la baja pone alumnos.activo = false).
//   · Matrícula final   = la actual, congelada al cerrar el ciclo.
// ────────────────────────────────────────────────────────────────────────

export interface AlumnoNomina {
  id: string
  nombre: string
  apellido: string
  dni: string | null
  legajo: string | null
  activo: boolean
  estado: string
  residente: boolean
  recursante: boolean
  ingresoEnAnio: boolean
}

export interface Matricula {
  inicial: number
  actual: number
  final: number | null
  altas: number
  bajas: number
  residentes: number
  noResidentes: number
}

export interface CursoNomina extends Curso {
  alumnos: AlumnoNomina[]
  matricula: Matricula
}

export interface Nomina {
  cursos: CursoNomina[]
  matricula: Matricula
  cicloCerrado: boolean
}

function calcMatricula(alumnos: AlumnoNomina[], cicloCerrado: boolean): Matricula {
  const activos = alumnos.filter((a) => a.activo)
  const altas = alumnos.filter((a) => a.ingresoEnAnio).length
  const residentes = activos.filter((a) => a.residente).length
  return {
    inicial: alumnos.length - altas,
    actual: activos.length,
    final: cicloCerrado ? activos.length : null,
    altas,
    bajas: alumnos.length - activos.length,
    residentes,
    noResidentes: activos.length - residentes,
  }
}

export async function getNomina(escuelaId: string, ciclo: CicloLectivo, cursos: Curso[]): Promise<Nomina> {
  const supabase = await createClient()

  const [{ data: insc }, { data: eventos }] = await Promise.all([
    supabase
      .from("inscripciones")
      .select("curso_id, condicion, alumnos(id, nombre, apellido, dni, legajo, activo, estado, residente, condicion_academica)")
      .eq("ciclo_lectivo_id", ciclo.id),
    supabase
      .from("alumnos_eventos")
      .select("alumno_id, titulo, fecha")
      .eq("escuela_id", escuelaId)
      .eq("tipo", "movimiento")
      .gte("fecha", ciclo.fecha_inicio ?? `${ciclo.anio}-01-01`)
      .order("fecha"),
  ])

  // Ingresó durante el año = su primer movimiento del ciclo es un alta
  // (si primero tuvo baja y después alta, es una reactivación: ya estaba en la inicial).
  const primerMov = new Map<string, string>()
  for (const e of (eventos ?? []) as { alumno_id: string; titulo: string }[]) {
    if (!primerMov.has(e.alumno_id)) primerMov.set(e.alumno_id, e.titulo)
  }

  type Row = {
    curso_id: string
    condicion: string | null
    alumnos: {
      id: string; nombre: string; apellido: string; dni: string | null; legajo: string | null
      activo: boolean; estado: string | null; residente: boolean | null; condicion_academica: string | null
    } | null
  }
  const porCurso = new Map<string, AlumnoNomina[]>()
  for (const r of (insc ?? []) as unknown as Row[]) {
    const a = r.alumnos
    if (!a) continue
    const arr = porCurso.get(r.curso_id) ?? []
    arr.push({
      id: a.id,
      nombre: a.nombre,
      apellido: a.apellido,
      dni: a.dni,
      legajo: a.legajo,
      activo: a.activo !== false,
      estado: a.estado ?? (a.activo === false ? "baja" : "activo"),
      residente: a.residente === true,
      recursante: a.condicion_academica === "recursante" || r.condicion === "recursante",
      ingresoEnAnio: (primerMov.get(a.id) ?? "").startsWith("Alta"),
    })
    porCurso.set(r.curso_id, arr)
  }

  const cicloCerrado = !!ciclo.fecha_fin && hoyISO() > ciclo.fecha_fin
  const cursosNomina: CursoNomina[] = cursos.map((c) => {
    const alumnos = (porCurso.get(c.id) ?? []).sort(
      (x, y) => Number(y.activo) - Number(x.activo) || x.apellido.localeCompare(y.apellido) || x.nombre.localeCompare(y.nombre),
    )
    return { ...c, alumnos, matricula: calcMatricula(alumnos, cicloCerrado) }
  })

  return {
    cursos: cursosNomina,
    matricula: calcMatricula(cursosNomina.flatMap((c) => c.alumnos), cicloCerrado),
    cicloCerrado,
  }
}
