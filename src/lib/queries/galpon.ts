import { createClient } from "@/lib/supabase/server"
import { DESTINOS_FIJOS, claveDeDistribucion, type OpcionDestino } from "@/lib/carga-diaria-config"

// Vista "Galpón" (parrilleros): lotes con sus números y lo que pasó.
// Mismas tablas de siempre (parrillero_*); no hay schema nuevo.

export interface LoteGalpon {
  id: string
  nombre: string
  galpon: string | null
  fechaIngreso: string
  inicial: number
  vivos: number
  muertos: number
  faenados: number
  dias: number
  mortalidadPct: number
  pesoPromedioKg: number | null
  kgAlimento: number
  estado: string
}

export type TipoEventoGalpon = "mortandad" | "pesada" | "alimento" | "sanidad" | "faena" | "ingreso"

export interface EventoGalpon {
  key: string
  tipo: TipoEventoGalpon
  id: string
  loteId: string | null
  fecha: string
  titulo: string
  detalle: string
  datos: Record<string, string | number | null>
}

export interface Galpon {
  lotes: LoteGalpon[]
  cerrados: LoteGalpon[]
  galpones: { id: string; nombre: string }[]
  eventos: EventoGalpon[]
  destinos: OpcionDestino[]
}

const DIA = 86_400_000
const dias = (f: string) => Math.max(0, Math.round((Date.now() - new Date(f + "T12:00:00").getTime()) / DIA))
const sinMarca = (o: string | null) => (o ?? "").replace(/\[g:[a-z0-9-]+\]\s*/i, "").trim()

