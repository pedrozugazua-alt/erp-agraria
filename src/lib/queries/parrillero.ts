import { createClient } from "@/lib/supabase/server"

export interface ParrilleroGalpon {
  id: string
  nombre: string
  capacidad: number | null
  estado: string
  observaciones: string | null
}

export interface ParrilleroBaja {
  id: string
  lote_id: string
  fecha: string
  cantidad: number
  causa: string | null
  observaciones: string | null
}

/** Registros individuales de mortandad del entorno (para listarlos / editar / borrar). */
export async function getMortandadEntorno(entornoId: string): Promise<ParrilleroBaja[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_mortalidad")
    .select("id, lote_id, fecha, cantidad, causa, observaciones, parrillero_lotes!inner(entorno_id)")
    .eq("parrillero_lotes.entorno_id", entornoId)
    .order("fecha", { ascending: false })
  return ((data ?? []) as unknown as ParrilleroBaja[]).map((b) => ({
    id: b.id, lote_id: b.lote_id, fecha: b.fecha, cantidad: Number(b.cantidad),
    causa: b.causa, observaciones: b.observaciones,
  }))
}

export interface ParrilleroLote {
  id: string
  nombre: string
  raza: string | null
  proveedor: string | null
  fecha_ingreso: string
  cantidad_inicial: number
  peso_ingreso_gr: number | null
  estado: string
  fecha_cierre: string | null
  observaciones: string | null
  galpon_nombre: string | null
  bajas_acumuladas: number
  aves_faenadas: number
  aves_actuales: number
  ultimo_peso_gr: number | null
  total_alimento_kg: number
  // costos del lote
  total_costo_alimento: number
  costo_pollos_bb: number | null
  costo_sanitarios: number | null
  costo_operario: number | null
  costo_transporte: number | null
  costo_otros: number | null
}

export interface ParrilleroLotePesada {
  id: string
  lote_id: string
  lote_nombre: string | null
  fecha: string
  cantidad_pesadas: number
  peso_promedio_gr: number
  observaciones: string | null
}

export interface ParrilleroAlimentacion {
  id: string
  lote_id: string | null
  lote_nombre: string | null
  entorno_id: string | null
  fecha: string
  tipo_alimento: string | null
  kg_alimento: number
  costo_total: number | null
  observaciones: string | null
}

export interface ParrilleroSanidad {
  id: string
  lote_id: string | null
  lote_nombre: string | null
  tipo: string
  fecha: string
  descripcion: string
  producto: string | null
  dosis: string | null
  observaciones: string | null
}

export interface ParrilleroFaena {
  id: string
  lote_id: string
  lote_nombre: string | null
  fecha_faena: string
  cantidad_faenados: number
  peso_vivo_total_kg: number | null
  peso_canal_total_kg: number | null
  destino: string | null
  precio_kg: number | null
  observaciones: string | null
}

export async function getGalpones(entornoId: string): Promise<ParrilleroGalpon[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_galpones")
    .select("id, nombre, capacidad, estado, observaciones")
    .eq("entorno_id", entornoId)
    .order("nombre")
  return (data ?? []) as unknown as ParrilleroGalpon[]
}

