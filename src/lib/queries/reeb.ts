import { createClient } from "@/lib/supabase/server"
import type { EstadoCaso, TipoSeguimiento } from "@/lib/reeb-config"

export interface ReebSeguimiento {
  id: string
  fecha: string
  tipo: TipoSeguimiento
  descripcion: string
  autor: string | null
}

export interface ReebCaso {
  id: string
  materia_id: string | null
  materia_nombre: string | null
  docente_id: string | null
  docente_nombre: string | null
  curso_label: string | null
  motivo: string | null
  pct_desaprobacion: number | null
  estado: EstadoCaso
  created_at: string
  seguimientos: ReebSeguimiento[]
}

export interface ReebData {
  casos: ReebCaso[]
  abiertos: number
  enSeguimiento: number
  cerrados: number
  /** claves materia/docente ya marcados, para no sugerirlos de nuevo */
  materiasMarcadas: Set<string>
  docentesMarcados: Set<string>
}

const EMPTY: ReebData = {
  casos: [], abiertos: 0, enSeguimiento: 0, cerrados: 0,
  materiasMarcadas: new Set(), docentesMarcados: new Set(),
}

export async function getReeb(escuelaId: string, cicloId: string): Promise<ReebData> {
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from("reeb_casos")
      .select(`
        id, materia_id, docente_id, motivo, pct_desaprobacion, estado, created_at,
        materias(nombre),
        docente:profiles!docente_id(nombre, apellido),
        cursos(anio_cursada, division, turno),
        reeb_seguimientos(id, fecha, tipo, descripcion, autor:profiles!registrado_por(nombre, apellido))
      `)
      .eq("escuela_id", escuelaId)
      .eq("ciclo_lectivo_id", cicloId)
      .order("created_at", { ascending: false })

    const casos = ((data ?? []) as unknown as {
      id: string; materia_id: string | null; docente_id: string | null
      motivo: string | null; pct_desaprobacion: number | null; estado: EstadoCaso; created_at: string
      materias: { nombre: string } | null
      docente: { nombre: string; apellido: string } | null
      cursos: { anio_cursada: number; division: string; turno: string | null } | null
      reeb_seguimientos: {
        id: string; fecha: string; tipo: TipoSeguimiento; descripcion: string
        autor: { nombre: string; apellido: string } | null
      }[]
    }[]).map((c) => ({
      id: c.id,
      materia_id: c.materia_id,
      materia_nombre: c.materias?.nombre ?? null,
      docente_id: c.docente_id,
      docente_nombre: c.docente ? `${c.docente.apellido}, ${c.docente.nombre}` : null,
      curso_label: c.cursos ? `${c.cursos.anio_cursada}° ${c.cursos.division}${c.cursos.turno ? ` (${c.cursos.turno})` : ""}` : null,
      motivo: c.motivo,
      pct_desaprobacion: c.pct_desaprobacion,
      estado: c.estado,
      created_at: c.created_at,
      seguimientos: (c.reeb_seguimientos ?? [])
        .map((s) => ({
          id: s.id, fecha: s.fecha, tipo: s.tipo, descripcion: s.descripcion,
          autor: s.autor ? `${s.autor.apellido}, ${s.autor.nombre}` : null,
        }))
        .sort((a, b) => (a.fecha < b.fecha ? 1 : -1)),
    })) as ReebCaso[]

    return {
      casos,
      abiertos: casos.filter((c) => c.estado === "abierto").length,
      enSeguimiento: casos.filter((c) => c.estado === "en_seguimiento").length,
      cerrados: casos.filter((c) => c.estado === "cerrado").length,
      materiasMarcadas: new Set(casos.filter((c) => c.materia_id && c.estado !== "cerrado").map((c) => c.materia_id!)),
      docentesMarcados: new Set(casos.filter((c) => c.docente_id && c.estado !== "cerrado").map((c) => c.docente_id!)),
    }
  } catch {
    return EMPTY
  }
}
