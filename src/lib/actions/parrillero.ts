"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { insertarTareas } from "@/lib/actions/tareas"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"
import { sincronizarEstadoLote, kgFaena } from "@/lib/actions/_lote-parrillero"

type Result = { error?: string } | null

async function escuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}


export async function getLotesActivosParrillero(entornoId: string): Promise<{ id: string; nombre: string }[]> {
  const session = await getSession()
  if (!session?.roles.length) return []
  const sb = await createClient()
  const { data } = await sb
    .from("parrillero_lotes")
    .select("id, nombre")
    .eq("entorno_id", entornoId)
    .eq("escuela_id", session.roles[0].escuela_id)
    .eq("estado", "activo")
    .order("fecha_ingreso", { ascending: false })
  return (data ?? []) as { id: string; nombre: string }[]
}

export async function crearGalpon(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("parrillero_galpones").insert({
    escuela_id,
    entorno_id,
    nombre: formData.get("nombre") as string,
    capacidad: formData.get("capacidad") ? Number(formData.get("capacidad")) : null,
    estado: (formData.get("estado") as string) || "libre",
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarGalpon(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const sb = await createClient()
  const { error } = await sb.from("parrillero_galpones").update({
    nombre: formData.get("nombre") as string,
    capacidad: formData.get("capacidad") ? Number(formData.get("capacidad")) : null,
    estado: (formData.get("estado") as string) || "libre",
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("galpon_id") as string).eq("escuela_id", escuela_id)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarGalpon(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  await sb.from("parrillero_galpones").delete()
    .eq("id", formData.get("galpon_id") as string)
    .eq("escuela_id", escuela_id)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function crearLote(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const galpon_id = (formData.get("galpon_id") as string) || null

  const sb = await createClient()
  const { data: loteData, error } = await sb.from("parrillero_lotes").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    galpon_id,
    nombre: formData.get("nombre") as string,
    raza: (formData.get("raza") as string) || null,
    proveedor: (formData.get("proveedor") as string) || null,
    fecha_ingreso: formData.get("fecha_ingreso") as string,
    cantidad_inicial: Number(formData.get("cantidad_inicial")),
    peso_ingreso_gr: formData.get("peso_ingreso_gr") ? Number(formData.get("peso_ingreso_gr")) : null,
    costo_pollos_bb: formData.get("costo_pollos_bb") ? Number(formData.get("costo_pollos_bb")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).select("id").single()

  if (error) return { error: error.message }

  // Auto-generate coccidiostatic task at day 14 — linked to the lote
  const fechaIngreso = formData.get("fecha_ingreso") as string
  const nombreLote = formData.get("nombre") as string
  const cicloId = (formData.get("ciclo_lectivo_id") as string) || null
  if (fechaIngreso) {
    await insertarTareas([{
      escuela_id,
      entorno_id: entorno_id,
      ciclo_lectivo_id: cicloId,
      titulo: `Aplicar coccidiostato — Lote ${nombreLote}`,
      descripcion: "Día 14 de vida: aplicación de coccidiostato según protocolo sanitario del lote",
      tipo: "sanidad",
      fecha_prevista: addDays(fechaIngreso, 14),
      prioridad: "alta",
      origen_tipo: "lote_parrillero",
      origen_descripcion: `Lote: ${nombreLote} (ingreso: ${fechaIngreso})`,
      individuo_id: loteData?.id ?? null,
      individuo_tipo: "parrillero_lote",
    }])
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarLote(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const lote_id = formData.get("lote_id") as string
  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("parrillero_lotes").update({
    nombre: formData.get("nombre") as string,
    raza: (formData.get("raza") as string) || null,
    proveedor: (formData.get("proveedor") as string) || null,
    galpon_id: (formData.get("galpon_id") as string) || null,
    fecha_ingreso: formData.get("fecha_ingreso") as string,
    cantidad_inicial: Number(formData.get("cantidad_inicial")),
    peso_ingreso_gr: formData.get("peso_ingreso_gr") ? Number(formData.get("peso_ingreso_gr")) : null,
    estado: (formData.get("estado") as string) || "activo",
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", lote_id).eq("escuela_id", escuela_id)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarLote(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  await sb.from("parrillero_lotes").delete()
    .eq("id", formData.get("lote_id") as string)
    .eq("escuela_id", escuela_id)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function actualizarCostosLote(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }

  const lote_id   = formData.get("lote_id") as string
  const entorno_id= formData.get("entorno_id") as string
  const n = (k: string) => { const v = formData.get(k) as string; return v ? Number(v) : null }

  const sb = await createClient()
  const { error } = await sb.from("parrillero_lotes").update({
    costo_pollos_bb:  n("costo_pollos_bb"),
    costo_sanitarios: n("costo_sanitarios"),
    costo_operario:   n("costo_operario"),
    costo_transporte: n("costo_transporte"),
    costo_otros:      n("costo_otros"),
  }).eq("id", lote_id)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarBaja(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("parrillero_mortalidad").insert({
    escuela_id,
    lote_id: formData.get("lote_id") as string,
    fecha: formData.get("fecha") as string,
    cantidad: Number(formData.get("cantidad")),
    causa: (formData.get("causa") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  await sincronizarEstadoLote(sb, formData.get("lote_id") as string)
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarMortandad(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const entorno_id = formData.get("entorno_id") as string
  const cantidad = Number(formData.get("cantidad"))
  if (!(cantidad >= 1)) return { error: "La cantidad debe ser 1 o más" }
  const sb = await createClient()
  const { data: upd, error } = await sb.from("parrillero_mortalidad").update({
    fecha: formData.get("fecha") as string,
    cantidad,
    causa: (formData.get("causa") as string) || null,
  }).eq("id", formData.get("baja_id") as string).eq("escuela_id", escuela_id).select("lote_id")
  if (error) return { error: error.message }
  await sincronizarEstadoLote(sb, (upd?.[0] as { lote_id: string } | undefined)?.lote_id)
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarMortandad(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const { data: del } = await sb.from("parrillero_mortalidad").delete()
    .eq("id", formData.get("baja_id") as string).eq("escuela_id", escuela_id).select("lote_id")
  await sincronizarEstadoLote(sb, (del?.[0] as { lote_id: string } | undefined)?.lote_id)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function registrarPesada(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("parrillero_pesadas").insert({
    escuela_id,
    lote_id: formData.get("lote_id") as string,
    fecha: formData.get("fecha") as string,
    cantidad_pesadas: Number(formData.get("cantidad_pesadas")),
    peso_promedio_gr: Number(formData.get("peso_promedio_gr")),
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarAlimentacionParrillero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null
  const sb = await createClient()

  // Soporta multi-línea: si viene "lineas" como JSON, inserta N filas. Si no, una sola fila clásica.
  const lineasStr = formData.get("lineas") as string
  if (lineasStr) {
    type Linea = { tipo_alimento: string; kg_alimento: number; costo_total?: number | null }
    let lineas: Linea[] = []
    try { lineas = JSON.parse(lineasStr) } catch { return { error: "Error parseando líneas" } }
    const validas = lineas.filter((l) => l.tipo_alimento?.trim() && l.kg_alimento > 0)
    if (!validas.length) return { error: "Cargá al menos un alimento con kg > 0" }

    for (const l of validas) {
      await findOrCreateProducto(sb, escuela_id, l.tipo_alimento.trim(), "kg")
    }

    const fecha = (formData.get("fecha") as string) || new Date().toISOString().split("T")[0]
    const lote_id = (formData.get("lote_id") as string) || null
    const rows = validas.map((l) => ({
      escuela_id, entorno_id, ciclo_lectivo_id, lote_id, fecha,
      tipo_alimento: l.tipo_alimento.trim(),
      kg_alimento: l.kg_alimento,
      costo_total: l.costo_total ?? null,
      observaciones: (formData.get("observaciones") as string) || null,
    }))
    const { error } = await sb.from("parrillero_alimentacion").insert(rows)
    if (error) return { error: error.message }
    revalidatePath(`/entornos/${entorno_id}`)
    return null
  }

  const tipoAlimento = (formData.get("tipo_alimento") as string)?.trim() || null
  if (tipoAlimento) await findOrCreateProducto(sb, escuela_id, tipoAlimento, "kg")

  const { error } = await sb.from("parrillero_alimentacion").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    lote_id: (formData.get("lote_id") as string) || null,
    fecha: formData.get("fecha") as string,
    tipo_alimento: tipoAlimento,
    kg_alimento: Number(formData.get("kg_alimento")),
    costo_total: formData.get("costo_total") ? Number(formData.get("costo_total")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarAlimentacionParrillero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const sb = await createClient()
  const tipoAlimento = (formData.get("tipo_alimento") as string)?.trim() || null
  if (tipoAlimento) await findOrCreateProducto(sb, escuela_id, tipoAlimento, "kg")

  const { error } = await sb.from("parrillero_alimentacion").update({
    fecha: formData.get("fecha") as string,
    lote_id: (formData.get("lote_id") as string) || null,
    tipo_alimento: tipoAlimento,
    kg_alimento: Number(formData.get("kg_alimento")),
    costo_total: formData.get("costo_total") ? Number(formData.get("costo_total")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("alimentacion_id") as string).eq("escuela_id", escuela_id)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarAlimentacionParrillero(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("parrillero_alimentacion").delete().eq("id", formData.get("alimentacion_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function registrarSanidadParrillero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("parrillero_sanidad").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    lote_id: (formData.get("lote_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    producto: (formData.get("producto") as string) || null,
    dosis: (formData.get("dosis") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarFaenaParrillero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const lote_id = formData.get("lote_id") as string
  const fecha_faena = formData.get("fecha_faena") as string

  const sb = await createClient()
  const { error } = await sb.from("parrillero_faenas").insert({
    escuela_id,
    lote_id,
    fecha_faena,
    cantidad_faenados: Number(formData.get("cantidad_faenados")),
    peso_vivo_total_kg: formData.get("peso_vivo_total_kg") ? Number(formData.get("peso_vivo_total_kg")) : null,
    peso_canal_total_kg: formData.get("peso_canal_total_kg") ? Number(formData.get("peso_canal_total_kg")) : null,
    destino: (formData.get("destino") as string) || null,
    precio_kg: formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Faena → stock del entorno. El pollo faenado queda congelado hasta que se
  // entrega (comedor/kiosco), así que se contabiliza en kg: es la unidad con la
  // que salen las distribuciones, y si no coinciden el stock nunca se descuenta.
  const pesoCanal = formData.get("peso_canal_total_kg") ? Number(formData.get("peso_canal_total_kg")) : null
  const pesoVivo = formData.get("peso_vivo_total_kg") ? Number(formData.get("peso_vivo_total_kg")) : null
  const kgFaenados = pesoCanal ?? pesoVivo ?? 0
  if (kgFaenados > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Pollo", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: kgFaenados })
  }

  await sincronizarEstadoLote(sb, lote_id)

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarSanidadParrillero(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("parrillero_sanidad").delete().eq("id", formData.get("sanidad_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarSanidadParrillero(
  _prev: Result,
  formData: FormData
): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("parrillero_sanidad").update({
    tipo:         formData.get("tipo") as string,
    fecha:        formData.get("fecha") as string,
    descripcion:  formData.get("descripcion") as string,
    lote_id:      (formData.get("lote_id") as string) || null,
    producto:     (formData.get("producto") as string) || null,
    dosis:        (formData.get("dosis") as string) || null,
    observaciones:(formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("sanidad_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function editarFaenaParrillero(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const sb = await createClient()
  const entorno_id = formData.get("entorno_id") as string
  const faenaId = formData.get("faena_id") as string

  // Kg previos para ajustar el stock de Pollo (en kg, igual que al registrar)
  const { data: prev } = await sb.from("parrillero_faenas").select("lote_id, peso_canal_total_kg, peso_vivo_total_kg").eq("id", faenaId).maybeSingle()
  const prevRow = prev as { lote_id: string; peso_canal_total_kg: number | null; peso_vivo_total_kg: number | null } | null
  const nuevos = Number(formData.get("cantidad_faenados"))
  const num = (k: string) => (formData.get(k) ? Number(formData.get(k)) : null)

  const { error } = await sb.from("parrillero_faenas").update({
    fecha_faena: formData.get("fecha_faena") as string,
    cantidad_faenados: nuevos,
    peso_vivo_total_kg: formData.get("peso_vivo_total_kg") ? Number(formData.get("peso_vivo_total_kg")) : null,
    peso_canal_total_kg: formData.get("peso_canal_total_kg") ? Number(formData.get("peso_canal_total_kg")) : null,
    destino: (formData.get("destino") as string) || null,
    precio_kg: formData.get("precio_kg") ? Number(formData.get("precio_kg")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", faenaId).eq("escuela_id", escuela_id)

  if (error) return { error: error.message }

  const delta = kgFaena({ peso_canal_total_kg: num("peso_canal_total_kg"), peso_vivo_total_kg: num("peso_vivo_total_kg") }) - kgFaena(prevRow)
  if (delta !== 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Pollo", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta })
  }
  await sincronizarEstadoLote(sb, prevRow?.lote_id)

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarFaenaParrillero(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  const entorno_id = formData.get("entorno_id") as string
  const faenaId = formData.get("faena_id") as string

  // Revertir el stock de Pollo (kg) que sumó esta faena
  const { data: prev } = await sb.from("parrillero_faenas").select("lote_id, peso_canal_total_kg, peso_vivo_total_kg").eq("id", faenaId).maybeSingle()
  const prevRow = prev as { lote_id: string; peso_canal_total_kg: number | null; peso_vivo_total_kg: number | null } | null
  const kg = kgFaena(prevRow)
  if (kg > 0) {
    const productoId = await findOrCreateProducto(sb, escuela_id, "Pollo", "kg")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId, delta: -kg })
  }

  await sb.from("parrillero_faenas").delete().eq("id", faenaId)
  await sincronizarEstadoLote(sb, prevRow?.lote_id)
  revalidatePath(`/entornos/${entorno_id}`)
}
