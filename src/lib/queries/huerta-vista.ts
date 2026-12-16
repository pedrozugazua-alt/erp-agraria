import { createClient } from "@/lib/supabase/server"
import { DESTINOS_FIJOS, claveDeDistribucion, type OpcionDestino } from "@/lib/carga-diaria-config"
import { varianteHuerta, type VarianteHuerta } from "@/lib/huerta-variante"

// Datos de la Huerta / Vivero / Monte frutal para su vista (ef/huerta/huerta-vista.tsx).

export interface ItemHuerta {
  id: string
  especie: string
  variedad: string | null
  cantidad: number | null
  /** m² que ocupa (se guarda en su cantero propio, huerta_canteros.superficie_m2). */
  superficieM2: number | null
  fecha: string | null
  estado: string
  fechaCierre: string | null
  observaciones: string | null
}
export interface CosechaHuerta { id: string; cultivoId: string; especie: string; fecha: string; kg: number; precioKg: number | null; destinos: { label: string; cantidad: number; precio: number | null }[] }
export interface VentaPlantas { grupo: string; cultivoId: string | null; especie: string; fecha: string; cantidad: number; destinos: { label: string; cantidad: number; precio: number | null }[] }
export interface LaborHuerta { id: string; cultivoId: string | null; especie: string | null; fecha: string; tipo: string; descripcion: string; insumo: string | null; cantidad: string | null }

export interface HuertaVistaData {
  variante: VarianteHuerta
  superficieM2: number | null
  items: ItemHuerta[]
  cosechas: CosechaHuerta[]
  ventas: VentaPlantas[]
  labores: LaborHuerta[]
  destinos: OpcionDestino[]
}

type Dist = {
  id: string; fecha: string; producto: string; cantidad: number; precio_unitario: number | null; observaciones: string | null
  es_comedor: boolean | null; es_stock: boolean | null; es_descarte: boolean | null; destino_especial: string | null
  entorno_destino_id: string | null; cliente_id: string | null
}

