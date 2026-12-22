"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import { insertarTareas } from "@/lib/actions/tareas"
import type { LineaDestino } from "@/lib/carga-diaria-config"

// Eventos del chiquero (porcinos). Cada uno tiene su forma de deshacerse.
type R = { error?: string }
type SB = Awaited<ReturnType<typeof createClient>>

async function ctx() {
  const session = await getSession()
  if (!session?.roles.length) return null
  return { escuelaId: session.roles[0].escuela_id, sb: await createClient() }
}
const hoy = () => new Date().toLocaleDateString("en-CA")
const sumarDias = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA") }
const grupo = () => Math.random().toString(36).slice(2, 10)
const listo = (entornoId: string): R => { revalidatePath(`/entornos/${entornoId}`); return {} }
function validarFecha(f: string): string | null {
  if (!f) return "Elegí el día"
  if (f > hoy()) return "La fecha no puede ser futura"
  return null
}

async function etiquetaAnimal(sb: SB, id: string) {
  const { data } = await sb.from("porcinos_animales").select("caravana, nombre").eq("id", id).maybeSingle()
  const a = data as { caravana: string; nombre: string | null } | null
  return a ? (a.nombre ? `${a.caravana} (${a.nombre})` : a.caravana) : "cerda"
}

// ── Parto ────────────────────────────────────────────────────────────
export async function registrarParto(i: { entornoId: string; cicloId: string | null; madreId: string; fecha: string; vivos: number; muertos: number }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  if (!i.madreId) return { error: "Elegí la cerda que parió" }
  if (!(i.vivos >= 0) || i.vivos + i.muertos <= 0) return { error: "Poné cuántos lechones nacieron" }

  // Una cerda no pare dos veces en menos de ~100 días: casi seguro se eligió mal la cerda.
  const { data: ultimoParto } = await c.sb.from("porcinos_reproduccion").select("fecha_parto_real")
    .eq("entorno_id", i.entornoId).eq("madre_id", i.madreId).not("fecha_parto_real", "is", null)
    .order("fecha_parto_real", { ascending: false }).limit(1).maybeSingle()
  const fUlt = (ultimoParto as { fecha_parto_real: string } | null)?.fecha_parto_real
  if (fUlt) {
    const entre = Math.round((new Date(i.fecha + "T12:00:00").getTime() - new Date(fUlt + "T12:00:00").getTime()) / 86_400_000)
    if (Math.abs(entre) < 100) {
      const nombre = await etiquetaAnimal(c.sb, i.madreId)
      return { error: `La ${nombre} ya parió el ${new Date(fUlt + "T12:00:00").toLocaleDateString("es-AR")} (hace ${Math.abs(entre)} días). ¿Elegiste bien la cerda? Si ese parto estaba mal, deshacelo desde “Lo que pasó”.` }
    }
  }

  // El parto se anota en el servicio que corresponde por fechas (gestación 100–130 días).
  const { data: abiertos } = await c.sb.from("porcinos_reproduccion").select("id, padre_id, fecha_servicio")
    .eq("entorno_id", i.entornoId).eq("madre_id", i.madreId).is("fecha_parto_real", null).not("fecha_servicio", "is", null)
    .order("fecha_servicio", { ascending: false })
  const abierto = ((abiertos ?? []) as { id: string; padre_id: string | null; fecha_servicio: string }[]).find((s) => {
    const d = Math.round((new Date(i.fecha + "T12:00:00").getTime() - new Date(s.fecha_servicio + "T12:00:00").getTime()) / 86_400_000)
    return d >= 100 && d <= 130
  }) ?? null
  const datos = { fecha_parto_real: i.fecha, cantidad_nacidos_vivos: i.vivos, cantidad_nacidos: i.vivos + i.muertos }
  let partoId: string
  let padreId: string | null = null
  if (abierto) {
    partoId = (abierto as { id: string }).id
    padreId = (abierto as { padre_id: string | null }).padre_id
    const { error } = await c.sb.from("porcinos_reproduccion").update(datos).eq("id", partoId)
    if (error) return { error: error.message }
  } else {
    const { data, error } = await c.sb.from("porcinos_reproduccion")
      .insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, madre_id: i.madreId, tipo_servicio: "natural" })
      .select("id").single()
    if (error) return { error: error.message }
    partoId = (data as { id: string }).id
  }

  if (i.vivos > 0) {
    const { data: madre } = await c.sb.from("porcinos_animales").select("caravana").eq("id", i.madreId).maybeSingle()
    const pref = `L-${(madre as { caravana: string } | null)?.caravana ?? "x"}-${i.fecha.slice(5).replace("-", "")}`
    const lechones = Array.from({ length: i.vivos }, (_, n) => ({
      escuela_id: c.escuelaId, entorno_id: i.entornoId, caravana: `${pref}-${String(n + 1).padStart(2, "0")}`,
      sexo: "sin_determinar", categoria: "lechon", fecha_nacimiento: i.fecha, fecha_ingreso: i.fecha,
      madre_id: i.madreId, padre_id: padreId, parto_id: partoId,
    }))
    const { error } = await c.sb.from("porcinos_animales").insert(lechones)
    if (error) return { error: `Se anotó el parto, pero no se pudieron crear los lechones: ${error.message}` }
    const nombre = await etiquetaAnimal(c.sb, i.madreId)
    await insertarTareas([
      { escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, titulo: `Hierro a lechones — ${nombre}`, descripcion: `Día 3 de vida. ${i.vivos} lechones.`, tipo: "sanidad", fecha_prevista: sumarDias(i.fecha, 3), prioridad: "alta", origen_tipo: "parto", origen_descripcion: nombre, individuo_id: partoId, individuo_tipo: "porcinos_parto" },
      { escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, titulo: `Destete — ${nombre}`, descripcion: "Día 21 de vida.", tipo: "reproduccion", fecha_prevista: sumarDias(i.fecha, 21), prioridad: "alta", origen_tipo: "parto", origen_descripcion: nombre, individuo_id: partoId, individuo_tipo: "porcinos_parto" },
    ]).catch(() => {})
  }
  return listo(i.entornoId)
}

