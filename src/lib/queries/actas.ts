import { createClient } from "@/lib/supabase/server"

export interface ActaRow {
  id: string
  ciclo_lectivo_id: string | null
  tipo: string
  libro: string | null
  folio: string | null
  foja: string | null
  numero: string | null
  fecha: string
  hora_inicio: string | null
  hora_fin: string | null
  lugar: string | null
  participantes_texto: string | null
  docentes_ids: string[] | null
  alumnos_ids: string[] | null
  curso_id: string | null
  materia_id: string | null
  entorno_id: string | null
  cuerpo_texto: string | null
  firmas_json: Record<string, unknown> | null
  adjuntos_urls: string[] | null
  creada_por: string | null
  created_at: string
}

export interface ActaListItem extends ActaRow {
  cursos: { anio_cursada: number; division: string } | null
  materias: { nombre: string } | null
  entornos: { nombre: string; tipo: string } | null
  creador: { nombre: string; apellido: string } | null
}

export async function getActas(
  escuelaId: string,
  opts: { tipo?: string; alumnoId?: string; cursoId?: string; q?: string; limit?: number } = {}
): Promise<ActaListItem[]> {
  const supabase = await createClient()
  let q = supabase
    .from("actas")
    .select(`
      id, ciclo_lectivo_id, tipo, libro, folio, foja, numero, fecha,
      hora_inicio, hora_fin, lugar, participantes_texto,
      docentes_ids, alumnos_ids, curso_id, materia_id, entorno_id,
      cuerpo_texto, firmas_json, adjuntos_urls, creada_por, created_at,
      cursos(anio_cursada, division),
      materias(nombre),
      entornos(nombre, tipo),
      creador:profiles!creada_por(nombre, apellido)
    `)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 200)

  if (opts.tipo) q = q.eq("tipo", opts.tipo)
  if (opts.cursoId) q = q.eq("curso_id", opts.cursoId)
  if (opts.alumnoId) q = q.contains("alumnos_ids", [opts.alumnoId])

  const { data } = await q
  return (data ?? []) as unknown as ActaListItem[]
}

export async function getActaById(actaId: string): Promise<ActaListItem | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("actas")
    .select(`
      id, ciclo_lectivo_id, tipo, libro, folio, foja, numero, fecha,
      hora_inicio, hora_fin, lugar, participantes_texto,
      docentes_ids, alumnos_ids, curso_id, materia_id, entorno_id,
      cuerpo_texto, firmas_json, adjuntos_urls, creada_por, created_at,
      cursos(anio_cursada, division),
      materias(nombre),
      entornos(nombre, tipo),
      creador:profiles!creada_por(nombre, apellido)
    `)
    .eq("id", actaId)
    .single()
  return data as unknown as ActaListItem | null
}

// Numeración sugerida para la próxima acta del cuaderno: mismo libro,
// folio y número siguientes a la última acta cargada (si eran numéricos).
export async function getNumeracionSugerida(escuelaId: string): Promise<{ libro?: string; folio?: string; numero?: string }> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("actas")
    .select("libro, folio, numero")
    .eq("escuela_id", escuelaId)
    .or("libro.not.is.null,folio.not.is.null,numero.not.is.null")
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
  const u = data?.[0] as { libro: string | null; folio: string | null; numero: string | null } | undefined
  if (!u) return {}
  const siguiente = (v: string | null) => (v && /^\d+$/.test(v.trim()) ? String(Number(v) + 1) : undefined)
  return { libro: u.libro ?? undefined, folio: siguiente(u.folio), numero: siguiente(u.numero) }
}
