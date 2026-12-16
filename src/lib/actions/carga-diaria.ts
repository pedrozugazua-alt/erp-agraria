"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import { eliminarTamboProduccion } from "@/lib/actions/tambo"
import { eliminarPosturaProduccion } from "@/lib/actions/postura"
import { CARGAS, type ConfigCarga, type LineaDestino, type TipoCarga } from "@/lib/carga-diaria-config"

type SB = Awaited<ReturnType<typeof createClient>>

export interface GuardarCargaInput {
  tipo: TipoCarga
  entornoId: string
  cicloId: string | null
  /** Con id = editar ese registro (mismo formulario, misma lógica). */
  id?: string | null
  fecha: string
  turno?: string | null
  cantidad: number
  animales?: number | null
  observaciones?: string | null
  destinos: LineaDestino[]
}

function revalidar(entornoId: string) {
  revalidatePath(`/entornos/${entornoId}`)
  revalidatePath(`/cargar/${entornoId}`)
  revalidatePath("/cargar")
  revalidatePath("/dashboard")
}

/** Inserta las salidas del día y mueve el stock (producido − lo que sale). */
async function aplicarSalidas(
  sb: SB, cfg: ConfigCarga,
  ctx: { escuelaId: string; entornoId: string; cicloId: string | null; fecha: string },
  cantidad: number, destinos: LineaDestino[]
): Promise<string | null> {
  const productoId = await findOrCreateProducto(sb, ctx.escuelaId, cfg.producto, cfg.productoUnidad)
  const validas = destinos.filter((l) => Number(l.cantidad) > 0 && l.clave)
  const base = { escuela_id: ctx.escuelaId, entorno_id: ctx.entornoId, ciclo_lectivo_id: ctx.cicloId, fecha: ctx.fecha, producto: cfg.producto, unidad: cfg.productoUnidad }

  if (!validas.length) {
    if (cfg.sinDestinosVaAStock) {
      const { error } = await sb.from("distribuciones").insert({ ...base, es_stock: true, es_descarte: false, es_comedor: false, cantidad, precio_unitario: null, cliente_id: null })
      if (error) return error.message
    }
  } else {
    const rows = []
    for (const l of validas) {
      let clienteId: string | null = l.clave.startsWith("cliente:") ? l.clave.slice(8) : null
      if (l.clave === "nuevo" && l.nuevoNombre?.trim()) {
        const { data } = await sb.from("clientes").insert({ escuela_id: ctx.escuelaId, nombre: l.nuevoNombre.trim(), tipo: "otro", activo: true }).select("id").single()
        clienteId = (data as { id: string } | null)?.id ?? null
      }
      rows.push({
        ...base,
        cliente_id: clienteId,
        es_comedor: l.clave === "comedor",
        es_stock: l.clave === "stock",
        es_descarte: l.clave === "descarte",
        destino_especial: l.clave === "kiosco" || l.clave === "cooperadora" || l.clave === "proyecto" ? l.clave : null,
        entorno_destino_id: l.clave.startsWith("entorno:") ? l.clave.slice(8) : null,
        cantidad: Number(l.cantidad),
        precio_unitario: l.precioUnitario,
      })
    }
    const { error } = await sb.from("distribuciones").insert(rows)
    if (error) return error.message
  }

  const afuera = validas.filter((l) => l.clave !== "stock").reduce((s, l) => s + Number(l.cantidad), 0)
  await ajustarStock(sb, { escuelaId: ctx.escuelaId, entornoId: ctx.entornoId, productoId, delta: cantidad - afuera })
  for (const l of validas) {
    if (l.clave.startsWith("entorno:")) {
      await ajustarStock(sb, { escuelaId: ctx.escuelaId, entornoId: l.clave.slice(8), productoId, delta: Number(l.cantidad) })
    }
  }
  return null
}

/** Deshace las salidas de un día (no los ajustes de inventario) y el stock que movieron. */
async function revertirDia(
  sb: SB, cfg: ConfigCarga,
  ctx: { escuelaId: string; entornoId: string; fecha: string }, cantidadProducida: number
) {
  const productoId = await findOrCreateProducto(sb, ctx.escuelaId, cfg.producto, cfg.productoUnidad)
  const { data } = await sb.from("distribuciones").select("id, cantidad, es_stock, entorno_destino_id, observaciones")
    .eq("entorno_id", ctx.entornoId).eq("producto", cfg.producto).eq("fecha", ctx.fecha)
  const borrables = ((data ?? []) as { id: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null; observaciones: string | null }[])
    .filter((d) => !d.observaciones?.startsWith("Ajuste"))
  const entregado = borrables.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad), 0)
  if (borrables.length) await sb.from("distribuciones").delete().in("id", borrables.map((d) => d.id))
  await ajustarStock(sb, { escuelaId: ctx.escuelaId, entornoId: ctx.entornoId, productoId, delta: -cantidadProducida + entregado })
  for (const d of borrables) {
    if (d.entorno_destino_id) await ajustarStock(sb, { escuelaId: ctx.escuelaId, entornoId: d.entorno_destino_id, productoId, delta: -Number(d.cantidad) })
  }
}