export async function editarParto(i: { entornoId: string; partoId: string; fecha: string; muertos: number }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  const { data: p } = await c.sb.from("porcinos_reproduccion").select("cantidad_nacidos_vivos").eq("id", i.partoId).maybeSingle()
  const vivos = Number((p as { cantidad_nacidos_vivos: number | null } | null)?.cantidad_nacidos_vivos ?? 0)
  const { error } = await c.sb.from("porcinos_reproduccion").update({ fecha_parto_real: i.fecha, cantidad_nacidos: vivos + Math.max(0, i.muertos) }).eq("id", i.partoId)
  if (error) return { error: error.message }
  await c.sb.from("porcinos_animales").update({ fecha_nacimiento: i.fecha, fecha_ingreso: i.fecha }).eq("parto_id", i.partoId)
  return listo(i.entornoId)
}

/** Borrar un parto cargado por error: se van sus lechones y el ciclo vuelve a "servida". */
export async function borrarParto(entornoId: string, partoId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error: e1 } = await c.sb.from("porcinos_animales").delete().eq("parto_id", partoId)
  if (e1) return { error: `No se pudieron borrar los lechones (¿tienen sanidad o faena cargada?): ${e1.message}` }
  const { data: p } = await c.sb.from("porcinos_reproduccion").select("fecha_servicio").eq("id", partoId).maybeSingle()
  if ((p as { fecha_servicio: string | null } | null)?.fecha_servicio) {
    await c.sb.from("porcinos_reproduccion").update({ fecha_parto_real: null, cantidad_nacidos_vivos: null, cantidad_nacidos: null, fecha_destete: null, cantidad_destetados: null }).eq("id", partoId)
  } else {
    await c.sb.from("porcinos_reproduccion").delete().eq("id", partoId)
  }
  return listo(entornoId)
}

/** Un lechón más en la camada (se contó mal o apareció). */
export async function agregarLechon(entornoId: string, partoId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { data: p } = await c.sb.from("porcinos_reproduccion").select("madre_id, padre_id, fecha_parto_real, cantidad_nacidos_vivos, cantidad_nacidos").eq("id", partoId).maybeSingle()
  const parto = p as { madre_id: string; padre_id: string | null; fecha_parto_real: string; cantidad_nacidos_vivos: number | null; cantidad_nacidos: number | null } | null
  if (!parto) return { error: "No se encontró la camada" }
  const { count } = await c.sb.from("porcinos_animales").select("id", { count: "exact", head: true }).eq("parto_id", partoId)
  const { data: madre } = await c.sb.from("porcinos_animales").select("caravana").eq("id", parto.madre_id).maybeSingle()
  const n = (count ?? 0) + 1
  const caravana = `L-${(madre as { caravana: string } | null)?.caravana ?? "x"}-${parto.fecha_parto_real.slice(5).replace("-", "")}-${String(n).padStart(2, "0")}-${grupo().slice(0, 3)}`
  const { error } = await c.sb.from("porcinos_animales").insert({
    escuela_id: c.escuelaId, entorno_id: entornoId, caravana, sexo: "sin_determinar", categoria: "lechon",
    fecha_nacimiento: parto.fecha_parto_real, fecha_ingreso: parto.fecha_parto_real, madre_id: parto.madre_id, padre_id: parto.padre_id, parto_id: partoId,
  })
  if (error) return { error: error.message }
  await c.sb.from("porcinos_reproduccion").update({ cantidad_nacidos_vivos: (parto.cantidad_nacidos_vivos ?? 0) + 1, cantidad_nacidos: (parto.cantidad_nacidos ?? 0) + 1 }).eq("id", partoId)
  return listo(entornoId)
}