export async function getLotesConMetricas(entornoId: string, cicloId: string): Promise<ParrilleroLote[]> {
  const sb = await createClient()

  const { data: lotes } = await sb
    .from("parrillero_lotes")
    .select("*, parrillero_galpones(nombre)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha_ingreso", { ascending: false })

  if (!lotes?.length) return []

  const loteIds = lotes.map((l) => l.id)

  const [{ data: mortalidad }, { data: pesadas }, { data: alimentos }, { data: faenas }] = await Promise.all([
    sb.from("parrillero_mortalidad").select("lote_id, cantidad").in("lote_id", loteIds),
    sb.from("parrillero_pesadas").select("lote_id, fecha, peso_promedio_gr").in("lote_id", loteIds).order("fecha", { ascending: false }),
    sb.from("parrillero_alimentacion").select("lote_id, kg_alimento, costo_total").in("lote_id", loteIds),
    sb.from("parrillero_faenas").select("lote_id, cantidad_faenados").in("lote_id", loteIds),
  ])

  const bajasMap = new Map<string, number>()
  for (const m of mortalidad ?? []) {
    bajasMap.set(m.lote_id, (bajasMap.get(m.lote_id) ?? 0) + m.cantidad)
  }

  const faenadasMap = new Map<string, number>()
  for (const f of faenas ?? []) {
    faenadasMap.set(f.lote_id, (faenadasMap.get(f.lote_id) ?? 0) + Number(f.cantidad_faenados ?? 0))
  }

  const ultimoPesoMap = new Map<string, number>()
  for (const p of pesadas ?? []) {
    if (!ultimoPesoMap.has(p.lote_id)) ultimoPesoMap.set(p.lote_id, p.peso_promedio_gr)
  }

  const alimentoKgMap = new Map<string, number>()
  const alimentoCostoMap = new Map<string, number>()
  for (const a of alimentos ?? []) {
    alimentoKgMap.set(a.lote_id, (alimentoKgMap.get(a.lote_id) ?? 0) + Number(a.kg_alimento))
    if (a.costo_total) alimentoCostoMap.set(a.lote_id, (alimentoCostoMap.get(a.lote_id) ?? 0) + Number(a.costo_total))
  }

  return lotes.map((l) => {
    const bajas = bajasMap.get(l.id) ?? 0
    const faenadas = faenadasMap.get(l.id) ?? 0
    return {
      id: l.id,
      nombre: l.nombre,
      raza: l.raza,
      proveedor: l.proveedor,
      fecha_ingreso: l.fecha_ingreso,
      cantidad_inicial: l.cantidad_inicial,
      peso_ingreso_gr: l.peso_ingreso_gr,
      estado: l.estado,
      fecha_cierre: l.fecha_cierre,
      observaciones: l.observaciones,
      galpon_nombre: (l.parrillero_galpones as unknown as { nombre: string } | null)?.nombre ?? null,
      bajas_acumuladas: bajas,
      aves_faenadas: faenadas,
      aves_actuales: Math.max(0, l.cantidad_inicial - bajas - faenadas),
      ultimo_peso_gr: ultimoPesoMap.get(l.id) ?? null,
      total_alimento_kg: alimentoKgMap.get(l.id) ?? 0,
      total_costo_alimento: alimentoCostoMap.get(l.id) ?? 0,
      costo_pollos_bb:  (l as unknown as Record<string, number | null>).costo_pollos_bb  ?? null,
      costo_sanitarios: (l as unknown as Record<string, number | null>).costo_sanitarios ?? null,
      costo_operario:   (l as unknown as Record<string, number | null>).costo_operario   ?? null,
      costo_transporte: (l as unknown as Record<string, number | null>).costo_transporte ?? null,
      costo_otros:      (l as unknown as Record<string, number | null>).costo_otros      ?? null,
    }
  })
}

async function getLoteIdsNombres(entornoId: string, cicloId: string) {
  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_lotes")
    .select("id, nombre")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
  return data ?? []
}

export async function getPesadasParrillero(entornoId: string, cicloId: string): Promise<ParrilleroLotePesada[]> {
  const loteRows = await getLoteIdsNombres(entornoId, cicloId)
  const loteIds = loteRows.map((l) => l.id)
  if (!loteIds.length) return []

  const loteNombreMap = new Map(loteRows.map((l) => [l.id, l.nombre]))

  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_pesadas")
    .select("*")
    .in("lote_id", loteIds)
    .order("fecha", { ascending: false })

  return (data ?? []).map((p) => ({
    ...p,
    lote_nombre: loteNombreMap.get(p.lote_id) ?? null,
  })) as unknown as ParrilleroLotePesada[]
}

export async function getAlimentacionParrillero(entornoId: string, cicloId: string): Promise<ParrilleroAlimentacion[]> {
  const loteRows = await getLoteIdsNombres(entornoId, cicloId)
  const loteIds = loteRows.map((l) => l.id)
  const loteNombreMap = new Map(loteRows.map((l) => [l.id, l.nombre]))

  const sb = await createClient()
  // Trae los registros generales (entorno_id) + los que estén atados a lotes de este ciclo
  let query = sb.from("parrillero_alimentacion").select("*").order("fecha", { ascending: false })
  if (loteIds.length) {
    query = query.or(`entorno_id.eq.${entornoId},lote_id.in.(${loteIds.join(",")})`)
  } else {
    query = query.eq("entorno_id", entornoId)
  }

  const { data } = await query
  return (data ?? []).map((a) => ({
    ...a,
    lote_nombre: a.lote_id ? (loteNombreMap.get(a.lote_id) ?? null) : null,
  })) as unknown as ParrilleroAlimentacion[]
}

export async function getSanidadParrillero(entornoId: string, cicloId: string): Promise<ParrilleroSanidad[]> {
  const loteRows = await getLoteIdsNombres(entornoId, cicloId)
  const loteNombreMap = new Map(loteRows.map((l) => [l.id, l.nombre]))

  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_sanidad")
    .select("*")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((s) => ({
    ...s,
    lote_nombre: s.lote_id ? (loteNombreMap.get(s.lote_id) ?? null) : null,
  })) as unknown as ParrilleroSanidad[]
}

export async function getFaenasParrillero(entornoId: string, cicloId: string): Promise<ParrilleroFaena[]> {
  const loteRows = await getLoteIdsNombres(entornoId, cicloId)
  const loteIds = loteRows.map((l) => l.id)
  if (!loteIds.length) return []

  const loteNombreMap = new Map(loteRows.map((l) => [l.id, l.nombre]))

  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_faenas")
    .select("*")
    .in("lote_id", loteIds)
    .order("fecha_faena", { ascending: false })

  return (data ?? []).map((f) => ({
    ...f,
    lote_nombre: loteNombreMap.get(f.lote_id) ?? null,
  })) as unknown as ParrilleroFaena[]
}
