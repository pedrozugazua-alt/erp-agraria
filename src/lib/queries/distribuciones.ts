import { createClient } from "@/lib/supabase/server"

export interface Distribucion {
  id: string
  cliente_id: string | null
  cliente_nombre: string | null
  cliente_tipo: string | null
  fecha: string
  producto: string
  cantidad: number
  unidad: string
  precio_unitario: number | null
  es_descarte: boolean
  es_comedor: boolean
  es_stock: boolean
  destino_especial: string | null
  /** Si la salida fue a otro entorno (ej. Tambo → Industria), su id y nombre. */
  entorno_destino_id: string | null
  entorno_destino_nombre: string | null
  /** Etiqueta de destino lista para mostrar (cubre comedor/kiosco/cooperadora/stock/descarte/cliente/otro entorno). */
  destino_label: string
  /** Tipo para colorear el chip de destino. */
  destino_tipo: string
  observaciones: string | null
}

/** Resuelve la etiqueta + tipo de destino de una distribución (los destinos especiales no tienen cliente). */
export function resolverDestino(d: {
  es_descarte: boolean | null
  es_comedor: boolean | null
  es_stock: boolean | null
  destino_especial: string | null
  entorno_destino_nombre?: string | null
  cliente_nombre: string | null
  cliente_tipo: string | null
}): { label: string; tipo: string } {
  if (d.es_descarte) return { label: "Descarte", tipo: "descarte" }
  if (d.entorno_destino_nombre) return { label: d.entorno_destino_nombre, tipo: "entorno" }
  if (d.es_comedor) return { label: "Comedor", tipo: "comedor" }
  if (d.destino_especial === "kiosco") return { label: "Kiosco", tipo: "kiosco" }
  if (d.destino_especial === "cooperadora") return { label: "Cooperadora", tipo: "cooperadora" }
  if (d.destino_especial === "proyecto") return { label: "Proyecto", tipo: "proyecto" }
  if (d.es_stock) return { label: "A stock", tipo: "stock" }
  if (d.cliente_nombre) {
    // Unifica los destinos especiales que además existen como cliente: si alguien
    // creó un cliente llamado "Kiosco"/"Comedor"/"Cooperadora" (o con ese tipo),
    // lo agrupamos con el destino especial en vez de mostrarlo duplicado.
    const n = d.cliente_nombre.trim().toLowerCase()
    const t = (d.cliente_tipo ?? "").toLowerCase()
    if (n === "kiosco" || n === "kiosco escolar" || t === "kiosco") return { label: "Kiosco", tipo: "kiosco" }
    if (n === "comedor" || n === "comedor escolar" || t === "comedor") return { label: "Comedor", tipo: "comedor" }
    if (n === "cooperadora" || t === "cooperadora") return { label: "Cooperadora", tipo: "cooperadora" }
    return { label: d.cliente_nombre, tipo: d.cliente_tipo ?? "otro" }
  }
  // Sin cliente y sin ningún flag = producción que no se distribuyó → quedó en el entorno.
  return { label: "A stock", tipo: "stock" }
}

export async function getDistribuciones(entornoId: string, cicloId: string): Promise<Distribucion[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("distribuciones")
    .select("*, clientes(nombre, tipo), entorno_destino:entornos!entorno_destino_id(nombre)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return (data ?? []).map((r) => {
    const cliente_nombre = (r.clientes as unknown as { nombre: string } | null)?.nombre ?? null
    const cliente_tipo = (r.clientes as unknown as { tipo: string } | null)?.tipo ?? null
    const entorno_destino_nombre = (r.entorno_destino as unknown as { nombre: string } | null)?.nombre ?? null
    const { label, tipo } = resolverDestino({
      es_descarte: r.es_descarte, es_comedor: r.es_comedor, es_stock: r.es_stock,
      destino_especial: r.destino_especial, entorno_destino_nombre, cliente_nombre, cliente_tipo,
    })
    return {
      id: r.id,
      cliente_id: r.cliente_id,
      cliente_nombre,
      cliente_tipo,
      fecha: r.fecha,
      producto: r.producto,
      cantidad: r.cantidad,
      unidad: r.unidad,
      precio_unitario: r.precio_unitario,
      es_descarte: r.es_descarte ?? false,
      es_comedor: r.es_comedor ?? false,
      es_stock: r.es_stock ?? false,
      destino_especial: r.destino_especial ?? null,
      entorno_destino_id: r.entorno_destino_id ?? null,
      entorno_destino_nombre,
      // Los ajustes de inventario no son una entrega real: se muestran aparte
      // para no confundirlos con un destino (ej. dos chips "Kiosco" el mismo día).
      destino_label: r.observaciones?.startsWith("Ajuste") ? "Ajuste" : label,
      destino_tipo: r.observaciones?.startsWith("Ajuste") ? "ajuste" : tipo,
      observaciones: r.observaciones,
    }
  })
}
