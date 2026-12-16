import { createClient } from "@/lib/supabase/server"
import { DESTINOS_FIJOS, claveDeDistribucion, type OpcionDestino } from "@/lib/carga-diaria-config"

// Vista "Campo" (agricultura): qué tiene cada lote y lo que pasó.
// Mismas tablas de siempre (agricola_*).

export interface CampanaCampo {
  id: string
  loteId: string | null
  especie: string
  variedad: string | null
  fechaSiembra: string | null
  cosechaEstimada: string | null
  ha: number | null
  estado: string
  fechaCierre: string | null
  kgCosechados: number
}

export interface LoteCampo {
  id: string
  nombre: string
  ha: number | null
  descripcion: string | null
  activa: CampanaCampo | null
  texto: string
  ultimaLabor: { tipo: string; fecha: string; descripcion: string | null } | null
}

export type TipoEventoCampo = "siembra" | "labor" | "cosecha" | "cierre" | "lote"

export interface EventoCampo {
  key: string
  tipo: TipoEventoCampo
  id: string
  fecha: string
  titulo: string
  detalle: string
  datos: Record<string, string | number | null>
}

export interface Campo {
  lotes: LoteCampo[]
  campanasActivas: CampanaCampo[]
  eventos: EventoCampo[]
  destinos: OpcionDestino[]
  haTotal: number
  haSembradas: number
}

export const LABORES: Record<string, string> = {
  labranza: "Labranza", siembra: "Siembra", fertilizacion: "Fertilización", aplicacion_fitosanitaria: "Aplicación (herbicida, insecticida…)",
  cosecha: "Cosecha", riego: "Riego", implantacion_pasturas: "Implantación de pasturas", otro: "Otra labor",
}

const DIA = 86_400_000
const dias = (f: string) => Math.round((Date.now() - new Date(f + "T12:00:00").getTime()) / DIA)
const fmt = (f: string) => new Date(f + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })
const NUM = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 })

