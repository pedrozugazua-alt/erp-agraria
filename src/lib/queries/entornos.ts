import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { fetchAll } from "@/lib/supabase/fetch-all"
import type { EntornoTipo, MovimientoTipo, UnidadMedida } from "@/types/database"
import { AlumnoLink } from "@/components/academico/alumno-link"

export interface EntornoConDetalle {
  id: string
  nombre: string
  tipo: EntornoTipo
  descripcion: string | null
  hectareas: number | null
  activo: boolean
  responsables: {
    id: string
    rol: string
    profiles: { nombre: string; apellido: string } | null
  }[]
  _stock_count: number
  _movimientos_mes: number
}

export interface EntornoConfig {
  agricultura?: {
    cultivos: string[]
    sistema_riego: string
    superficie_cultivada_ha: number
  }
  porcinos?: {
    razas: string[]
    cantidad_animales: number
    sistema_confinamiento: string
  }
  tambo?: {
    razas: string[]
    cantidad_animales: number
    sistema_ordena: string
    litros_dia_promedio: number
  }
  avicola?: {
    especie: string
    cantidad_aves: number
    sistema_produccion: string
  }
  apicola?: {
    cantidad_colmenas: number
    tipo_colmena: string
    ubicacion: string
  }
  huerta?: {
    superficie_m2: number
    sistema_produccion: string
    cultivos: string[]
  }
}

export interface EntornoListItem {
  id: string
  nombre: string
  tipo: EntornoTipo
  descripcion: string | null
  hectareas: number | null
  activo: boolean
  entorno_responsables: {
    id: string
    rol: string
    profiles: { nombre: string; apellido: string } | null
  }[]
}

export async function getEntornos(escuelaId: string): Promise<EntornoListItem[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("entornos")
    .select(`id, nombre, tipo, descripcion, hectareas, activo`)
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("tipo")

  if (error) throw error
  const entornos = (data ?? []) as Omit<EntornoListItem, "entorno_responsables">[]
  if (entornos.length === 0) return []

  // Los responsables + sus nombres se leen con admin: `entorno_responsables` no tiene
  // policy de SELECT y `profiles` solo deja ver el perfil propio (RLS), por lo que el
  // embed con la sesión del usuario volvía vacío. Scopeado por los entornos de la escuela.
  const responsablesPorEntorno = await getResponsablesPorEntorno(entornos.map((e) => e.id))

  return entornos.map((e) => ({
    ...e,
    entorno_responsables: responsablesPorEntorno.get(e.id) ?? [],
  }))
}

type ResponsableConPerfil = EntornoListItem["entorno_responsables"][number]

/** Responsables (con nombre) por entorno, vía admin (bypassa RLS de entorno_responsables/profiles). */
async function getResponsablesPorEntorno(entornoIds: string[]): Promise<Map<string, ResponsableConPerfil[]>> {
  const map = new Map<string, ResponsableConPerfil[]>()
  if (entornoIds.length === 0) return map

  const admin = createAdminClient()
  const { data } = await admin
    .from("entorno_responsables")
    .select(`id, rol, entorno_id, profiles(nombre, apellido)`)
    .in("entorno_id", entornoIds)

  for (const r of (data ?? []) as unknown as (ResponsableConPerfil & { entorno_id: string })[]) {
    const list = map.get(r.entorno_id) ?? []
    list.push({ id: r.id, rol: r.rol, profiles: r.profiles })
    map.set(r.entorno_id, list)
  }
  return map
}

export interface EntornoKpi {
  movimientos_mes: number
  ultima_actividad: string | null
  /** Movimientos por semana en las últimas 6 semanas (sparkline real, no inventado) */
  semanas: number[]
}

const SEMANAS_SPARK = 6

