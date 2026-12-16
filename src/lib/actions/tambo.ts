"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { insertarTareas } from "@/lib/actions/tareas"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

type ActionResult = { error: string } | null

export async function editarAnimalTambo(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const animalId  = formData.get("animal_id") as string
  const entornoId = formData.get("entorno_id") as string

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_animales").update({
    nombre:           (formData.get("nombre") as string) || null,
    categoria:        formData.get("categoria") as string,
    raza:             (formData.get("raza") as string) || null,
    fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso:    (formData.get("fecha_ingreso") as string) || null,
    observaciones:    (formData.get("observaciones") as string) || null,
    id_oficial:       (formData.get("id_oficial") as string) || null,
    procedencia:      (formData.get("procedencia") as string) || null,
    biotopo:          (formData.get("biotopo") as string) || null,
  }).eq("id", animalId)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarTamboAnimal(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const caravana  = formData.get("caravana") as string
  const sexo      = formData.get("sexo") as string
  const categoria = formData.get("categoria") as string

  if (!caravana || !sexo || !categoria) return { error: "Caravana, sexo y categoría son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_animales").insert({
    escuela_id:       escuelaId,
    entorno_id:       entornoId,
    caravana,
    nombre:           (formData.get("nombre") as string) || null,
    sexo,
    categoria,
    raza:             (formData.get("raza") as string) || null,
    fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso:    (formData.get("fecha_ingreso") as string) || new Date().toISOString().split("T")[0],
    observaciones:    (formData.get("observaciones") as string) || null,
    id_oficial:       (formData.get("id_oficial") as string) || null,
    procedencia:      (formData.get("procedencia") as string) || null,
    biotopo:          (formData.get("biotopo") as string) || null,
  })

  if (error) {
    if (error.code === "23505") return { error: `Ya existe un animal con caravana "${caravana}"` }
    return { error: error.message }
  }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function darBajaTamboAnimal(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return

  const animalId  = formData.get("animal_id") as string
  const entornoId = formData.get("entorno_id") as string
  const motivo    = formData.get("motivo_baja") as string

  const supabase = await createClient()
  await supabase.from("tambo_animales").update({
    activo:      false,
    motivo_baja: motivo || null,
    fecha_baja:  new Date().toISOString().split("T")[0],
  }).eq("id", animalId)

  revalidatePath(`/entornos/${entornoId}`)
}

export async function registrarTamboPesada(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const animalId  = formData.get("animal_id") as string
  const pesoStr   = formData.get("peso_kg") as string
  if (!pesoStr) return { error: "El peso es obligatorio" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_pesadas").insert({
    escuela_id:    escuelaId,
    entorno_id:    entornoId,
    animal_id:     animalId,
    fecha:         (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    peso_kg:       Number(pesoStr),
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarProduccion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId   = formData.get("ciclo_lectivo_id") as string
  const litrosStr = formData.get("litros") as string
  if (!litrosStr) return { error: "Los litros son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_produccion").insert({
    escuela_id:       escuelaId,
    entorno_id:       entornoId,
    ciclo_lectivo_id: cicloId || null,
    fecha:            (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    turno:            (formData.get("turno") as string) || "total",
    litros:           Number(litrosStr),
    vacas_en_ordeño:  formData.get("vacas_en_ordeño") ? Number(formData.get("vacas_en_ordeño")) : null,
    destino:          (formData.get("destino") as string) || null,
    precio_litro:     formData.get("precio_litro") ? Number(formData.get("precio_litro")) : null,
    observaciones:    (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Distribuciones inline — si no hay líneas, va todo a stock del entorno
  const fecha = (formData.get("fecha") as string) || new Date().toISOString().split("T")[0]
  const lineasStr = formData.get("distribuciones_lineas") as string
  type Linea = { es_descarte: boolean; es_stock: boolean; es_comedor: boolean; es_kiosco?: boolean; es_cooperadora?: boolean; es_proyecto?: boolean; entorno_destino_id?: string | null; cliente_id: string | null; nuevo_nombre: string | null; cantidad: number; precio_unitario: number | null }
  let lineas: Linea[] = []
  try { lineas = lineasStr ? JSON.parse(lineasStr) : [] } catch (_) { /* ignorar */ }
  const validas = lineas.filter((l) => l.cantidad > 0)

  // Asegurar que "Leche" esté en el catálogo para autocompletado en ventas
  const productoLecheId = await findOrCreateProducto(supabase, escuelaId, "Leche", "L")

  if (validas.length === 0) {
    // Sin distribución manual → todo va a stock (sin flag = "a stock" al mostrarse)
    const { error: distErr } = await supabase.from("distribuciones").insert({
      escuela_id: escuelaId, entorno_id: entornoId, ciclo_lectivo_id: cicloId || null,
      fecha, producto: "Leche", unidad: "L",
      es_stock: true, es_descarte: false, es_comedor: false,
      cantidad: Number(litrosStr), precio_unitario: null, cliente_id: null,
    })
    if (distErr) return { error: `Producción guardada, pero falló registrar la salida: ${distErr.message}` }
  } else {
    const rows = await Promise.all(
      validas.map(async (l) => {
        let clienteId = l.cliente_id
        const esEspecial = l.es_descarte || l.es_stock || l.es_comedor || l.es_kiosco || l.es_cooperadora || l.es_proyecto || !!l.entorno_destino_id
        if (!clienteId && l.nuevo_nombre && !esEspecial) {
          const { data } = await supabase.from("clientes").insert({
            escuela_id: escuelaId, nombre: l.nuevo_nombre, tipo: "otro", activo: true,
          }).select("id").single()
          clienteId = (data as { id: string } | null)?.id ?? null
        }
        const destinoEspecial = l.es_kiosco ? "kiosco" : l.es_cooperadora ? "cooperadora" : l.es_proyecto ? "proyecto" : null
        return { escuela_id: escuelaId, entorno_id: entornoId, ciclo_lectivo_id: cicloId || null, fecha, producto: "Leche", unidad: "L", cliente_id: clienteId, es_descarte: l.es_descarte, es_stock: l.es_stock ?? false, es_comedor: l.es_comedor ?? false, destino_especial: destinoEspecial, entorno_destino_id: l.entorno_destino_id ?? null, cantidad: l.cantidad, precio_unitario: l.precio_unitario }
      })
    )
    const { error: distErr } = await supabase.from("distribuciones").insert(rows)
    if (distErr) return { error: `Producción guardada, pero falló registrar las salidas: ${distErr.message}` }
  }

  // Producción → stock del entorno: suma lo producido y descuenta lo que sale (no "a stock")
  const distribuidoAfuera = validas.filter((l) => !l.es_stock).reduce((s, l) => s + l.cantidad, 0)
  const deltaStock = Number(litrosStr) - distribuidoAfuera
  await ajustarStock(supabase, { escuelaId, entornoId, productoId: productoLecheId, delta: deltaStock })

  // Transferencia a otro entorno (ej. Tambo → Industria) → suma al stock del receptor
  for (const l of validas) {
    if (l.entorno_destino_id) {
      await ajustarStock(supabase, { escuelaId, entornoId: l.entorno_destino_id, productoId: productoLecheId, delta: l.cantidad })
    }
  }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarTamboReproduccion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId   = formData.get("ciclo_lectivo_id") as string
  const madreId   = formData.get("madre_id") as string
  if (!madreId) return { error: "La madre es obligatoria" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_reproduccion").insert({
    escuela_id:          escuelaId,
    entorno_id:          entornoId,
    ciclo_lectivo_id:    cicloId || null,
    madre_id:            madreId,
    toro_id:             (formData.get("toro_id") as string) || null,
    toro_nombre:         (formData.get("toro_nombre") as string) || null,
    tipo_servicio:       (formData.get("tipo_servicio") as string) || null,
    fecha_servicio:      (formData.get("fecha_servicio") as string) || null,
    fecha_parto_esperada:(formData.get("fecha_parto_esperada") as string) || null,
    fecha_parto_real:    (formData.get("fecha_parto_real") as string) || null,
    cantidad_terneros:   formData.get("cantidad_terneros") ? Number(formData.get("cantidad_terneros")) : null,
    sexo_cria:           (formData.get("sexo_cria") as string) || null,
    fecha_destete:       (formData.get("fecha_destete") as string) || null,
    tacto_fecha:         (formData.get("tacto_fecha") as string) || null,
    tacto_resultado:     (formData.get("tacto_resultado") as string) || null,
    pajuela_id:          (formData.get("pajuela_id") as string) || null,
    observaciones:       (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Descontar dosis de pajuela si se usó una
  const pajuelaIdUsada = (formData.get("pajuela_id") as string) || null
  if (pajuelaIdUsada) {
    const { data: paj } = await supabase.from("tambo_pajuelas").select("dosis_stock").eq("id", pajuelaIdUsada).single()
    if (paj?.dosis_stock != null && paj.dosis_stock > 0) {
      await supabase.from("tambo_pajuelas").update({ dosis_stock: paj.dosis_stock - 1 }).eq("id", pajuelaIdUsada)
    }
  }

  const tipoServicio  = (formData.get("tipo_servicio") as string) || null
  const fechaServicio = (formData.get("fecha_servicio") as string) || null
  if (fechaServicio && tipoServicio && tipoServicio !== "iatf_protocolo") {
    const esIA = tipoServicio === "inseminacion_artificial"
    const diasSeguimiento = esIA ? 45 : 21
    const tituloTarea = esIA
      ? "Diagnóstico de preñez — Tacto"
      : "Verificar retorno al celo (21 días post-servicio)"
    await insertarTareas([{
      escuela_id:          escuelaId,
      entorno_id:          entornoId,
      ciclo_lectivo_id:    (formData.get("ciclo_lectivo_id") as string) || null,
      titulo:              tituloTarea,
      descripcion:         esIA
        ? "Registrar el resultado del tacto en la ficha del animal"
        : "Si repite celo → no quedó preñada. Registrar nuevo servicio",
      tipo:                "reproduccion",
      fecha_prevista:      addDays(fechaServicio, diasSeguimiento),
      prioridad:           "normal",
      origen_tipo:         tipoServicio,
      origen_descripcion:  `Madre ID: ${madreId}`,
    }])
  }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function actualizarTactoTambo(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const reproduccionId = formData.get("reproduccion_id") as string
  const entornoId      = formData.get("entorno_id") as string
  const tactoFecha     = formData.get("tacto_fecha") as string
  const tactoResultado = formData.get("tacto_resultado") as string
  if (!tactoResultado) return { error: "El resultado del tacto es obligatorio" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_reproduccion").update({
    tacto_fecha:     tactoFecha || null,
    tacto_resultado: tactoResultado,
  }).eq("id", reproduccionId)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarTamboSanidad(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId  = formData.get("entorno_id") as string
  const cicloId    = formData.get("ciclo_lectivo_id") as string
  const tipo       = formData.get("tipo") as string
  const descripcion= formData.get("descripcion") as string
  if (!tipo || !descripcion) return { error: "Tipo y descripción son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_sanidad").insert({
    escuela_id:          escuelaId,
    entorno_id:          entornoId,
    ciclo_lectivo_id:    cicloId || null,
    animal_id:           (formData.get("animal_id") as string) || null,
    fecha:               (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    tipo,
    descripcion,
    producto_veterinario:(formData.get("producto_veterinario") as string) || null,
    dosis:               (formData.get("dosis") as string) || null,
    resultado:           (formData.get("resultado") as string) || null,
    observaciones:       (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarTamboIatfProtocolo(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const nombre    = formData.get("nombre") as string
  if (!nombre) return { error: "El nombre del protocolo es obligatorio" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_iatf_protocolos").insert({
    escuela_id:    escuelaId,
    entorno_id:    entornoId,
    nombre,
    anio:          formData.get("anio") ? Number(formData.get("anio")) : new Date().getFullYear(),
    fecha_d0:      (formData.get("fecha_d0") as string) || null,
    fecha_d8:      (formData.get("fecha_d8") as string) || null,
    fecha_ia:      (formData.get("fecha_ia") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function agregarAnimalIatf(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const protocoloId = formData.get("protocolo_id") as string
  const animalId    = formData.get("animal_id") as string
  const entornoId   = formData.get("entorno_id") as string
  if (!protocoloId || !animalId) return { error: "Protocolo y animal son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_iatf_animales").insert({
    protocolo_id:  protocoloId,
    animal_id:     animalId,
    toro_nombre:   (formData.get("toro_nombre") as string) || null,
    tipo_semen:    (formData.get("tipo_semen") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

// ─── Pajuelas de inseminación ─────────────────────────────────────────────────

export async function crearPajuela(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("tambo_pajuelas").insert({
    escuela_id:    escuelaId,
    entorno_id:    entornoId,
    padre_nombre:  formData.get("padre_nombre") as string,
    padre_codigo:  (formData.get("padre_codigo") as string) || null,
    raza:          (formData.get("raza") as string) || null,
    sexado:        formData.get("sexado") === "true",
    laboratorio:   (formData.get("laboratorio") as string) || null,
    dosis_stock:   formData.get("dosis_stock") ? Number(formData.get("dosis_stock")) : null,
    codigo_pajuela:(formData.get("codigo_pajuela") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
    activa:        true,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function editarPajuela(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const pajuelaId = formData.get("pajuela_id") as string
  const entornoId = formData.get("entorno_id") as string
  const sb = await createClient()
  const { error } = await sb.from("tambo_pajuelas").update({
    padre_nombre:  formData.get("padre_nombre") as string,
    padre_codigo:  (formData.get("padre_codigo") as string) || null,
    raza:          (formData.get("raza") as string) || null,
    sexado:        formData.get("sexado") === "true",
    laboratorio:   (formData.get("laboratorio") as string) || null,
    dosis_stock:   formData.get("dosis_stock") ? Number(formData.get("dosis_stock")) : null,
    codigo_pajuela:(formData.get("codigo_pajuela") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
    activa:        formData.get("activa") !== "false",
  }).eq("id", pajuelaId)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

// ─── Eliminar / Editar registros ──────────────────────────────────────────────

export async function eliminarTamboProduccion(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const entornoId = formData.get("entorno_id") as string
  const produccionId = formData.get("produccion_id") as string
  const supabase = await createClient()

  // Revertir el stock: la producción había sumado sus litros al entorno.
  const { data: prev } = await supabase.from("tambo_produccion").select("fecha, litros").eq("id", produccionId).maybeSingle()
  const litros = prev ? Number((prev as { litros: number }).litros ?? 0) : 0
  const fecha = prev ? (prev as { fecha: string }).fecha : null

  // Las salidas de esa fecha se van con la producción que las originó, pero sólo
  // si no queda otra producción ese día (ej. el otro turno). Los ajustes no se tocan.
  let entregado = 0
  const transferencias: { entorno_destino_id: string; cantidad: number }[] = []
  if (fecha) {
    const { count: otras } = await supabase.from("tambo_produccion")
      .select("id", { count: "exact", head: true })
      .eq("entorno_id", entornoId).eq("fecha", fecha).neq("id", produccionId)

    if (!otras) {
      const { data: dists } = await supabase.from("distribuciones")
        .select("id, cantidad, es_stock, entorno_destino_id, observaciones")
        .eq("entorno_id", entornoId).eq("producto", "Leche").eq("fecha", fecha)
      const borrables = (dists ?? []).filter((d) => !d.observaciones?.startsWith("Ajuste"))
      entregado = borrables.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad ?? 0), 0)
      for (const d of borrables) {
        if (d.entorno_destino_id) transferencias.push({ entorno_destino_id: d.entorno_destino_id, cantidad: Number(d.cantidad ?? 0) })
      }
      if (borrables.length) {
        await supabase.from("distribuciones").delete().in("id", borrables.map((d) => d.id))
      }
    }
  }

  await supabase.from("tambo_produccion").delete().eq("id", produccionId)

  const delta = -litros + entregado
  if (delta || transferencias.length) {
    const productoLecheId = await findOrCreateProducto(supabase, escuelaId, "Leche", "L")
    if (delta) await ajustarStock(supabase, { escuelaId, entornoId, productoId: productoLecheId, delta })
    // Lo que se había transferido a otro entorno sale de su stock
    for (const t of transferencias) {
      await ajustarStock(supabase, { escuelaId, entornoId: t.entorno_destino_id, productoId: productoLecheId, delta: -t.cantidad })
    }
  }
  revalidatePath(`/entornos/${entornoId}`)
}

export async function editarTamboProduccion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id
  const entornoId = formData.get("entorno_id") as string
  const produccionId = formData.get("produccion_id") as string
  const supabase = await createClient()

  // Litros previos: el editar no cambia las distribuciones, así que el stock
  // se ajusta por la diferencia de litros producidos (lo distribuido afuera no varía).
  const { data: prev } = await supabase.from("tambo_produccion").select("fecha, litros").eq("id", produccionId).maybeSingle()
  const litrosViejos = prev ? Number((prev as { litros: number }).litros ?? 0) : 0
  const fechaVieja = prev ? (prev as { fecha: string }).fecha : null
  const fechaNueva = formData.get("fecha") as string
  const litrosNuevos = Number(formData.get("litros"))

  const { error } = await supabase.from("tambo_produccion").update({
    fecha:           fechaNueva,
    turno:           (formData.get("turno") as string) || "total",
    litros:          litrosNuevos,
    vacas_en_ordeño: formData.get("vacas_en_ordeño") ? Number(formData.get("vacas_en_ordeño")) : null,
    destino:         (formData.get("destino") as string) || null,
    precio_litro:    formData.get("precio_litro") ? Number(formData.get("precio_litro")) : null,
    observaciones:   (formData.get("observaciones") as string) || null,
  }).eq("id", produccionId)
  if (error) return { error: error.message }

  // Si se corrigió la fecha, las salidas de ese día se mudan con la producción
  // (salvo que quede otra producción en la fecha vieja). Los ajustes no se tocan.
  if (fechaVieja && fechaNueva && fechaNueva !== fechaVieja) {
    const { count: otras } = await supabase.from("tambo_produccion")
      .select("id", { count: "exact", head: true })
      .eq("entorno_id", entornoId).eq("fecha", fechaVieja)
    if (!otras) {
      const { data: dists } = await supabase.from("distribuciones").select("id, observaciones")
        .eq("entorno_id", entornoId).eq("producto", "Leche").eq("fecha", fechaVieja)
      const mover = (dists ?? []).filter((d) => !d.observaciones?.startsWith("Ajuste")).map((d) => d.id)
      if (mover.length) await supabase.from("distribuciones").update({ fecha: fechaNueva }).in("id", mover)
    }
  }

  const delta = litrosNuevos - litrosViejos
  if (delta !== 0) {
    const productoLecheId = await findOrCreateProducto(supabase, escuelaId, "Leche", "L")
    await ajustarStock(supabase, { escuelaId, entornoId, productoId: productoLecheId, delta })
  }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function eliminarTamboSanidadRegistro(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("tambo_sanidad").delete().eq("id", formData.get("sanidad_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarTamboSanidadRegistro(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const supabase = await createClient()
  const { error } = await supabase.from("tambo_sanidad").update({
    fecha:                formData.get("fecha") as string,
    tipo:                 formData.get("tipo") as string,
    descripcion:          formData.get("descripcion") as string,
    animal_id:            (formData.get("animal_id") as string) || null,
    producto_veterinario: (formData.get("producto_veterinario") as string) || null,
    dosis:                (formData.get("dosis") as string) || null,
    observaciones:        (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("sanidad_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarTamboReproduccion(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("tambo_reproduccion").delete().eq("id", formData.get("reproduccion_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarTamboReproduccion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const supabase = await createClient()
  const { error } = await supabase.from("tambo_reproduccion").update({
    madre_id:             formData.get("madre_id") as string,
    toro_id:              (formData.get("toro_id") as string) || null,
    toro_nombre:          (formData.get("toro_nombre") as string) || null,
    fecha_servicio:       (formData.get("fecha_servicio") as string) || null,
    fecha_parto_esperada: (formData.get("fecha_parto_esperada") as string) || null,
    fecha_parto_real:     (formData.get("fecha_parto_real") as string) || null,
    cantidad_terneros:    formData.get("cantidad_terneros") ? Number(formData.get("cantidad_terneros")) : null,
    sexo_cria:            (formData.get("sexo_cria") as string) || null,
    fecha_destete:        (formData.get("fecha_destete") as string) || null,
    observaciones:        (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("reproduccion_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarPajuela(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("tambo_pajuelas").delete().eq("id", formData.get("pajuela_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function actualizarTactoIatfAnimal(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const iatfAnimalId   = formData.get("iatf_animal_id") as string
  const entornoId      = formData.get("entorno_id") as string
  const tactoFecha     = formData.get("tacto_fecha") as string
  const tactoResultado = formData.get("tacto_resultado") as string
  if (!tactoResultado) return { error: "El resultado es obligatorio" }

  const supabase = await createClient()
  const { error } = await supabase.from("tambo_iatf_animales").update({
    tacto_fecha:     tactoFecha || null,
    tacto_resultado: tactoResultado,
  }).eq("id", iatfAnimalId)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}