export async function getCampo(escuelaId: string, entornoId: string): Promise<Campo> {
  const sb = await createClient()
  const [lo, ca, la, cli, ent] = await Promise.all([
    sb.from("agricola_lotes").select("id, nombre, superficie_ha, descripcion, created_at").eq("entorno_id", entornoId).order("nombre"),
    sb.from("agricola_campanas").select("id, lote_id, especie, variedad, fecha_siembra, fecha_cosecha_estimada, superficie_sembrada_ha, estado, fecha_cierre, created_at").eq("entorno_id", entornoId).order("fecha_siembra", { ascending: false }),
    sb.from("agricola_labores").select("id, lote_id, campana_id, tipo, fecha, descripcion, insumo, cantidad_insumo, unidad_insumo, maquinaria").eq("entorno_id", entornoId).order("fecha", { ascending: false }).limit(300),
    sb.from("clientes").select("id, nombre, activo").eq("escuela_id", escuelaId).order("nombre"),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).neq("id", entornoId).order("nombre"),
  ])
  const lotesRaw = (lo.data ?? []) as { id: string; nombre: string; superficie_ha: number | null; descripcion: string | null; created_at: string }[]
  const campanasRaw = (ca.data ?? []) as { id: string; lote_id: string | null; especie: string; variedad: string | null; fecha_siembra: string | null; fecha_cosecha_estimada: string | null; superficie_sembrada_ha: number | null; estado: string; fecha_cierre: string | null; created_at: string }[]
  const labores = (la.data ?? []) as { id: string; lote_id: string | null; campana_id: string | null; tipo: string; fecha: string; descripcion: string | null; insumo: string | null; cantidad_insumo: number | null; unidad_insumo: string | null; maquinaria: string | null }[]

  const campIds = campanasRaw.map((c) => c.id)
  const { data: cos } = campIds.length
    ? await sb.from("agricola_cosechas").select("id, campana_id, fecha, kg_cosechados, humedad_pct, observaciones").in("campana_id", campIds).order("fecha", { ascending: false })
    : { data: [] }
  const cosechas = (cos ?? []) as { id: string; campana_id: string; fecha: string; kg_cosechados: number; humedad_pct: number | null; observaciones: string | null }[]
  const especies = [...new Set(campanasRaw.map((c) => c.especie))]
  const { data: dist } = especies.length
    ? await sb.from("distribuciones").select("es_comedor, es_stock, es_descarte, destino_especial, entorno_destino_id, cliente_id, precio_unitario").eq("entorno_id", entornoId).in("producto", especies).limit(500)
    : { data: [] }

  const campanas: CampanaCampo[] = campanasRaw.map((c) => ({
    id: c.id, loteId: c.lote_id, especie: c.especie, variedad: c.variedad, fechaSiembra: c.fecha_siembra,
    cosechaEstimada: c.fecha_cosecha_estimada, ha: c.superficie_sembrada_ha, estado: c.estado, fechaCierre: c.fecha_cierre,
    kgCosechados: cosechas.filter((x) => x.campana_id === c.id).reduce((s, x) => s + Number(x.kg_cosechados), 0),
  }))
  const nombreLote = new Map(lotesRaw.map((l) => [l.id, l.nombre]))
  const nombreCamp = new Map(campanas.map((c) => [c.id, c]))

  const lotes: LoteCampo[] = lotesRaw.map((l) => {
    const activa = campanas.find((c) => c.loteId === l.id && c.estado === "en_crecimiento") ?? null
    const ult = labores.find((x) => x.lote_id === l.id)
    let texto = "Libre: sin cultivo"
    if (activa) {
      const d = activa.fechaSiembra ? dias(activa.fechaSiembra) : null
      const falta = activa.cosechaEstimada ? -dias(activa.cosechaEstimada) : null
      texto = `${activa.especie}${d != null ? ` · sembrado hace ${d} días` : ""}${falta != null ? (falta >= 0 ? ` · cosecha en ${falta} días` : ` · cosecha estimada pasada (${fmt(activa.cosechaEstimada!)})`) : ""}`
      if (activa.kgCosechados) texto += ` · ya cosechado ${NUM(activa.kgCosechados / 1000)} t`
    }
    return { id: l.id, nombre: l.nombre, ha: l.superficie_ha == null ? null : Number(l.superficie_ha), descripcion: l.descripcion, activa, texto, ultimaLabor: ult ? { tipo: ult.tipo, fecha: ult.fecha, descripcion: ult.descripcion } : null }
  })

  const ev: EventoCampo[] = []
  for (const c of campanas) {
    const lote = c.loteId ? nombreLote.get(c.loteId) ?? "lote" : "sin lote"
    if (c.fechaSiembra) ev.push({ key: `s:${c.id}`, tipo: "siembra", id: c.id, fecha: c.fechaSiembra, titulo: `Siembra de ${c.especie} · ${lote}`, detalle: [c.variedad, c.ha ? `${NUM(c.ha)} ha` : null, c.cosechaEstimada ? `cosecha estimada ${fmt(c.cosechaEstimada)}` : null].filter(Boolean).join(" · "), datos: { fecha: c.fechaSiembra, especie: c.especie, variedad: c.variedad, ha: c.ha, cosechaEstimada: c.cosechaEstimada, loteId: c.loteId } })
    if (c.fechaCierre && c.estado !== "en_crecimiento") ev.push({ key: `c:${c.id}`, tipo: "cierre", id: c.id, fecha: c.fechaCierre, titulo: c.estado === "perdido" ? `Se perdió el ${c.especie} · ${lote}` : `Terminó la campaña de ${c.especie} · ${lote}`, detalle: c.kgCosechados ? `${NUM(c.kgCosechados / 1000)} t cosechadas` : "", datos: {} })
  }
  for (const l of labores) ev.push({ key: `l:${l.id}`, tipo: "labor", id: l.id, fecha: l.fecha, titulo: `${LABORES[l.tipo] ?? l.tipo} · ${l.lote_id ? nombreLote.get(l.lote_id) ?? "lote" : "sin lote"}`, detalle: [l.descripcion, l.insumo ? `${l.insumo}${l.cantidad_insumo ? ` ${NUM(Number(l.cantidad_insumo))} ${l.unidad_insumo ?? ""}` : ""}` : null, l.maquinaria].filter(Boolean).join(" · "), datos: { fecha: l.fecha, tipo: l.tipo, descripcion: l.descripcion, insumo: l.insumo, cantidad: l.cantidad_insumo, unidad: l.unidad_insumo, maquinaria: l.maquinaria, loteId: l.lote_id } })
  for (const x of cosechas) {
    const c = nombreCamp.get(x.campana_id)
    ev.push({ key: `k:${x.id}`, tipo: "cosecha", id: x.id, fecha: x.fecha, titulo: `Cosecha de ${c?.especie ?? "cultivo"} · ${c?.loteId ? nombreLote.get(c.loteId) ?? "lote" : ""}`, detalle: `${NUM(Number(x.kg_cosechados) / 1000)} t (${NUM(Number(x.kg_cosechados))} kg)${x.humedad_pct ? ` · ${x.humedad_pct}% humedad` : ""}`, datos: {} })
  }
  for (const l of lotesRaw) if (dias(l.created_at.slice(0, 10)) <= 60) ev.push({ key: `n:${l.id}`, tipo: "lote", id: l.id, fecha: l.created_at.slice(0, 10), titulo: `Lote nuevo: ${l.nombre}`, detalle: l.superficie_ha ? `${NUM(Number(l.superficie_ha))} ha` : "", datos: {} })
  ev.sort((a, b) => b.fecha.localeCompare(a.fecha))

  const usos = new Map<string, { n: number; precio: number | null }>()
  for (const d of (dist ?? []) as (Parameters<typeof claveDeDistribucion>[0] & { precio_unitario: number | null })[]) {
    const k = claveDeDistribucion(d); if (!k) continue
    const u = usos.get(k) ?? { n: 0, precio: null }; u.n++
    if (u.precio == null && d.precio_unitario != null) u.precio = Number(d.precio_unitario)
    usos.set(k, u)
  }
  const destinos: OpcionDestino[] = [
    { clave: "stock", label: "Queda en el campo (stock)" },
    ...DESTINOS_FIJOS.filter((f) => f.clave !== "stock"),
    ...((cli.data ?? []) as { id: string; nombre: string; activo: boolean | null }[]).filter((c) => c.activo !== false).map((c) => ({ clave: `cliente:${c.id}`, label: c.nombre })),
    ...((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => ({ clave: `entorno:${e.id}`, label: `${e.nombre} (otro entorno)` })),
  ].map((o) => ({ ...o, usos: usos.get(o.clave)?.n ?? (o.clave === "stock" ? 99 : 0), ultimoPrecio: usos.get(o.clave)?.precio ?? null })).sort((a, b) => b.usos - a.usos)

  const activas = campanas.filter((c) => c.estado === "en_crecimiento")
  return {
    lotes, campanasActivas: activas, eventos: ev.slice(0, 120), destinos,
    haTotal: lotes.reduce((s, l) => s + (l.ha ?? 0), 0),
    haSembradas: activas.reduce((s, c) => s + (c.ha ?? lotes.find((l) => l.id === c.loteId)?.ha ?? 0), 0),
  }
}