export async function guardarCarga(input: GuardarCargaInput): Promise<{ error?: string; id?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Tu sesión se cerró. Volvé a entrar." }
  const escuelaId = session.roles[0].escuela_id
  const cfg = CARGAS[input.tipo]
  if (!cfg) return { error: "Tipo de carga desconocido" }

  const hoy = new Date().toLocaleDateString("en-CA")
  if (!input.fecha) return { error: "Elegí el día" }
  if (input.fecha > hoy) return { error: "La fecha no puede ser futura. Revisá el día." }
  if (!(input.cantidad > 0)) return { error: `Poné cuántos ${cfg.unidad}` }
  if (input.destinos.some((l) => l.clave === "nuevo" && !l.nuevoNombre?.trim())) return { error: "Escribí el nombre del destino nuevo" }

  const sb = await createClient()

  if (cfg.unicoPorDia) {
    let q = sb.from(cfg.tabla).select("id").eq("entorno_id", input.entornoId).eq("fecha", input.fecha)
    if (input.id) q = q.neq("id", input.id)
    const { data: ya } = await q.limit(1)
    if (ya?.length) {
      const f = new Date(input.fecha + "T12:00:00").toLocaleDateString("es-AR")
      return { error: `Ya hay una carga del ${f}. Abrila desde "Lo cargado" para corregirla.` }
    }
  }

  const fila: Record<string, unknown> = {
    fecha: input.fecha,
    [cfg.colCantidad]: input.cantidad,
    [cfg.colAnimales]: input.animales ?? null,
    observaciones: input.observaciones?.trim() || null,
  }
  if (cfg.conTurno) fila.turno = input.turno || "total"
  // Postura guarda el precio por huevo de la venta (lo usan los montos del tab).
  if (input.tipo === "postura") fila.precio_unidad = input.destinos.find((l) => l.precioUnitario != null)?.precioUnitario ?? null

  const ctxBase = { escuelaId, entornoId: input.entornoId, cicloId: input.cicloId }

  if (input.id) {
    const { data: prev } = await sb.from(cfg.tabla).select(`fecha, ${cfg.colCantidad}`).eq("id", input.id).eq("entorno_id", input.entornoId).maybeSingle()
    if (!prev) return { error: "No se encontró la carga a corregir" }
    const p = prev as unknown as Record<string, unknown>
    const fechaVieja = String(p.fecha)
    const cantVieja = Number(p[cfg.colCantidad] ?? 0)
    const { count: otros } = await sb.from(cfg.tabla).select("id", { count: "exact", head: true })
      .eq("entorno_id", input.entornoId).eq("fecha", fechaVieja).neq("id", input.id)

    const { error } = await sb.from(cfg.tabla).update(fila).eq("id", input.id)
    if (error) return { error: error.message }

    if (!otros) {
      // Mismo formulario, misma lógica: se deshace el día viejo y se aplica el nuevo.
      await revertirDia(sb, cfg, { escuelaId, entornoId: input.entornoId, fecha: fechaVieja }, cantVieja)
      const e = await aplicarSalidas(sb, cfg, { ...ctxBase, fecha: input.fecha }, input.cantidad, input.destinos)
      if (e) return { error: `Se corrigió, pero falló guardar los destinos: ${e}` }
    } else {
      // Día compartido (otro turno): los destinos son del día, no se tocan acá.
      const productoId = await findOrCreateProducto(sb, escuelaId, cfg.producto, cfg.productoUnidad)
      if (input.cantidad !== cantVieja) await ajustarStock(sb, { escuelaId, entornoId: input.entornoId, productoId, delta: input.cantidad - cantVieja })
    }
    revalidar(input.entornoId)
    return { id: input.id }
  }

  const { data: nuevo, error } = await sb.from(cfg.tabla)
    .insert({ ...fila, escuela_id: escuelaId, entorno_id: input.entornoId, ciclo_lectivo_id: input.cicloId })
    .select("id").single()
  if (error) return { error: error.message }
  const e = await aplicarSalidas(sb, cfg, { ...ctxBase, fecha: input.fecha }, input.cantidad, input.destinos)
  if (e) return { error: `Se guardó, pero falló registrar los destinos: ${e}` }
  revalidar(input.entornoId)
  return { id: (nuevo as { id: string }).id }
}

/** Borrar (y "Deshacer" recién guardado): usa la lógica de borrado de cada módulo. */
export async function borrarCarga(tipo: TipoCarga, entornoId: string, id: string): Promise<{ error?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Tu sesión se cerró. Volvé a entrar." }
  const fd = new FormData()
  fd.set("entorno_id", entornoId)
  fd.set("produccion_id", id)
  if (tipo === "ordene") await eliminarTamboProduccion(fd)
  else await eliminarPosturaProduccion(fd)
  revalidar(entornoId)
  return {}
}
