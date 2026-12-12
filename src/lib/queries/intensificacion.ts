import { createClient } from "@/lib/supabase/server"
import type { Resultado } from "@/lib/intensificacion-config"

export interface IntensificacionRow {
  id: string
  alumno_id: string
  alumno_nombre: string
  alumno_apellido: string
  dni: string | null
  curso_id: string | null
  curso_label: string
  anio: number | null
  materia_id: string
  materia_nombre: string
  instancia: string
  docente_nombre: string | null
  fecha: string | null
  resultado: Resultado
  nota: number | null
  observaciones: string | null
}

export interface IntensificacionStats {
  totalRegistros: number
  alumnosIntensificando: number
  pendientes: number
  aprobadas: number
  materiasMas: { materia_id: string; nombre: string; cantidad: number }[]
  porCurso: { label: string; anio: number; cantidad: number }[]
}

export interface IntensificacionData {
  registros: IntensificacionRow[]
  stats: IntensificacionStats
}

export interface IntensificacionFiltros {
  instancia?: string
  cursoId?: string
  resultado?: string
  busqueda?: string
}

const EMPTY: IntensificacionData = {
  registros: [],
  stats: { totalRegistros: 0, alumnosIntensificando: 0, pendientes: 0, aprobadas: 0, materiasMas: [], porCurso: [] },
}

export async function getIntensificaciones(
  escuelaId: string,
  cicloId: string,
  filtros: IntensificacionFiltros = {},
): Promise<IntensificacionData> {
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from("intensificaciones")
      .select(`
        id, alumno_id, materia_id, curso_id, instancia, fecha, resultado, nota, observaciones,
        alumnos(nombre, apellido, dni),
        materias(nombre),
        cursos(anio_cursada, division, turno),
        docente:profiles!docente_id(nombre, apellido)
      `)
      .eq("escuela_id", escuelaId)
      .eq("ciclo_lectivo_id", cicloId)
      .order("created_at", { ascending: false })

    const rows = ((data ?? []) as unknown as {
      id: string; alumno_id: string; materia_id: string; curso_id: string | null
      instancia: string; fecha: string | null; resultado: Resultado; nota: number | null; observaciones: string | null
      alumnos: { nombre: string; apellido: string; dni: string | null } | null
      materias: { nombre: string } | null
      cursos: { anio_cursada: number; division: string; turno: string | null } | null
      docente: { nombre: string; apellido: string } | null
    }[]).map((r) => ({
      id: r.id,
      alumno_id: r.alumno_id,
      alumno_nombre: r.alumnos?.nombre ?? "—",
      alumno_apellido: r.alumnos?.apellido ?? "",
      dni: r.alumnos?.dni ?? null,
      curso_id: r.curso_id,
      curso_label: r.cursos ? `${r.cursos.anio_cursada}° ${r.cursos.division}${r.cursos.turno ? ` (${r.cursos.turno})` : ""}` : "—",
      anio: r.cursos?.anio_cursada ?? null,
      materia_id: r.materia_id,
      materia_nombre: r.materias?.nombre ?? "—",
      instancia: r.instancia,
      docente_nombre: r.docente ? `${r.docente.apellido}, ${r.docente.nombre}` : null,
      fecha: r.fecha,
      resultado: r.resultado,
      nota: r.nota,
      observaciones: r.observaciones,
    })) as IntensificacionRow[]

    // Stats sobre el universo completo
    const stats: IntensificacionStats = {
      totalRegistros: rows.length,
      alumnosIntensificando: new Set(rows.map((r) => r.alumno_id)).size,
      pendientes: rows.filter((r) => r.resultado === "pendiente").length,
      aprobadas: rows.filter((r) => r.resultado === "aprobada").length,
      materiasMas: rankMaterias(rows),
      porCurso: rankCursos(rows),
    }

    // Filtros de UI
    let registros = rows
    if (filtros.instancia) registros = registros.filter((r) => r.instancia === filtros.instancia)
    if (filtros.resultado) registros = registros.filter((r) => r.resultado === filtros.resultado)
    if (filtros.cursoId) registros = registros.filter((r) => r.curso_id === filtros.cursoId)
    if (filtros.busqueda) {
      const q = filtros.busqueda.toLowerCase()
      registros = registros.filter(
        (r) => r.alumno_apellido.toLowerCase().includes(q) || r.alumno_nombre.toLowerCase().includes(q) || (r.dni ?? "").includes(q),
      )
    }

    registros.sort((a, b) => a.alumno_apellido.localeCompare(b.alumno_apellido) || a.materia_nombre.localeCompare(b.materia_nombre))

    return { registros, stats }
  } catch {
    return EMPTY
  }
}

function rankMaterias(rows: IntensificacionRow[]) {
  const m = new Map<string, { nombre: string; cantidad: number }>()
  for (const r of rows) {
    const acc = m.get(r.materia_id) ?? { nombre: r.materia_nombre, cantidad: 0 }
    acc.cantidad++
    m.set(r.materia_id, acc)
  }
  return [...m.entries()].map(([materia_id, v]) => ({ materia_id, nombre: v.nombre, cantidad: v.cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad).slice(0, 10)
}

function rankCursos(rows: IntensificacionRow[]) {
  const m = new Map<string, { anio: number; cantidad: number }>()
  for (const r of rows) {
    const acc = m.get(r.curso_label) ?? { anio: r.anio ?? 0, cantidad: 0 }
    acc.cantidad++
    m.set(r.curso_label, acc)
  }
  return [...m.entries()].map(([label, v]) => ({ label, anio: v.anio, cantidad: v.cantidad }))
    .sort((a, b) => a.anio - b.anio || a.label.localeCompare(b.label))
}