// ── Servicio / repite celo ───────────────────────────────────────────
export async function registrarServicio(i: { entornoId: string; cicloId: string | null; madreId: string; padreId: string | null; fecha: string; repiteCelo: boolean }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  if (!i.madreId) return { error: "Elegí la cerda" }
  if (i.repiteCelo) {
    // El servicio anterior no prendió.
    const { data: ant } = await c.sb.from("porcinos_reproduccion").select("id").eq("entorno_id", i.entornoId).eq("madre_id", i.madreId)
      .is("fecha_parto_real", null).order("created_at", { ascending: false }).limit(1).maybeSingle()
    if (ant) await c.sb.from("porcinos_reproduccion").update({ resultado_diagnostico: "repitio_celo", fecha_diagnostico: i.fecha }).eq("id", (ant as { id: string }).id)
  }
  const { error } = await c.sb.from("porcinos_reproduccion").insert({
    escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, madre_id: i.madreId, padre_id: i.padreId,
    tipo_servicio: "natural", fecha_servicio: i.fecha, fecha_parto_esperada: sumarDias(i.fecha, 114),
  })
  if (error) return { error: error.message }
  const nombre = await etiquetaAnimal(c.sb, i.madreId)
  await insertarTareas([
    { escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, titulo: `¿Repitió celo? — ${nombre}`, descripcion: "21 días después del servicio. Si repite celo, cargar un servicio nuevo marcando “repitió celo”.", tipo: "reproduccion", fecha_prevista: sumarDias(i.fecha, 21), prioridad: "normal", origen_tipo: "natural", origen_descripcion: nombre, individuo_id: i.madreId, individuo_tipo: "porcinos_animal" },
  ]).catch(() => {})
  return listo(i.entornoId)
}

