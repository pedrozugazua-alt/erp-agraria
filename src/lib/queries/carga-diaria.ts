import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"
import {
  CARGAS, DESTINOS_FIJOS, claveDeDistribucion,
  type ConfigCarga, type LineaDestino, type OpcionDestino, type TipoCarga,
} from "@/lib/carga-diaria-config"

type Dist = {
  fecha: string; cantidad: number; precio_unitario: number | null; observaciones: string | null
  es_comedor: boolean | null; es_stock: boolean | null; es_descarte: boolean | null
  destino_especial: string | null; entorno_destino_id: string | null; cliente_id: string | null
}
const COLS_DIST = "fecha, cantidad, precio_unitario, observaciones, es_comedor, es_stock, es_descarte, destino_especial, entorno_destino_id, cliente_id"
const esAjuste = (d: { observaciones: string | null }) => !!d.observaciones?.startsWith("Ajuste")

export interface RegistroCarga {
  id: string
  fecha: string
  turno: string | null
  cantidad: number
  animales: number | null
  observaciones: string | null
}

export interface ContextoCarga {
  cfg: ConfigCarga
  entorno: { id: string; nombre: string }
  cicloId: string | null
  opciones: OpcionDestino[]
  animalesDefault: number | null
  /** Edición */
  registro: RegistroCarga | null
  lineasIniciales: LineaDestino[]
  /** Tambo: hay otro turno el mismo día → los destinos son del día y no se editan acá. */
  destinosCompartidos: boolean
  /** Fechas ya cargadas (postura: una por día) para avisar antes de guardar. */
  fechasCargadas: string[]
}

export async function getContextoCarga(
  escuelaId: string,
  entorno: { id: string; nombre: string },
  tipo: TipoCarga,
  cicloId: string | null,
  editarId?: string | null
): Promise<ContextoCarga> {
  const cfg = CARGAS[tipo]
  const sb = await createClient()
  const hace90 = new Date(); hace90.setDate(hace90.getDate() - 90)

  const [dists, clientes, entornos, ultimos, plantel] = await Promise.all([
    fetchAll<Dist>((d, h) => sb.from("distribuciones").select(COLS_DIST)
      .eq("entorno_id", entorno.id).eq("producto", cfg.producto)
      .gte("fecha", hace90.toLocaleDateString("en-CA")).order("fecha", { ascending: false }).range(d, h)).catch(() => []),
    sb.from("clientes").select("id, nombre, activo").eq("escuela_id", escuelaId).order("nombre"),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).neq("id", entorno.id).order("nombre"),
    sb.from(cfg.tabla).select(`id, fecha, ${cfg.colAnimales}`).eq("entorno_id", entorno.id).order("fecha", { ascending: false }).limit(120),
    tipo === "postura"
      ? sb.from("postura_animales").select("id", { count: "exact", head: true }).eq("entorno_id", entorno.id).eq("activo", true).eq("categoria", "en_postura")
      : Promise.resolve({ count: null }),
  ])

  // Opciones de destino: fijas + clientes + otros entornos, ordenadas por uso reciente.
  const usos = new Map<string, { n: number; precio: number | null }>()
  for (const d of dists) {
    if (esAjuste(d)) continue
    const k = claveDeDistribucion(d)
    if (!k) continue
    const u = usos.get(k) ?? { n: 0, precio: null }
    u.n++
    if (u.precio == null && d.precio_unitario != null) u.precio = Number(d.precio_unitario)
    usos.set(k, u)
  }
  const opciones: OpcionDestino[] = [
    ...DESTINOS_FIJOS.map((f) => ({ ...f })),
    ...((clientes.data ?? []) as { id: string; nombre: string; activo: boolean | null }[])
      .filter((c) => c.activo !== false).map((c) => ({ clave: `cliente:${c.id}`, label: c.nombre })),
    ...((entornos.data ?? []) as { id: string; nombre: string }[]).map((e) => ({ clave: `entorno:${e.id}`, label: `${e.nombre} (otro entorno)` })),
  ].map((o) => ({ ...o, usos: usos.get(o.clave)?.n ?? 0, ultimoPrecio: usos.get(o.clave)?.precio ?? null }))
    .sort((a, b) => b.usos - a.usos)

  const filas = (ultimos.data ?? []) as unknown as Record<string, string | number | null>[]
  const ultimoAnimales = filas.find((f) => f[cfg.colAnimales] != null)?.[cfg.colAnimales]
  const animalesDefault = (plantel as { count: number | null }).count || (ultimoAnimales != null ? Number(ultimoAnimales) : null)

  // Edición: registro + destinos del día
  let registro: RegistroCarga | null = null
  let lineasIniciales: LineaDestino[] = []
  let destinosCompartidos = false
  if (editarId) {
    const { data } = await sb.from(cfg.tabla).select("*").eq("id", editarId).eq("entorno_id", entorno.id).maybeSingle()
    const r = data as Record<string, unknown> | null
    if (r) {
      registro = {
        id: String(r.id), fecha: String(r.fecha), turno: (r.turno as string | null) ?? null,
        cantidad: Number(r[cfg.colCantidad] ?? 0),
        animales: r[cfg.colAnimales] == null ? null : Number(r[cfg.colAnimales]),
        observaciones: (r.observaciones as string | null) ?? null,
      }
      destinosCompartidos = filas.filter((f) => f.fecha === registro!.fecha).length > 1
      const { data: delDia } = await sb.from("distribuciones").select(COLS_DIST)
        .eq("entorno_id", entorno.id).eq("producto", cfg.producto).eq("fecha", registro.fecha)
      lineasIniciales = ((delDia ?? []) as Dist[])
        .filter((d) => !esAjuste(d))
        // Tambo sin reparto = una fila "a stock" automática: no es una elección del usuario.
        .filter((d) => !(cfg.sinDestinosVaAStock && d.es_stock && (delDia ?? []).length === 1))
        .map((d) => ({ clave: claveDeDistribucion(d) ?? "stock", cantidad: Number(d.cantidad), precioUnitario: d.precio_unitario == null ? null : Number(d.precio_unitario) }))
    }
  }

  return {
    cfg, entorno, cicloId, opciones, animalesDefault: animalesDefault ?? null,
    registro, lineasIniciales, destinosCompartidos,
    fechasCargadas: cfg.unicoPorDia ? filas.map((f) => String(f.fecha)) : [],
  }
}