export async function getHuertaVista(escuelaId: string, entorno: { id: string; nombre: string }): Promise<HuertaVistaData> {
  const sb = await createClient()
  const [cfg, cu, la, dist, cli, ent] = await Promise.all([
    sb.from("entorno_config").select("config").eq("entorno_id", entorno.id).maybeSingle(),
    sb.from("huerta_cultivos").select("id, especie, variedad, cantidad_plantas, fecha_siembra, estado, fecha_cierre, observaciones, huerta_canteros(superficie_m2)").eq("entorno_id", entorno.id).order("created_at", { ascending: false }),
    sb.from("huerta_labores").select("id, cultivo_id, fecha, tipo, descripcion, insumo, cantidad_insumo").eq("entorno_id", entorno.id).order("fecha", { ascending: false }).limit(200),
    sb.from("distribuciones").select("id, fecha, producto, cantidad, precio_unitario, observaciones, es_comedor, es_stock, es_descarte, destino_especial, entorno_destino_id, cliente_id").eq("entorno_id", entorno.id).order("fecha", { ascending: false }).limit(500),
    sb.from("clientes").select("id, nombre, activo").eq("escuela_id", escuelaId).order("nombre"),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).neq("id", entorno.id).order("nombre"),
  ])
  const config = (cfg.data as { config: Record<string, unknown> } | null)?.config ?? null
  const variante = varianteHuerta(entorno.nombre, config)
  const superficieM2 = typeof config?.superficie_m2 === "number" && config.superficie_m2 > 0 ? config.superficie_m2 : null

  const items: ItemHuerta[] = ((cu.data ?? []) as unknown as {
    id: string; especie: string; variedad: string | null; cantidad_plantas: number | null; fecha_siembra: string | null
    estado: string; fecha_cierre: string | null; observaciones: string | null; huerta_canteros: { superficie_m2: number | null } | null
  }[]).map((c) => ({ id: c.id, especie: c.especie, variedad: c.variedad, cantidad: c.cantidad_plantas,
    superficieM2: c.huerta_canteros?.superficie_m2 != null ? Number(c.huerta_canteros.superficie_m2) : null, fecha: c.fecha_siembra, estado: c.estado, fechaCierre: c.fecha_cierre, observaciones: c.observaciones }))
  const especiePor = new Map(items.map((i) => [i.id, i.especie]))

  // Etiqueta legible de cada destino
  const nombreCliente = new Map(((cli.data ?? []) as { id: string; nombre: string }[]).map((c) => [c.id, c.nombre]))
  const nombreEntorno = new Map(((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => [e.id, e.nombre]))
  const label = (d: Dist) => d.es_comedor ? "Comedor" : d.es_stock ? "Queda en el entorno" : d.es_descarte ? "Descarte"
    : d.destino_especial === "kiosco" ? "Kiosco" : d.destino_especial === "cooperadora" ? "Cooperadora" : d.destino_especial === "proyecto" ? "Proyecto"
    : d.entorno_destino_id ? nombreEntorno.get(d.entorno_destino_id) ?? "Otro entorno"
    : d.cliente_id ? nombreCliente.get(d.cliente_id) ?? "Cliente" : "—"
  const grupo = (o: string | null) => o?.match(/\[g:([a-z0-9]+)\]/)?.[1] ?? null
  const distribs = (dist.data ?? []) as Dist[]
  const porGrupo = new Map<string, Dist[]>()
  for (const d of distribs) { const g = grupo(d.observaciones); if (g) porGrupo.set(g, [...(porGrupo.get(g) ?? []), d]) }

  // Cosechas (huerta y monte frutal), con sus destinos por la marca de grupo
  const { data: ks } = items.length
    ? await sb.from("huerta_cosechas").select("id, cultivo_id, fecha, kg_cosechados, precio_kg, observaciones").in("cultivo_id", items.map((i) => i.id)).order("fecha", { ascending: false })
    : { data: [] }
  const cosechas: CosechaHuerta[] = ((ks ?? []) as { id: string; cultivo_id: string; fecha: string; kg_cosechados: number; precio_kg: number | null; observaciones: string | null }[]).map((k) => {
    const g = grupo(k.observaciones)
    return {
      id: k.id, cultivoId: k.cultivo_id, especie: especiePor.get(k.cultivo_id) ?? "—", fecha: k.fecha, kg: Number(k.kg_cosechados),
      precioKg: k.precio_kg != null ? Number(k.precio_kg) : null,
      destinos: (g ? porGrupo.get(g) ?? [] : []).map((d) => ({ label: label(d), cantidad: Number(d.cantidad), precio: d.precio_unitario })),
    }
  })

  // Ventas de plantas (vivero): grupos de salidas marcados como "Venta de plantas"
  const ventas: VentaPlantas[] = []
  for (const [g, ds] of porGrupo) {
    if (!ds.some((d) => (d.observaciones ?? "").includes("Venta de plantas"))) continue
    const cultivoId = ds[0].observaciones?.match(/\[c:([0-9a-f-]+)\]/)?.[1] ?? null
    ventas.push({
      grupo: g, cultivoId, especie: cultivoId ? especiePor.get(cultivoId) ?? ds[0].producto : ds[0].producto, fecha: ds[0].fecha,
      cantidad: ds.reduce((s, d) => s + Number(d.cantidad), 0),
      destinos: ds.map((d) => ({ label: label(d), cantidad: Number(d.cantidad), precio: d.precio_unitario })),
    })
  }
  ventas.sort((a, b) => b.fecha.localeCompare(a.fecha))

  const labores: LaborHuerta[] = ((la.data ?? []) as { id: string; cultivo_id: string | null; fecha: string; tipo: string; descripcion: string; insumo: string | null; cantidad_insumo: string | null }[])
    .map((l) => ({ id: l.id, cultivoId: l.cultivo_id, especie: l.cultivo_id ? especiePor.get(l.cultivo_id) ?? null : null, fecha: l.fecha, tipo: l.tipo, descripcion: l.descripcion, insumo: l.insumo, cantidad: l.cantidad_insumo }))

  // Destinos: los habituales primero, con el último precio usado
  const usos = new Map<string, { n: number; precio: number | null }>()
  for (const d of distribs) {
    const k = claveDeDistribucion(d); if (!k) continue
    const u = usos.get(k) ?? { n: 0, precio: null }; u.n++
    if (u.precio == null && d.precio_unitario != null) u.precio = Number(d.precio_unitario)
    usos.set(k, u)
  }
  const conStock = variante === "huerta"
  const destinos: OpcionDestino[] = [
    ...(conStock ? [{ clave: "stock", label: "Queda en la huerta (stock)" }] : []),
    ...DESTINOS_FIJOS.filter((f) => f.clave !== "stock"),
    ...((cli.data ?? []) as { id: string; nombre: string; activo: boolean | null }[]).filter((c) => c.activo !== false).map((c) => ({ clave: `cliente:${c.id}`, label: c.nombre })),
    ...((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => ({ clave: `entorno:${e.id}`, label: `${e.nombre} (otro entorno)` })),
  ].map((o) => ({ ...o, usos: usos.get(o.clave)?.n ?? 0, ultimoPrecio: usos.get(o.clave)?.precio ?? null })).sort((a, b) => b.usos - a.usos)

  return { variante, superficieM2, items, cosechas, ventas, labores, destinos }
}