export async function editarServicio(i: { entornoId: string; id: string; fecha: string; padreId: string | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  const { error } = await c.sb.from("porcinos_reproduccion").update({ fecha_servicio: i.fecha, padre_id: i.padreId, fecha_parto_esperada: sumarDias(i.fecha, 114) }).eq("id", i.id)
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarServicio(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { data } = await c.sb.from("porcinos_reproduccion").select("fecha_parto_real").eq("id", id).maybeSingle()
  if ((data as { fecha_parto_real: string | null } | null)?.fecha_parto_real) {
    await c.sb.from("porcinos_reproduccion").update({ fecha_servicio: null, fecha_parto_esperada: null }).eq("id", id)
  } else {
    await c.sb.from("porcinos_reproduccion").delete().eq("id", id)
  }
  return listo(entornoId)
}

// ── Bajas (murió, aplastado, descarte…) ─────────────────────────────
export async function registrarBajas(i: { entornoId: string; animalIds: string[]; fecha: string; motivo: string; observaciones?: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  if (!i.animalIds.length) return { error: "Elegí qué animal(es)" }
  const { error } = await c.sb.from("porcinos_animales")
    .update({ activo: false, motivo_baja: i.motivo || "murio", fecha_baja: i.fecha, ...(i.observaciones?.trim() ? { observaciones: i.observaciones.trim() } : {}) })
    .in("id", i.animalIds).eq("entorno_id", i.entornoId)
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function editarBaja(i: { entornoId: string; animalId: string; fecha: string; motivo: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  const { error } = await c.sb.from("porcinos_animales").update({ fecha_baja: i.fecha, motivo_baja: i.motivo }).eq("id", i.animalId)
  return error ? { error: error.message } : listo(i.entornoId)
}

/** Deshacer una baja: el animal vuelve a estar vivo. */
export async function deshacerBaja(entornoId: string, animalId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("porcinos_animales").update({ activo: true, motivo_baja: null, fecha_baja: null }).eq("id", animalId)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Destete ──────────────────────────────────────────────────────────
export async function registrarDestete(i: { entornoId: string; partoId: string; fecha: string; pesoPromedio: number | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  const { data: vivos } = await c.sb.from("porcinos_animales").select("id").eq("parto_id", i.partoId).eq("activo", true)
  const ids = ((vivos ?? []) as { id: string }[]).map((v) => v.id)
  const { error } = await c.sb.from("porcinos_reproduccion").update({ fecha_destete: i.fecha, cantidad_destetados: ids.length, peso_promedio_destete: i.pesoPromedio }).eq("id", i.partoId)
  if (error) return { error: error.message }
  if (ids.length) {
    const { error: e2 } = await c.sb.from("porcinos_animales").update({ categoria: "recria" }).in("id", ids)
    if (e2) { listo(i.entornoId); return { error: "Destete anotado. Para que pasen a “Recría” falta un ajuste en la base (SQL 20261017b): mientras tanto siguen figurando como lechones." } }
  }
  return listo(i.entornoId)
}

export async function deshacerDestete(entornoId: string, partoId: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  await c.sb.from("porcinos_reproduccion").update({ fecha_destete: null, cantidad_destetados: null, peso_promedio_destete: null }).eq("id", partoId)
  await c.sb.from("porcinos_animales").update({ categoria: "lechon" }).eq("parto_id", partoId).eq("categoria", "recria")
  return listo(entornoId)
}

// ── Sanidad (desparasitar, vacunar, hierro…) a uno o a varios ───────
export async function registrarSanidadGrupo(i: { entornoId: string; cicloId: string | null; animalIds: string[]; fecha: string; tipo: string; descripcion: string; producto: string; dosis: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  if (!i.animalIds.length) return { error: "Elegí a qué animales" }
  if (!i.descripcion.trim()) return { error: "Poné qué se aplicó" }
  const g = grupo()
  const { error } = await c.sb.from("porcinos_sanidad").insert(i.animalIds.map((id) => ({
    escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, animal_id: id, fecha: i.fecha,
    tipo: i.tipo, descripcion: i.descripcion.trim(), producto_veterinario: i.producto.trim() || null, dosis: i.dosis.trim() || null,
    cantidad_animales: i.animalIds.length, observaciones: `[g:${g}]`,
  })))
  return error ? { error: error.message } : listo(i.entornoId)
}

const filtroGrupo = (g: string) => `%[g:${g}]%`

export async function editarSanidadGrupo(i: { entornoId: string; grupo: string; fecha: string; descripcion: string; producto: string; dosis: string }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  const cambios = { fecha: i.fecha, descripcion: i.descripcion.trim(), producto_veterinario: i.producto.trim() || null, dosis: i.dosis.trim() || null }
  const q = c.sb.from("porcinos_sanidad").update(cambios).eq("entorno_id", i.entornoId)
  const { error } = i.grupo.length === 8 ? await q.like("observaciones", filtroGrupo(i.grupo)) : await q.eq("id", i.grupo)
  return error ? { error: error.message } : listo(i.entornoId)
}

export async function borrarSanidadGrupo(entornoId: string, g: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const q = c.sb.from("porcinos_sanidad").delete().eq("entorno_id", entornoId)
  const { error } = g.length === 8 ? await q.like("observaciones", filtroGrupo(g)) : await q.eq("id", g)
  return error ? { error: error.message } : listo(entornoId)
}

// ── Faena o venta en pie (con destinos, como la leche o los huevos) ──
export async function registrarFaenaVenta(i: {
  entornoId: string; cicloId: string | null; animalIds: string[]; fecha: string
  modo: "faena" | "en_pie"
  /** faena: kg de carne total. */
  kgCarne: number
  /** faena: kg por destino · en pie: animales por destino. */
  destinos: LineaDestino[]
  /** Quién lo compra y en cuántas cuotas paga (ej. lechón vendido por el kiosco). */
  comprador?: { nombre: string; telefono: string } | null
  cuotas?: number | null
}): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const e = validarFecha(i.fecha); if (e) return { error: e }
  if (!i.animalIds.length) return { error: "Elegí qué animales" }
  if (i.modo === "faena" && !(i.kgCarne > 0)) return { error: "Poné cuántos kg de carne salieron" }
  if (!i.cicloId) {
    const { data: cic } = await c.sb.from("ciclos_lectivos").select("id").eq("escuela_id", c.escuelaId).eq("activo", true).maybeSingle()
    i = { ...i, cicloId: (cic as { id: string } | null)?.id ?? null }
  }
  const g = grupo()
  const n = i.animalIds.length
  const lineas = i.destinos.filter((l) => l.cantidad > 0 && l.clave)
  const monto = lineas.reduce((s, l) => s + l.cantidad * (l.precioUnitario ?? 0), 0)
  const precioKg = i.modo === "faena" ? lineas.find((l) => l.precioUnitario != null)?.precioUnitario ?? null : null
  // Lechones faenados: el producto es "Lechón" (no "Cerdo")
  const { data: cats } = await c.sb.from("porcinos_animales").select("categoria").in("id", i.animalIds)
  const sonLechones = ((cats ?? []) as { categoria: string }[]).every((a) => a.categoria === "lechon")
  const venta = [
    i.comprador?.nombre.trim() ? `Compró: ${i.comprador.nombre.trim()}${i.comprador.telefono.trim() ? ` (${i.comprador.telefono.trim()})` : ""}` : null,
    i.cuotas && i.cuotas > 1 ? `paga en ${i.cuotas} cuotas` : i.cuotas === 1 ? "pago en 1 cuota" : null,
  ].filter(Boolean).join(" · ")

  const { error } = await c.sb.from("porcinos_faenas").insert(i.animalIds.map((id) => ({
    escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, animal_id: id, fecha: i.fecha,
    destino: i.modo === "faena" ? "faena" : "venta_en_pie",
    peso_canal_kg: i.modo === "faena" ? Math.round((i.kgCarne / n) * 100) / 100 : null,
    precio_kg: precioKg, monto_total: monto ? Math.round((monto / n) * 100) / 100 : null,
    observaciones: `[g:${g}]${venta ? " " + venta : ""}`,
  })))
  if (error) return { error: error.message }
  await c.sb.from("porcinos_animales").update({ activo: false, motivo_baja: i.modo === "faena" ? "faena" : "venta", fecha_baja: i.fecha }).in("id", i.animalIds)

  const producto = i.modo === "faena" ? (sonLechones ? "Lechón" : "Cerdo") : (sonLechones ? "Lechones en pie" : "Cerdos en pie")
  const unidad = i.modo === "faena" ? "kg" : "unidades"
  if (lineas.length) {
    const rows = []
    for (const l of lineas) {
      let clienteId: string | null = l.clave.startsWith("cliente:") ? l.clave.slice(8) : null
      if (l.clave === "nuevo" && l.nuevoNombre?.trim()) {
        const { data } = await c.sb.from("clientes").insert({ escuela_id: c.escuelaId, nombre: l.nuevoNombre.trim(), tipo: "otro", activo: true }).select("id").single()
        clienteId = (data as { id: string } | null)?.id ?? null
      }
      rows.push({
        escuela_id: c.escuelaId, entorno_id: i.entornoId, ciclo_lectivo_id: i.cicloId, fecha: i.fecha, producto, unidad,
        cliente_id: clienteId, es_comedor: l.clave === "comedor", es_stock: l.clave === "stock", es_descarte: l.clave === "descarte",
        destino_especial: l.clave === "kiosco" || l.clave === "cooperadora" || l.clave === "proyecto" ? l.clave : null,
        entorno_destino_id: l.clave.startsWith("entorno:") ? l.clave.slice(8) : null,
        cantidad: l.cantidad, precio_unitario: l.precioUnitario, observaciones: `[g:${g}] Porcinos${venta ? " · " + venta : ""}`,
      })
    }
    const { error: e2 } = await c.sb.from("distribuciones").insert(rows)
    if (e2) return { error: `Se anotó, pero falló guardar los destinos: ${e2.message}` }
  }
  if (i.modo === "faena") {
    const productoId = await findOrCreateProducto(c.sb, c.escuelaId, producto, "kg")
    const afuera = lineas.filter((l) => l.clave !== "stock").reduce((s, l) => s + l.cantidad, 0)
    await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: i.entornoId, productoId, delta: i.kgCarne - afuera })
    for (const l of lineas) if (l.clave.startsWith("entorno:")) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: l.clave.slice(8), productoId, delta: l.cantidad })
  }
  return listo(i.entornoId)
}

/** Deshacer una faena/venta: los animales vuelven, se borran sus destinos y se revierte el stock. */
export async function borrarFaenaGrupo(entornoId: string, g: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const esGrupo = g.length === 8
  const qf = c.sb.from("porcinos_faenas").select("id, animal_id, peso_canal_kg, destino").eq("entorno_id", entornoId)
  const { data: filas } = esGrupo ? await qf.like("observaciones", filtroGrupo(g)) : await qf.eq("id", g)
  const fs = (filas ?? []) as { id: string; animal_id: string | null; peso_canal_kg: number | null; destino: string | null }[]
  if (!fs.length) return { error: "No se encontró" }
  const kg = fs.reduce((s, f) => s + Number(f.peso_canal_kg ?? 0), 0)

  // Producto de carne de esta faena: "Lechón" si eran todos lechones, si no "Cerdo"
  const { data: cats } = await c.sb.from("porcinos_animales").select("categoria").in("id", fs.map((f) => f.animal_id).filter((x): x is string => !!x))
  const carne = ((cats ?? []) as { categoria: string }[]).length && ((cats ?? []) as { categoria: string }[]).every((a) => a.categoria === "lechon") ? "Lechón" : "Cerdo"
  let afuera = 0
  if (esGrupo) {
    const { data: dists } = await c.sb.from("distribuciones").select("id, cantidad, es_stock, entorno_destino_id, producto").eq("entorno_id", entornoId).like("observaciones", filtroGrupo(g))
    const ds = (dists ?? []) as { id: string; cantidad: number; es_stock: boolean; entorno_destino_id: string | null; producto: string }[]
    if (ds.length) {
      const productoId = await findOrCreateProducto(c.sb, c.escuelaId, carne, "kg")
      for (const d of ds) if (d.producto === carne && d.entorno_destino_id) await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId: d.entorno_destino_id, productoId, delta: -Number(d.cantidad) })
      afuera = ds.filter((d) => d.producto === carne && !d.es_stock).reduce((s, d) => s + Number(d.cantidad), 0)
      await c.sb.from("distribuciones").delete().in("id", ds.map((d) => d.id))
    }
  }
  if (kg) {
    const productoId = await findOrCreateProducto(c.sb, c.escuelaId, carne, "kg")
    await ajustarStock(c.sb, { escuelaId: c.escuelaId, entornoId, productoId, delta: -kg + afuera })
  }
  const animales = fs.map((f) => f.animal_id).filter((x): x is string => !!x)
  if (animales.length) await c.sb.from("porcinos_animales").update({ activo: true, motivo_baja: null, fecha_baja: null }).in("id", animales)
  await c.sb.from("porcinos_faenas").delete().in("id", fs.map((f) => f.id))
  return listo(entornoId)
}

// ── Animales: entrar, editar, borrar ─────────────────────────────────
export async function guardarAnimal(i: { entornoId: string; id?: string | null; caravana: string; nombre: string; categoria: string; sexo: string; fechaNacimiento: string | null }): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  if (!i.caravana.trim()) return { error: "Poné la caravana o un número para identificarlo" }
  const datos = { caravana: i.caravana.trim(), nombre: i.nombre.trim() || null, categoria: i.categoria, sexo: i.sexo, fecha_nacimiento: i.fechaNacimiento || null }
  const { error } = i.id
    ? await c.sb.from("porcinos_animales").update(datos).eq("id", i.id).eq("entorno_id", i.entornoId)
    : await c.sb.from("porcinos_animales").insert({ ...datos, escuela_id: c.escuelaId, entorno_id: i.entornoId, fecha_ingreso: hoy(), activo: true })
  if (error) {
    if (error.code === "23505") return { error: `Ya hay un animal con la caravana "${i.caravana}"` }
    if (error.message.includes("porcinos_categoria")) return { error: "Esa categoría todavía no está habilitada en la base (falta correr el SQL 20261017b). Elegí Madre, Padrillo, Lechón o Capón." }
    return { error: error.message }
  }
  return listo(i.entornoId)
}

/** Borrar del todo (solo para errores de carga). Para muertes usar "Baja". */
export async function borrarAnimal(entornoId: string, id: string): Promise<R> {
  const c = await ctx(); if (!c) return { error: "Tu sesión se cerró" }
  const { error } = await c.sb.from("porcinos_animales").delete().eq("id", id).eq("entorno_id", entornoId)
  if (error) return { error: "No se puede borrar porque tiene historia (partos, sanidad o faena). Usá “Dar de baja”." }
  return listo(entornoId)
}
