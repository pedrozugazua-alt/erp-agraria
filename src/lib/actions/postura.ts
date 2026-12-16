"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

type Result = { error?: string } | null

async function escuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

export async function ingresarLotePostura(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const cantidad = Number(formData.get("cantidad"))
  const categoria = (formData.get("categoria") as string) || "en_postura"
  const raza = (formData.get("raza") as string) || null
  const fecha_nacimiento = (formData.get("fecha_nacimiento") as string) || null
  const fecha_ingreso = (formData.get("fecha_ingreso") as string) || null
  const prefijo = ((formData.get("prefijo") as string) || "G").toUpperCase().trim()
  const observaciones = (formData.get("observaciones") as string) || null

  if (!cantidad || cantidad < 1 || cantidad > 2000) return { error: "Cantidad inválida (1–2000)" }

  const sb = await createClient()

  // Find next available numbers for this prefix to avoid duplicates
  const { data: existing } = await sb
    .from("postura_animales")
    .select("caravana")
    .eq("entorno_id", entorno_id)
    .like("caravana", `${prefijo}-%`)

  const usedNumbers = new Set<number>()
  for (const row of (existing ?? [])) {
    const match = row.caravana.match(/-(\d+)$/)
    if (match) usedNumbers.add(Number(match[1]))
  }

  const rows: object[] = []
  let n = 1
  while (rows.length < cantidad) {
    while (usedNumbers.has(n)) n++
    rows.push({
      escuela_id,
      entorno_id,
      caravana: `${prefijo}-${String(n).padStart(3, "0")}`,
      categoria,
      raza,
      fecha_nacimiento,
      fecha_ingreso,
      observaciones,
      activo: true,
    })
    usedNumbers.add(n)
    n++
  }

  const { error } = await sb.from("postura_animales").insert(rows)
  if (error) return { error: error.message }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarPosturaAnimal(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("postura_animales").insert({
    escuela_id,
    entorno_id,
    caravana: formData.get("caravana") as string,
    nombre: (formData.get("nombre") as string) || null,
    categoria: (formData.get("categoria") as string) || "en_postura",
    raza: (formData.get("raza") as string) || null,
    fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso: (formData.get("fecha_ingreso") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function editarPosturaAnimal(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("postura_animales").update({
    caravana: formData.get("caravana") as string,
    nombre: (formData.get("nombre") as string) || null,
    categoria: (formData.get("categoria") as string) || "en_postura",
    raza: (formData.get("raza") as string) || null,
    fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso: (formData.get("fecha_ingreso") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("animal_id") as string).eq("escuela_id", escuela_id)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarPosturaAnimal(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const sb = await createClient()
  await sb.from("postura_animales").delete()
    .eq("id", formData.get("animal_id") as string)
    .eq("escuela_id", escuela_id)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function darBajaPosturaAnimal(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return

  const entorno_id = formData.get("entorno_id") as string
  const animal_id = formData.get("animal_id") as string
  const sb = await createClient()
  await sb
    .from("postura_animales")
    .update({
      activo: false,
      motivo_baja: (formData.get("motivo_baja") as string) || "baja_manual",
      fecha_baja: new Date().toISOString().split("T")[0],
    })
    .eq("id", animal_id)

  revalidatePath(`/entornos/${entorno_id}`)
}

export async function registrarPosturaProduccion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null
  const sb = await createClient()

  // Un solo registro por día: si no, el saldo cuenta los huevos dos veces.
  const fechaNueva = formData.get("fecha") as string

  // No se puede registrar producción en el futuro: un año mal tipeado (12/12/2026
  // en vez de 12/09) descoloca el saldo, que se calcula hasta una fecha.
  const hoy = new Date().toISOString().slice(0, 10)
  if (fechaNueva > hoy) {
    return { error: "La fecha no puede ser futura. Revisá el día que estás cargando." }
  }

  const { data: yaExiste } = await sb.from("postura_produccion")
    .select("id").eq("entorno_id", entorno_id).eq("fecha", fechaNueva).maybeSingle()
  if (yaExiste) {
    const f = new Date(fechaNueva + "T12:00:00Z").toLocaleDateString("es-AR")
    return { error: `Ya hay un registro de postura del ${f}. Editá o eliminá ese registro en vez de cargar otro.` }
  }

  const { error } = await sb.from("postura_produccion").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    fecha: fechaNueva,
    huevos_totales: Number(formData.get("huevos_totales")),
    gallinas_activas: formData.get("gallinas_activas") ? Number(formData.get("gallinas_activas")) : null,
    huevos_cat_a: formData.get("huevos_cat_a") ? Number(formData.get("huevos_cat_a")) : null,
    huevos_cat_b: formData.get("huevos_cat_b") ? Number(formData.get("huevos_cat_b")) : null,
    rotos: formData.get("rotos") ? Number(formData.get("rotos")) : null,
    sucios: formData.get("sucios") ? Number(formData.get("sucios")) : null,
    destino: (formData.get("destino") as string) || null,
    precio_unidad: formData.get("precio_unidad") ? Number(formData.get("precio_unidad")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Distribuciones inline — si no hay líneas, los huevos quedan como saldo
  const fecha = fechaNueva
  const huevosTotales = Number(formData.get("huevos_totales"))
  const lineasStr = formData.get("distribuciones_lineas") as string
  type Linea = { es_descarte: boolean; es_stock: boolean; es_comedor: boolean; es_kiosco?: boolean; es_cooperadora?: boolean; es_proyecto?: boolean; entorno_destino_id?: string | null; cliente_id: string | null; nuevo_nombre: string | null; cantidad: number; precio_unitario: number | null }
  let lineas: Linea[] = []
  try { lineas = lineasStr ? JSON.parse(lineasStr) : [] } catch (_) { /* ignorar */ }
  const validas = lineas.filter((l) => l.cantidad > 0)
  const sb2 = await createClient()

  // Asegurar que "Huevos" esté en el catálogo
  const productoHuevosId = await findOrCreateProducto(sb2, escuela_id, "Huevos", "unidades")

  if (validas.length === 0) {
    // Sin salidas: los huevos quedan como saldo del gallinero. No se crea
    // distribución — el saldo es derivado (producción − entregas).
  } else {
    const rows = await Promise.all(
      validas.map(async (l) => {
        let clienteId = l.cliente_id
        const esEspecial = l.es_descarte || l.es_stock || l.es_comedor || l.es_kiosco || l.es_cooperadora || l.es_proyecto || !!l.entorno_destino_id
        if (!clienteId && l.nuevo_nombre && !esEspecial) {
          const { data } = await sb2.from("clientes").insert({
            escuela_id, nombre: l.nuevo_nombre, tipo: "otro", activo: true,
          }).select("id").single()
          clienteId = (data as { id: string } | null)?.id ?? null
        }
        const destinoEspecial = l.es_kiosco ? "kiosco" : l.es_cooperadora ? "cooperadora" : l.es_proyecto ? "proyecto" : null
        return { escuela_id, entorno_id, ciclo_lectivo_id: ciclo_lectivo_id || null, fecha, producto: "Huevos", unidad: "unidades", cliente_id: clienteId, es_descarte: l.es_descarte, es_stock: l.es_stock ?? false, es_comedor: l.es_comedor ?? false, destino_especial: destinoEspecial, entorno_destino_id: l.entorno_destino_id ?? null, cantidad: l.cantidad, precio_unitario: l.precio_unitario }
      })
    )
    const { error: distErr } = await sb2.from("distribuciones").insert(rows)
    if (distErr) return { error: `Postura guardada, pero falló registrar las salidas: ${distErr.message}` }
  }

  // Stock del entorno = saldo de huevos en mano: entra lo recolectado, sale lo entregado.
  // Las líneas "a stock" no son una salida (se quedan en el gallinero).
  const distribuidoAfuera = validas.filter((l) => !l.es_stock).reduce((s, l) => s + l.cantidad, 0)
  await ajustarStock(sb2, { escuelaId: escuela_id, entornoId: entorno_id, productoId: productoHuevosId, delta: huevosTotales - distribuidoAfuera })

  // Transferencia a otro entorno → suma al stock del receptor
  for (const l of validas) {
    if (l.entorno_destino_id) {
      await ajustarStock(sb2, { escuelaId: escuela_id, entornoId: l.entorno_destino_id, productoId: productoHuevosId, delta: l.cantidad })
    }
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function registrarPosturaAlimentacion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const tipoAlimento = (formData.get("tipo_alimento") as string)?.trim() || null
  const sb = await createClient()

  if (tipoAlimento) {
    await findOrCreateProducto(sb, escuela_id, tipoAlimento, "kg")
  }

  const { error } = await sb.from("postura_alimentacion").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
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

export async function eliminarPosturaProduccion(formData: FormData): Promise<void> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return
  const entorno_id = formData.get("entorno_id") as string
  const produccionId = formData.get("produccion_id") as string
  const sb = await createClient()

  // Revertir el saldo: sale lo que había entrado y vuelve lo que se había entregado ese día.
  const { data: prev } = await sb.from("postura_produccion").select("fecha, huevos_totales").eq("id", produccionId).maybeSingle()
  const huevos = prev ? Number((prev as { huevos_totales: number }).huevos_totales ?? 0) : 0
  const fecha = prev ? (prev as { fecha: string }).fecha : null

  // Las salidas de esa fecha se van con la producción que las originó, pero sólo
  // si no queda otra producción ese día (si no, serían salidas de la que queda).
  // Los ajustes de inventario nunca se tocan: no dependen de una producción.
  let entregado = 0
  if (fecha) {
    const { count: otras } = await sb.from("postura_produccion")
      .select("id", { count: "exact", head: true })
      .eq("entorno_id", entorno_id).eq("fecha", fecha).neq("id", produccionId)

    if (!otras) {
      const { data: dists } = await sb.from("distribuciones")
        .select("id, cantidad, es_stock, observaciones")
        .eq("entorno_id", entorno_id).eq("producto", "Huevos").eq("fecha", fecha)
      const borrables = (dists ?? []).filter((d) => !d.observaciones?.startsWith("Ajuste"))
      entregado = borrables.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad ?? 0), 0)
      if (borrables.length) {
        await sb.from("distribuciones").delete().in("id", borrables.map((d) => d.id))
      }
    }
  }

  await sb.from("postura_produccion").delete().eq("id", produccionId)

  const delta = -huevos + entregado
  if (delta) {
    const productoHuevosId = await findOrCreateProducto(sb, escuela_id, "Huevos", "unidades")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: productoHuevosId, delta })
  }
  revalidatePath(`/entornos/${entorno_id}`)
}

export async function editarPosturaProduccion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const entorno_id = formData.get("entorno_id") as string
  const produccionId = formData.get("produccion_id") as string

  // El editar no toca las distribuciones → ajusto el stock por la diferencia de huevos producidos.
  const { data: prev } = await sb.from("postura_produccion").select("fecha, huevos_totales").eq("id", produccionId).maybeSingle()
  const viejos = prev ? Number((prev as { huevos_totales: number }).huevos_totales ?? 0) : 0
  const fechaVieja = prev ? (prev as { fecha: string }).fecha : null
  const fechaNueva = formData.get("fecha") as string
  const nuevos = Number(formData.get("huevos_totales"))

  const { error } = await sb.from("postura_produccion").update({
    fecha:             fechaNueva,
    huevos_totales:    nuevos,
    gallinas_activas:  formData.get("gallinas_activas") ? Number(formData.get("gallinas_activas")) : null,
    huevos_cat_a:      formData.get("huevos_cat_a") ? Number(formData.get("huevos_cat_a")) : null,
    huevos_cat_b:      formData.get("huevos_cat_b") ? Number(formData.get("huevos_cat_b")) : null,
    rotos:             formData.get("rotos") ? Number(formData.get("rotos")) : null,
    sucios:            formData.get("sucios") ? Number(formData.get("sucios")) : null,
    destino:           (formData.get("destino") as string) || null,
    precio_unidad:     formData.get("precio_unidad") ? Number(formData.get("precio_unidad")) : null,
    observaciones:     (formData.get("observaciones") as string) || null,
  }).eq("id", produccionId)
  if (error) return { error: error.message }

  // Si se corrigió la fecha, las salidas de ese día se mudan con la producción
  // (salvo que quede otra producción en la fecha vieja). Los ajustes no se tocan.
  if (fechaVieja && fechaNueva && fechaNueva !== fechaVieja) {
    const { count: otras } = await sb.from("postura_produccion")
      .select("id", { count: "exact", head: true })
      .eq("entorno_id", entorno_id).eq("fecha", fechaVieja)
    if (!otras) {
      const { data: dists } = await sb.from("distribuciones").select("id, observaciones")
        .eq("entorno_id", entorno_id).eq("producto", "Huevos").eq("fecha", fechaVieja)
      const mover = (dists ?? []).filter((d) => !d.observaciones?.startsWith("Ajuste")).map((d) => d.id)
      if (mover.length) await sb.from("distribuciones").update({ fecha: fechaNueva }).in("id", mover)
    }
  }

  const delta = nuevos - viejos
  if (delta !== 0) {
    const productoHuevosId = await findOrCreateProducto(sb, escuela_id, "Huevos", "unidades")
    await ajustarStock(sb, { escuelaId: escuela_id, entornoId: entorno_id, productoId: productoHuevosId, delta })
  }

  revalidatePath(`/entornos/${entorno_id}`)
  return null
}

export async function eliminarPosturaAlimentacion(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("postura_alimentacion").delete().eq("id", formData.get("alimentacion_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarPosturaAlimentacion(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }
  const sb = await createClient()
  const tipoAlimento = (formData.get("tipo_alimento") as string)?.trim() || null
  if (tipoAlimento) await findOrCreateProducto(sb, escuela_id, tipoAlimento, "kg")
  const { error } = await sb.from("postura_alimentacion").update({
    fecha: formData.get("fecha") as string,
    tipo_alimento: tipoAlimento,
    kg_alimento: Number(formData.get("kg_alimento")),
    costo_total: formData.get("costo_total") ? Number(formData.get("costo_total")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("alimentacion_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarPosturaSanidad(formData: FormData): Promise<void> {
  if (!(await escuelaId())) return
  const sb = await createClient()
  await sb.from("postura_sanidad").delete().eq("id", formData.get("sanidad_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarPosturaSanidad(_prev: Result, formData: FormData): Promise<Result> {
  if (!(await escuelaId())) return { error: "No autorizado" }
  const sb = await createClient()
  const { error } = await sb.from("postura_sanidad").update({
    animal_id: (formData.get("animal_id") as string) || null,
    tipo: formData.get("tipo") as string,
    fecha: formData.get("fecha") as string,
    descripcion: formData.get("descripcion") as string,
    producto: (formData.get("producto") as string) || null,
    dosis: (formData.get("dosis") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("sanidad_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function registrarPosturaSanidad(_prev: Result, formData: FormData): Promise<Result> {
  const escuela_id = await escuelaId()
  if (!escuela_id) return { error: "No autorizado" }

  const entorno_id = formData.get("entorno_id") as string
  const ciclo_lectivo_id = formData.get("ciclo_lectivo_id") as string
  const sb = await createClient()
  const { error } = await sb.from("postura_sanidad").insert({
    escuela_id,
    entorno_id,
    ciclo_lectivo_id,
    animal_id: (formData.get("animal_id") as string) || null,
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