export async function getEntornosKpis(escuelaId: string): Promise<Map<string, EntornoKpi>> {
  const supabase = await createClient()

  const inicioMes = new Date()
  inicioMes.setHours(0, 0, 0, 0)
  inicioMes.setDate(1)
  const inicioMesStr = inicioMes.toISOString().split("T")[0]

  // Ventana del sparkline: últimas 6 semanas
  const ventana = new Date()
  ventana.setHours(0, 0, 0, 0)
  ventana.setDate(ventana.getDate() - SEMANAS_SPARK * 7)

  const ventanaMs = ventana.getTime()

  // La actividad real no está solo en `movimientos`: cada entorno carga sus
  // planillas en tablas propias (ordeñe, postura, salidas, labores…). Se suman
  // todas para que la tarjeta no diga "nunca" con el tambo cargado al día.
  const haceUnAnio = new Date()
  haceUnAnio.setFullYear(haceUnAnio.getFullYear() - 1)
  const anioStr = haceUnAnio.toISOString().split("T")[0]

  const eventos: { entorno: string; fecha: string }[] = []
  const push = (entorno: string | null | undefined, fecha: string | null | undefined) => {
    if (entorno && fecha) eventos.push({ entorno, fecha: fecha.slice(0, 10) })
  }

  const { data: movs } = await supabase
    .from("movimientos")
    .select("entorno_origen, entorno_destino, fecha")
    .eq("escuela_id", escuelaId)
    .gte("fecha", anioStr)
  for (const m of (movs ?? []) as { entorno_origen: string | null; entorno_destino: string | null; fecha: string }[]) {
    push(m.entorno_origen, m.fecha)
    if (m.entorno_destino !== m.entorno_origen) push(m.entorno_destino, m.fecha)
  }

  const FUENTES: [string, string][] = [
    ["tambo_produccion", "fecha"], ["tambo_sanidad", "fecha"],
    ["postura_produccion", "fecha"], ["postura_alimentacion", "fecha"],
    ["parrillero_alimentacion", "fecha"], ["parrillero_lotes", "fecha_ingreso"],
    ["porcinos_alimentacion", "fecha"], ["porcinos_sanidad", "fecha"],
    ["agricola_labores", "fecha"], ["agricola_campanas", "fecha_siembra"],
    ["huerta_cultivos", "fecha_siembra"], ["industria_elaboraciones", "fecha"],
    ["distribuciones", "fecha"],
  ]
  const [porFuente, lotesParr] = await Promise.all([
    Promise.all(FUENTES.map(([t, col]) =>
      fetchAll<Record<string, string>>((d, h) =>
        supabase.from(t).select(`entorno_id, ${col}`).eq("escuela_id", escuelaId).gte(col, anioStr).range(d, h)
      ).then((rows) => rows.map((r) => ({ entorno: r.entorno_id, fecha: r[col] }))).catch(() => [])
    )),
    supabase.from("parrillero_lotes").select("id, entorno_id").eq("escuela_id", escuelaId),
  ])
  for (const rows of porFuente) for (const r of rows) push(r.entorno, r.fecha)

  // Parrilleros: mortalidad/pesadas/faenas cuelgan del lote, no del entorno.
  const loteEntorno = new Map(((lotesParr.data ?? []) as { id: string; entorno_id: string }[]).map((l) => [l.id, l.entorno_id]))
  if (loteEntorno.size) {
    const porLote = await Promise.all(([["parrillero_mortalidad", "fecha"], ["parrillero_pesadas", "fecha"], ["parrillero_faenas", "fecha_faena"]] as const).map(([t, col]) =>
      fetchAll<Record<string, string>>((d, h) =>
        supabase.from(t).select(`lote_id, ${col}`).in("lote_id", [...loteEntorno.keys()]).gte(col, anioStr).range(d, h)
      ).then((rows) => rows.map((r) => ({ entorno: loteEntorno.get(r.lote_id), fecha: r[col] }))).catch(() => [])
    ))
    for (const rows of porLote) for (const r of rows) push(r.entorno, r.fecha)
  }

  const result = new Map<string, EntornoKpi>()
  for (const e of eventos) {
    const idx = Math.floor((new Date(e.fecha + "T12:00:00Z").getTime() - ventanaMs) / (7 * 86_400_000))
    const prev = result.get(e.entorno) ?? { movimientos_mes: 0, ultima_actividad: null, semanas: new Array(SEMANAS_SPARK).fill(0) }
    if (e.fecha >= inicioMesStr) prev.movimientos_mes += 1
    if (idx >= 0 && idx < SEMANAS_SPARK) prev.semanas[idx] += 1
    if (!prev.ultima_actividad || e.fecha > prev.ultima_actividad) prev.ultima_actividad = e.fecha
    result.set(e.entorno, prev)
  }
  return result
}

export interface EntornoDetalle {
  id: string
  nombre: string
  tipo: import("@/types/database").EntornoTipo
  descripcion: string | null
  hectareas: number | null
  activo: boolean
  escuela_id: string
  entorno_responsables: {
    id: string
    rol: string
    profiles: { nombre: string; apellido: string } | null
  }[]
  entorno_config: { config: EntornoConfig } | null
}