export async function getGalpon(escuelaId: string, entornoId: string): Promise<Galpon> {
  const sb = await createClient()
  const hace = new Date(Date.now() - 150 * DIA).toLocaleDateString("en-CA")
  const { data: lotesData } = await sb.from("parrillero_lotes")
    .select("id, nombre, galpon_id, fecha_ingreso, cantidad_inicial, estado, fecha_cierre, created_at")
    .eq("entorno_id", entornoId).order("fecha_ingreso", { ascending: false })
  const lotesRaw = (lotesData ?? []) as { id: string; nombre: string; galpon_id: string | null; fecha_ingreso: string; cantidad_inicial: number; estado: string; fecha_cierre: string | null; created_at: string }[]
  const ids = lotesRaw.map((l) => l.id)
  const vacio = Promise.resolve({ data: [] as never[] })

  const [mort, pes, ali, san, fae, gal, cli, ent, dist] = await Promise.all([
    ids.length ? sb.from("parrillero_mortalidad").select("id, lote_id, fecha, cantidad, causa, observaciones").in("lote_id", ids) : vacio,
    ids.length ? sb.from("parrillero_pesadas").select("id, lote_id, fecha, cantidad_pesadas, peso_promedio_gr").in("lote_id", ids) : vacio,
    sb.from("parrillero_alimentacion").select("id, lote_id, fecha, tipo_alimento, kg_alimento, costo_total").eq("entorno_id", entornoId),
    ids.length ? sb.from("parrillero_sanidad").select("id, lote_id, fecha, tipo, descripcion, producto, dosis").in("lote_id", ids) : vacio,
    ids.length ? sb.from("parrillero_faenas").select("id, lote_id, fecha_faena, cantidad_faenados, peso_canal_total_kg, peso_vivo_total_kg, precio_kg, observaciones").in("lote_id", ids) : vacio,
    sb.from("parrillero_galpones").select("id, nombre").eq("entorno_id", entornoId).order("nombre"),
    sb.from("clientes").select("id, nombre, activo").eq("escuela_id", escuelaId).order("nombre"),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).neq("id", entornoId).order("nombre"),
    sb.from("distribuciones").select("es_comedor, es_stock, es_descarte, destino_especial, entorno_destino_id, cliente_id, precio_unitario").eq("entorno_id", entornoId).eq("producto", "Pollo").gte("fecha", hace).limit(1000),
  ])
  type M = { id: string; lote_id: string; fecha: string; cantidad: number; causa: string | null; observaciones: string | null }
  type P = { id: string; lote_id: string; fecha: string; cantidad_pesadas: number; peso_promedio_gr: number }
  type A = { id: string; lote_id: string | null; fecha: string; tipo_alimento: string | null; kg_alimento: number; costo_total: number | null }
  type S = { id: string; lote_id: string | null; fecha: string; tipo: string; descripcion: string; producto: string | null; dosis: string | null }
  type F = { id: string; lote_id: string; fecha_faena: string; cantidad_faenados: number; peso_canal_total_kg: number | null; peso_vivo_total_kg: number | null; precio_kg: number | null; observaciones: string | null }
  const mortalidad = (mort.data ?? []) as M[], pesadas = (pes.data ?? []) as P[], alimento = (ali.data ?? []) as A[]
  const sanidad = (san.data ?? []) as S[], faenas = (fae.data ?? []) as F[]
  const galpones = (gal.data ?? []) as { id: string; nombre: string }[]
  const nombreGalpon = new Map(galpones.map((g) => [g.id, g.nombre]))
  const nombreLote = new Map(lotesRaw.map((l) => [l.id, l.nombre]))

  const armar = (l: (typeof lotesRaw)[number]): LoteGalpon => {
    const muertos = mortalidad.filter((m) => m.lote_id === l.id).reduce((s, m) => s + Number(m.cantidad), 0)
    const faenados = faenas.filter((f) => f.lote_id === l.id).reduce((s, f) => s + Number(f.cantidad_faenados), 0)
    const ultimaPesada = pesadas.filter((p) => p.lote_id === l.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
    return {
      id: l.id, nombre: l.nombre, galpon: l.galpon_id ? nombreGalpon.get(l.galpon_id) ?? null : null,
      fechaIngreso: l.fecha_ingreso, inicial: l.cantidad_inicial, muertos, faenados,
      vivos: Math.max(0, l.cantidad_inicial - muertos - faenados), dias: dias(l.fecha_ingreso),
      mortalidadPct: l.cantidad_inicial ? (muertos / l.cantidad_inicial) * 100 : 0,
      pesoPromedioKg: ultimaPesada ? Number(ultimaPesada.peso_promedio_gr) / 1000 : null,
      kgAlimento: alimento.filter((a) => a.lote_id === l.id).reduce((s, a) => s + Number(a.kg_alimento), 0),
      estado: l.estado,
    }
  }
  const lotes = lotesRaw.filter((l) => l.estado === "activo").map(armar)
  const cerrados = lotesRaw.filter((l) => l.estado !== "activo").slice(0, 4).map(armar)

  const L = (id: string | null) => (id ? nombreLote.get(id) ?? "lote" : "sin lote")
  const ev: EventoGalpon[] = []
  for (const m of mortalidad) if (m.fecha >= hace) ev.push({ key: `m:${m.id}`, tipo: "mortandad", id: m.id, loteId: m.lote_id, fecha: m.fecha, titulo: `Murieron ${m.cantidad} · ${L(m.lote_id)}`, detalle: m.causa ?? "", datos: { fecha: m.fecha, cantidad: m.cantidad, causa: m.causa } })
  for (const p of pesadas) if (p.fecha >= hace) ev.push({ key: `p:${p.id}`, tipo: "pesada", id: p.id, loteId: p.lote_id, fecha: p.fecha, titulo: `Pesada · ${L(p.lote_id)}`, detalle: `${(Number(p.peso_promedio_gr) / 1000).toLocaleString("es-AR")} kg promedio · ${p.cantidad_pesadas} aves`, datos: { fecha: p.fecha, peso: Number(p.peso_promedio_gr) / 1000, cantidad: p.cantidad_pesadas } })
  for (const a of alimento) if (a.fecha >= hace) ev.push({ key: `a:${a.id}`, tipo: "alimento", id: a.id, loteId: a.lote_id, fecha: a.fecha, titulo: `Alimento: ${Number(a.kg_alimento).toLocaleString("es-AR")} kg · ${L(a.lote_id)}`, detalle: [a.tipo_alimento, a.costo_total ? `$ ${Number(a.costo_total).toLocaleString("es-AR")}` : null].filter(Boolean).join(" · "), datos: { fecha: a.fecha, kg: a.kg_alimento, tipo: a.tipo_alimento, costo: a.costo_total } })
  for (const s of sanidad) if (s.fecha >= hace) ev.push({ key: `s:${s.id}`, tipo: "sanidad", id: s.id, loteId: s.lote_id, fecha: s.fecha, titulo: `${s.tipo === "vacunacion" ? "Vacuna" : "Tratamiento"}: ${s.descripcion} · ${L(s.lote_id)}`, detalle: [s.producto, s.dosis].filter(Boolean).join(" · "), datos: { fecha: s.fecha, descripcion: s.descripcion, producto: s.producto, dosis: s.dosis, tipo: s.tipo } })
  for (const f of faenas) if (f.fecha_faena >= hace) ev.push({ key: `f:${f.id}`, tipo: "faena", id: f.id, loteId: f.lote_id, fecha: f.fecha_faena, titulo: `Faena: ${f.cantidad_faenados} aves · ${L(f.lote_id)}`, detalle: [f.peso_canal_total_kg ? `${f.peso_canal_total_kg} kg de carne` : null, sinMarca(f.observaciones) || null].filter(Boolean).join(" · "), datos: {} })
  for (const l of lotesRaw) if (l.fecha_ingreso >= hace) ev.push({ key: `i:${l.id}`, tipo: "ingreso", id: l.id, loteId: l.id, fecha: l.fecha_ingreso, titulo: `Entraron ${l.cantidad_inicial} pollitos · ${l.nombre}`, detalle: l.galpon_id ? nombreGalpon.get(l.galpon_id) ?? "" : "", datos: {} })
  ev.sort((a, b) => b.fecha.localeCompare(a.fecha))

  const usos = new Map<string, { n: number; precio: number | null }>()
  for (const d of (dist.data ?? []) as Parameters<typeof claveDeDistribucion>[0][] & { precio_unitario: number | null }[]) {
    const k = claveDeDistribucion(d); if (!k) continue
    const u = usos.get(k) ?? { n: 0, precio: null }; u.n++
    if (u.precio == null && (d as { precio_unitario: number | null }).precio_unitario != null) u.precio = Number((d as { precio_unitario: number }).precio_unitario)
    usos.set(k, u)
  }
  const destinos: OpcionDestino[] = [
    ...DESTINOS_FIJOS,
    ...((cli.data ?? []) as { id: string; nombre: string; activo: boolean | null }[]).filter((c) => c.activo !== false).map((c) => ({ clave: `cliente:${c.id}`, label: c.nombre })),
    ...((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => ({ clave: `entorno:${e.id}`, label: `${e.nombre} (otro entorno)` })),
  ].map((o) => ({ ...o, usos: usos.get(o.clave)?.n ?? 0, ultimoPrecio: usos.get(o.clave)?.precio ?? null })).sort((a, b) => b.usos - a.usos)

  return { lotes, cerrados, galpones, eventos: ev.slice(0, 120), destinos }
}
