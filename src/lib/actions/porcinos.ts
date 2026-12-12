"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { insertarTareas } from "@/lib/actions/tareas"
import { registrarParto } from "@/lib/actions/chiquero"
import { findOrCreateProducto } from "@/lib/actions/_productos-helper"
import { ajustarStock } from "@/lib/actions/_stock-helper"

type ActionResult = { error: string } | null

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

export async function editarAnimalPorcino(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const animalId = formData.get("animal_id") as string
  const entornoId = formData.get("entorno_id") as string

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_animales").update({
    nombre:          (formData.get("nombre") as string) || null,
    categoria:       formData.get("categoria") as string,
    raza:            (formData.get("raza") as string) || null,
    piquete_id:      (formData.get("piquete_id") as string) || null,
    fecha_nacimiento:(formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso:   (formData.get("fecha_ingreso") as string) || null,
    observaciones:   (formData.get("observaciones") as string) || null,
  }).eq("id", animalId)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function crearPiquete(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const nombre = formData.get("nombre") as string
  if (!nombre) return { error: "El nombre es obligatorio" }

  const capacidad = formData.get("capacidad")
  const descripcion = formData.get("descripcion") as string

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_piquetes").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    nombre,
    capacidad: capacidad ? Number(capacidad) : null,
    descripcion: descripcion || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function editarPiquete(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const nombre = formData.get("nombre") as string
  if (!nombre) return { error: "El nombre es obligatorio" }
  const capacidad = formData.get("capacidad")

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_piquetes").update({
    nombre,
    capacidad: capacidad ? Number(capacidad) : null,
    descripcion: (formData.get("descripcion") as string) || null,
  }).eq("id", formData.get("piquete_id") as string)

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarPiquete(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("porcinos_piquetes").delete().eq("id", formData.get("piquete_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function registrarAnimal(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const caravana = formData.get("caravana") as string
  const sexo = formData.get("sexo") as string
  const categoria = formData.get("categoria") as string

  if (!caravana || !sexo || !categoria) return { error: "Caravana, sexo y categoría son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_animales").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    caravana,
    nombre: (formData.get("nombre") as string) || null,
    sexo,
    categoria,
    raza: (formData.get("raza") as string) || null,
    fecha_nacimiento: (formData.get("fecha_nacimiento") as string) || null,
    fecha_ingreso: (formData.get("fecha_ingreso") as string) || new Date().toISOString().split("T")[0],
    piquete_id: (formData.get("piquete_id") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) {
    if (error.code === "23505") return { error: `Ya existe un animal con caravana "${caravana}" en este entorno` }
    return { error: error.message }
  }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarPesada(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const animalId = formData.get("animal_id") as string
  const pesoStr = formData.get("peso_kg") as string
  if (!animalId || !pesoStr) return { error: "Animal y peso son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_pesadas").insert({
    escuela_id: escuelaId,
    animal_id: animalId,
    peso_kg: Number(pesoStr),
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function darBajaAnimal(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return

  const animalId = formData.get("animal_id") as string
  const entornoId = formData.get("entorno_id") as string
  const motivo = formData.get("motivo_baja") as string

  const supabase = await createClient()
  await supabase
    .from("porcinos_animales")
    .update({
      activo: false,
      motivo_baja: motivo || null,
      fecha_baja: new Date().toISOString().split("T")[0],
    })
    .eq("id", animalId)

  revalidatePath(`/entornos/${entornoId}`)
}

export async function registrarReproduccion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const madreId = formData.get("madre_id") as string
  if (!madreId) return { error: "La madre es obligatoria" }

  const tipoServicio = (formData.get("tipo_servicio") as string) || "natural"
  const fechaServicio = (formData.get("fecha_servicio") as string) || null
  // Auto-calcular fecha probable de parto (gestación porcina ~114 días)
  const fechaPartoEsperadaInput = formData.get("fecha_parto_esperada") as string || null
  const fechaPartoEsperada = fechaPartoEsperadaInput ?? (fechaServicio ? addDays(fechaServicio, 114) : null)

  const padreId = (formData.get("padre_id") as string) || null

  // Un parto sin servicio pasa por la lógica del chiquero: controla que la cerda
  // no haya parido hace poco, lo une al servicio que corresponde por fechas y
  // crea los lechones. Antes se insertaba una fila suelta cada vez.
  const partoReal = (formData.get("fecha_parto_real") as string) || null
  if (partoReal && !fechaServicio) {
    const vivos = Number(formData.get("cantidad_nacidos_vivos") || 0)
    const nacidos = Number(formData.get("cantidad_nacidos") || vivos)
    const r = await registrarParto({ entornoId, cicloId: cicloId || null, madreId, fecha: partoReal, vivos, muertos: Math.max(0, nacidos - vivos) })
    return r.error ? { error: r.error } : null
  }

  const supabase = await createClient()
  const { data: partoData, error } = await supabase.from("porcinos_reproduccion").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId || null,
    madre_id: madreId,
    padre_id: padreId,
    tipo_servicio: tipoServicio,
    fecha_servicio: fechaServicio,
    fecha_parto_esperada: fechaPartoEsperada,
    fecha_parto_real: (formData.get("fecha_parto_real") as string) || null,
    cantidad_nacidos: formData.get("cantidad_nacidos") ? Number(formData.get("cantidad_nacidos")) : null,
    cantidad_nacidos_vivos: formData.get("cantidad_nacidos_vivos") ? Number(formData.get("cantidad_nacidos_vivos")) : null,
    cantidad_destetados: formData.get("cantidad_destetados") ? Number(formData.get("cantidad_destetados")) : null,
    fecha_destete: (formData.get("fecha_destete") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).select("id").single()

  if (error) return { error: error.message }
  const partoId = (partoData as { id: string } | null)?.id ?? null

  // Si es parto directo y se pide agregar lechones, crearlos con caravanas provisionales
  // y enganchados a madre/padre/parto para genealogía
  const agregarLechones = formData.get("agregar_lechones") === "true"
  const cantidadVivos = formData.get("cantidad_nacidos_vivos") ? Number(formData.get("cantidad_nacidos_vivos")) : 0
  const fechaPartoReal = (formData.get("fecha_parto_real") as string) || new Date().toISOString().split("T")[0]
  if (agregarLechones && cantidadVivos > 0) {
    const lechones = Array.from({ length: cantidadVivos }, (_, i) => ({
      escuela_id: escuelaId,
      entorno_id: entornoId,
      caravana: `L-${fechaPartoReal}-${String(i + 1).padStart(2, "0")}`,
      sexo: "sin_determinar",
      categoria: "lechon",
      fecha_nacimiento: fechaPartoReal,
      fecha_ingreso: fechaPartoReal,
      madre_id: madreId,
      padre_id: padreId,
      parto_id: partoId,
    }))
    await supabase.from("porcinos_animales").insert(lechones)
  }

  // Buscar caravana de la madre para descripciones legibles
  const { data: madreData } = await supabase
    .from("porcinos_animales").select("caravana, nombre").eq("id", madreId).single()
  const madreLabel = (madreData as { caravana: string; nombre: string | null } | null)
    ? `${(madreData as { caravana: string }).caravana}${(madreData as { nombre: string | null }).nombre ? ` (${(madreData as { nombre: string }).nombre})` : ""}`
    : `Cerda ID: ${madreId}`

  // Tareas automáticas post-servicio
  if (fechaServicio) {
    const tareasServicio: Parameters<typeof insertarTareas>[0] = [
      {
        escuela_id: escuelaId,
        entorno_id: entornoId,
        ciclo_lectivo_id: cicloId || null,
        titulo: `Verificar retorno al celo — ${madreLabel}`,
        descripcion: "21 días post-servicio. Si la cerda repite celo → no quedó preñada. Registrar nuevo servicio o descartar animal.",
        tipo: "reproduccion",
        fecha_prevista: addDays(fechaServicio, 21),
        prioridad: "normal",
        origen_tipo: tipoServicio,
        origen_descripcion: madreLabel,
        individuo_id: madreId,
        individuo_tipo: "porcinos_animal",
      },
    ]
    // Armado de cama: 7 días antes del parto esperado
    if (fechaPartoEsperada) {
      tareasServicio.push({
        escuela_id: escuelaId,
        entorno_id: entornoId,
        ciclo_lectivo_id: cicloId || null,
        titulo: `Armar cama / preparar parto — ${madreLabel}`,
        descripcion: "7 días antes del parto esperado. Limpiar sala de partos, armar cama, verificar lámpara de calor para lechones.",
        tipo: "reproduccion",
        fecha_prevista: addDays(fechaPartoEsperada, -7),
        prioridad: "alta",
        origen_tipo: "armado_cama",
        origen_descripcion: madreLabel,
        individuo_id: madreId,
        individuo_tipo: "porcinos_animal",
      })
    }
    await insertarTareas(tareasServicio)
  }

  // Tareas post-parto: hierro lechones (día 3), destete (día 21), Mycoplasma (día 45)
  const fechaParto = fechaPartoReal || null
  if (fechaParto && cantidadVivos > 0) {
    await insertarTareas([
      {
        escuela_id: escuelaId,
        entorno_id: entornoId,
        ciclo_lectivo_id: cicloId || null,
        titulo: `Vacuna hierro a lechones — parto ${madreLabel}`,
        descripcion: `Día 3 post-parto. Aplicar dosis de hierro a los ${cantidadVivos} lechones para prevenir anemia.`,
        tipo: "sanidad",
        fecha_prevista: addDays(fechaParto, 3),
        prioridad: "alta",
        origen_tipo: "parto",
        origen_descripcion: madreLabel,
        individuo_id: partoId,
        individuo_tipo: "porcinos_parto",
      },
      {
        escuela_id: escuelaId,
        entorno_id: entornoId,
        ciclo_lectivo_id: cicloId || null,
        titulo: `Destete lechones — parto ${madreLabel}`,
        descripcion: `Día 21 post-parto. Separar lechones de la madre, registrar peso de destete y mover a recría.`,
        tipo: "reproduccion",
        fecha_prevista: addDays(fechaParto, 21),
        prioridad: "alta",
        origen_tipo: "parto",
        origen_descripcion: madreLabel,
        individuo_id: partoId,
        individuo_tipo: "porcinos_parto",
      },
      {
        escuela_id: escuelaId,
        entorno_id: entornoId,
        ciclo_lectivo_id: cicloId || null,
        titulo: `Vacunación Mycoplasma lechones — parto ${madreLabel}`,
        descripcion: "Día 45 post-parto. Vacunar lechones contra Mycoplasma hyopneumoniae según protocolo.",
        tipo: "sanidad",
        fecha_prevista: addDays(fechaParto, 45),
        prioridad: "normal",
        origen_tipo: "parto",
        origen_descripcion: madreLabel,
        individuo_id: partoId,
        individuo_tipo: "porcinos_parto",
      },
    ])
  }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarSanidad(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const tipo = formData.get("tipo") as string
  const descripcion = formData.get("descripcion") as string
  if (!tipo || !descripcion) return { error: "Tipo y descripción son obligatorios" }

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_sanidad").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId || null,
    animal_id: (formData.get("animal_id") as string) || null,
    piquete_id: (formData.get("piquete_id") as string) || null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    tipo,
    descripcion,
    producto_veterinario: (formData.get("producto_veterinario") as string) || null,
    dosis: (formData.get("dosis") as string) || null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function eliminarSanidadPorcino(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("porcinos_sanidad").delete().eq("id", formData.get("sanidad_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarSanidadPorcino(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_sanidad").update({
    fecha:                formData.get("fecha") as string,
    tipo:                 formData.get("tipo") as string,
    descripcion:          formData.get("descripcion") as string,
    animal_id:            (formData.get("animal_id") as string) || null,
    piquete_id:           (formData.get("piquete_id") as string) || null,
    producto_veterinario: (formData.get("producto_veterinario") as string) || null,
    dosis:                (formData.get("dosis") as string) || null,
    observaciones:        (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("sanidad_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarAlimentacionPorcino(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("porcinos_alimentacion").delete().eq("id", formData.get("alimentacion_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function editarAlimentacionPorcino(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const supabase = await createClient()
  const cantidadEdit = Number(formData.get("cantidad_kg"))
  const { error } = await supabase.from("porcinos_alimentacion").update({
    fecha:         formData.get("fecha") as string,
    piquete_id:    (formData.get("piquete_id") as string) || null,
    tipo_alimento: formData.get("tipo_alimento") as string,
    cantidad_kg:   cantidadEdit,
    kg:            cantidadEdit, // legacy NOT NULL
    costo_unitario:formData.get("costo_unitario") ? Number(formData.get("costo_unitario")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("alimentacion_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function editarFaenaPorcino(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const pesoCanal = formData.get("peso_canal_kg")
  const precioKg = formData.get("precio_kg")
  const montoTotal = pesoCanal && precioKg
    ? Number(pesoCanal) * Number(precioKg)
    : formData.get("monto_total") ? Number(formData.get("monto_total")) : null

  const escuelaId = session.roles[0].escuela_id
  const entornoId = formData.get("entorno_id") as string
  const faenaId = formData.get("faena_id") as string
  const supabase = await createClient()

  // kg de canal previo para ajustar el stock de Cerdo por la diferencia
  const { data: prev } = await supabase.from("porcinos_faenas").select("peso_canal_kg").eq("id", faenaId).maybeSingle()
  const kgViejo = prev ? Number((prev as { peso_canal_kg: number | null }).peso_canal_kg ?? 0) : 0
  const kgNuevo = pesoCanal ? Number(pesoCanal) : 0

  const { error } = await supabase.from("porcinos_faenas").update({
    fecha:         formData.get("fecha") as string,
    peso_vivo_kg:  formData.get("peso_vivo_kg") ? Number(formData.get("peso_vivo_kg")) : null,
    peso_canal_kg: pesoCanal ? Number(pesoCanal) : null,
    destino:       (formData.get("destino") as string) || null,
    precio_kg:     precioKg ? Number(precioKg) : null,
    monto_total:   montoTotal,
    observaciones: (formData.get("observaciones") as string) || null,
  }).eq("id", faenaId)
  if (error) return { error: error.message }

  const delta = kgNuevo - kgViejo
  if (delta !== 0) {
    const productoId = await findOrCreateProducto(supabase, escuelaId, "Cerdo", "kg")
    await ajustarStock(supabase, { escuelaId, entornoId, productoId, delta })
  }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function eliminarFaenaPorcino(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const escuelaId = session.roles[0].escuela_id
  const entornoId = formData.get("entorno_id") as string
  const faenaId = formData.get("faena_id") as string
  const supabase = await createClient()

  // Revertir el stock de Cerdo que sumó esta faena
  const { data: prev } = await supabase.from("porcinos_faenas").select("peso_canal_kg").eq("id", faenaId).maybeSingle()
  const kgViejo = prev ? Number((prev as { peso_canal_kg: number | null }).peso_canal_kg ?? 0) : 0
  if (kgViejo > 0) {
    const productoId = await findOrCreateProducto(supabase, escuelaId, "Cerdo", "kg")
    await ajustarStock(supabase, { escuelaId, entornoId, productoId, delta: -kgViejo })
  }

  await supabase.from("porcinos_faenas").delete().eq("id", faenaId)
  revalidatePath(`/entornos/${entornoId}`)
}

export async function editarReproduccionPorcino(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_reproduccion").update({
    madre_id:               formData.get("madre_id") as string,
    padre_id:               (formData.get("padre_id") as string) || null,
    fecha_servicio:         (formData.get("fecha_servicio") as string) || null,
    fecha_parto_esperada:   (formData.get("fecha_parto_esperada") as string) || null,
    fecha_parto_real:       (formData.get("fecha_parto_real") as string) || null,
    cantidad_nacidos:       formData.get("cantidad_nacidos") ? Number(formData.get("cantidad_nacidos")) : null,
    cantidad_nacidos_vivos: formData.get("cantidad_nacidos_vivos") ? Number(formData.get("cantidad_nacidos_vivos")) : null,
    cantidad_destetados:    formData.get("cantidad_destetados") ? Number(formData.get("cantidad_destetados")) : null,
    fecha_destete:          (formData.get("fecha_destete") as string) || null,
    observaciones:          (formData.get("observaciones") as string) || null,
  }).eq("id", formData.get("reproduccion_id") as string)
  if (error) return { error: error.message }
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
  return null
}

export async function eliminarReproduccionPorcino(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  await supabase.from("porcinos_reproduccion").delete().eq("id", formData.get("reproduccion_id") as string)
  revalidatePath(`/entornos/${formData.get("entorno_id") as string}`)
}

export async function getMadresActivas(entornoId: string): Promise<{ id: string; caravana: string; nombre: string | null }[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_animales")
    .select("id, caravana, nombre")
    .eq("entorno_id", entornoId)
    .eq("activo", true)
    .eq("categoria", "madre")
    .order("caravana")
  return data ?? []
}

export async function getPadresActivos(entornoId: string): Promise<{ id: string; caravana: string; nombre: string | null }[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_animales")
    .select("id, caravana, nombre")
    .eq("entorno_id", entornoId)
    .eq("activo", true)
    .eq("categoria", "padre")
    .order("caravana")
  return data ?? []
}

export async function registrarAlimentacion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const tipoAlimento = formData.get("tipo_alimento") as string
  const cantidadStr = formData.get("cantidad_kg") as string
  if (!tipoAlimento || !cantidadStr) return { error: "Alimento y cantidad son obligatorios" }

  const supabase = await createClient()
  await findOrCreateProducto(supabase, escuelaId, tipoAlimento.trim(), "kg")

  const cantidad = Number(cantidadStr)
  const { error } = await supabase.from("porcinos_alimentacion").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId || null,
    piquete_id: (formData.get("piquete_id") as string) || null,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    tipo_alimento: tipoAlimento,
    cantidad_kg: cantidad,
    kg: cantidad, // columna legacy NOT NULL, escribimos el mismo valor
    costo_unitario: formData.get("costo_unitario") ? Number(formData.get("costo_unitario")) : null,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function registrarFaena(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const animalId = formData.get("animal_id") as string
  if (!animalId) return { error: "El animal es obligatorio" }

  const pesoVivo = formData.get("peso_vivo_kg")
  const pesoCanal = formData.get("peso_canal_kg")
  const precioKg = formData.get("precio_kg")
  const montoTotal = pesoCanal && precioKg
    ? Number(pesoCanal) * Number(precioKg)
    : formData.get("monto_total") ? Number(formData.get("monto_total")) : null

  const supabase = await createClient()
  const { error } = await supabase.from("porcinos_faenas").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId || null,
    animal_id: animalId,
    fecha: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0],
    peso_vivo_kg: pesoVivo ? Number(pesoVivo) : null,
    peso_canal_kg: pesoCanal ? Number(pesoCanal) : null,
    destino: (formData.get("destino") as string) || null,
    precio_kg: precioKg ? Number(precioKg) : null,
    monto_total: montoTotal,
    observaciones: (formData.get("observaciones") as string) || null,
  })

  if (error) return { error: error.message }

  // Faena → stock del entorno (Cerdo, por kg de canal)
  const kgCanal = pesoCanal ? Number(pesoCanal) : 0
  if (kgCanal > 0) {
    const productoId = await findOrCreateProducto(supabase, escuelaId, "Cerdo", "kg")
    await ajustarStock(supabase, { escuelaId, entornoId, productoId, delta: kgCanal })
  }

  // Marcar animal como baja automáticamente
  await supabase
    .from("porcinos_animales")
    .update({ activo: false, motivo_baja: "faena", fecha_baja: (formData.get("fecha") as string) || new Date().toISOString().split("T")[0] })
    .eq("id", animalId)

  revalidatePath(`/entornos/${entornoId}`)
  return null
}