export async function getEntorno(id: string): Promise<EntornoDetalle | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("entornos")
    .select(`
      id, nombre, tipo, descripcion, hectareas, activo, escuela_id,
      entorno_config(config)
    `)
    .eq("id", id)
    .single()

  if (error) throw error
  const responsablesPorEntorno = await getResponsablesPorEntorno([id])
  return {
    ...(data as unknown as Omit<EntornoDetalle, "entorno_responsables">),
    entorno_responsables: responsablesPorEntorno.get(id) ?? [],
  }
}

export interface MovimientoRow {
  id: string
  tipo: MovimientoTipo
  cantidad: number
  unidad_medida: UnidadMedida
  fecha: string
  observaciones: string | null
  destino_especial: string | null
  productos: { nombre: string } | null
  recursos: { id: string; nombre: string } | null
  lotes: { codigo: string } | null
  entorno_origen_rel: { id: string; nombre: string; tipo: EntornoTipo } | null
  entorno_destino_rel: { id: string; nombre: string; tipo: EntornoTipo } | null
  alumnos: { nombre: string; apellido: string } | null
  registrador: { nombre: string; apellido: string } | null
}

export interface RecursoItem {
  id: string
  nombre: string
  tipo: string | null
  cantidad: number
  entorno_id: string | null
}

export interface StockRow {
  id: string
  cantidad: number
  updated_at: string
  productos: { id: string; nombre: string; unidad_medida: UnidadMedida } | null
  entornos: { id: string; nombre: string; tipo: EntornoTipo } | null
}

export interface LoteRow {
  id: string
  codigo: string
  descripcion: string | null
  fecha_inicio: string | null
  fecha_fin: string | null
  activo: boolean
  geojson: object | null
  productos: { nombre: string; unidad_medida: UnidadMedida } | null
  entornos: { id: string; nombre: string; tipo: EntornoTipo } | null
}

export async function getMovimientos(
  escuelaId: string,
  opts: { entornoId?: string; tipo?: string; limit?: number } = {}
): Promise<MovimientoRow[]> {
  const supabase = await createClient()

  let query = supabase
    .from("movimientos")
    .select(`
      id, tipo, cantidad, unidad_medida, fecha, observaciones, destino_especial,
      productos(nombre),
      recursos(id, nombre),
      lotes(codigo),
      entorno_origen_rel:entornos!entorno_origen(id, nombre, tipo),
      entorno_destino_rel:entornos!entorno_destino(id, nombre, tipo),
      alumnos(id, nombre, apellido),
      registrador:profiles!registrado_por(nombre, apellido)
    `)
    .eq("escuela_id", escuelaId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 50)

  if (opts.entornoId) {
    query = query.or(`entorno_origen.eq.${opts.entornoId},entorno_destino.eq.${opts.entornoId}`)
  }
  if (opts.tipo) {
    query = query.eq("tipo", opts.tipo)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as MovimientoRow[]
}

export async function getStock(escuelaId: string, entornoId?: string): Promise<StockRow[]> {
  const supabase = await createClient()

  let query = supabase
    .from("stock")
    .select(`
      id, cantidad, updated_at,
      productos(id, nombre, unidad_medida),
      entornos(id, nombre, tipo)
    `)
    .eq("escuela_id", escuelaId)
    .gt("cantidad", 0)
    .order("cantidad", { ascending: false })

  if (entornoId) {
    query = query.eq("entorno_id", entornoId)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as StockRow[]
}

export async function getRecursosEscuela(escuelaId: string): Promise<RecursoItem[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("recursos")
    .select("id, nombre, tipo, cantidad, entorno_id")
    .eq("escuela_id", escuelaId)
    .order("nombre")
  return (data ?? []) as RecursoItem[]
}

export async function getLotes(escuelaId: string, entornoId?: string): Promise<LoteRow[]> {
  const supabase = await createClient()

  let query = supabase
    .from("lotes")
    .select(`
      id, codigo, descripcion, fecha_inicio, fecha_fin, activo, geojson,
      productos(nombre, unidad_medida),
      entornos(id, nombre, tipo)
    `)
    .eq("escuela_id", escuelaId)
    .order("created_at", { ascending: false })

  if (entornoId) query = query.eq("entorno_id", entornoId)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as LoteRow[]
}

export interface ProductoItem {
  id: string
  nombre: string
  unidad_medida: UnidadMedida
  categorias_producto: { nombre: string } | null
}

export async function getProductos(escuelaId: string): Promise<ProductoItem[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("productos")
    .select("id, nombre, unidad_medida, categorias_producto(nombre)")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("nombre")
  if (error) throw error
  return (data ?? []) as unknown as ProductoItem[]
}