export interface ItemHistorial extends RegistroCarga {
  destinos: { label: string; cantidad: number }[]
}

/** Lo cargado antes, con a dónde fue cada día. */
export async function getHistorialCarga(entornoId: string, tipo: TipoCarga, escuelaId: string, limite = 60): Promise<ItemHistorial[]> {
  const cfg = CARGAS[tipo]
  const sb = await createClient()
  const { data } = await sb.from(cfg.tabla).select("*").eq("entorno_id", entornoId)
    .order("fecha", { ascending: false }).order("created_at", { ascending: false }).limit(limite)
  const filas = (data ?? []) as Record<string, unknown>[]
  if (!filas.length) return []
  const desde = String(filas[filas.length - 1].fecha)

  const [dists, clientes, entornos] = await Promise.all([
    fetchAll<Dist>((d, h) => sb.from("distribuciones").select(COLS_DIST)
      .eq("entorno_id", entornoId).eq("producto", cfg.producto).gte("fecha", desde).range(d, h)).catch(() => []),
    sb.from("clientes").select("id, nombre").eq("escuela_id", escuelaId),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId),
  ])
  const nombre = new Map<string, string>([
    ...DESTINOS_FIJOS.map((f) => [f.clave, f.label] as [string, string]),
    ...((clientes.data ?? []) as { id: string; nombre: string }[]).map((c) => [`cliente:${c.id}`, c.nombre] as [string, string]),
    ...((entornos.data ?? []) as { id: string; nombre: string }[]).map((e) => [`entorno:${e.id}`, e.nombre] as [string, string]),
  ])
  const porDia = new Map<string, { label: string; cantidad: number }[]>()
  for (const d of dists) {
    if (esAjuste(d)) continue
    const k = claveDeDistribucion(d)
    if (!k) continue
    const arr = porDia.get(d.fecha) ?? []
    const label = nombre.get(k) ?? "Otro"
    const ya = arr.find((x) => x.label === label)
    if (ya) ya.cantidad += Number(d.cantidad); else arr.push({ label, cantidad: Number(d.cantidad) })
    porDia.set(d.fecha, arr)
  }

  return filas.map((r) => ({
    id: String(r.id), fecha: String(r.fecha), turno: (r.turno as string | null) ?? null,
    cantidad: Number(r[cfg.colCantidad] ?? 0),
    animales: r[cfg.colAnimales] == null ? null : Number(r[cfg.colAnimales]),
    observaciones: (r.observaciones as string | null) ?? null,
    destinos: porDia.get(String(r.fecha)) ?? [],
  }))
}
