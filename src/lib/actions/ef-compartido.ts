"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type ActionResult = { error: string } | null

export async function getCicloActivoId(): Promise<string | null> {
  const session = await getSession()
  if (!session?.roles.length) return null
  const escuelaId = session.roles[0].escuela_id
  const sb = await createClient()
  const { data } = await sb
    .from("ciclos_lectivos")
    .select("id")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .single()
  return (data as { id: string } | null)?.id ?? null
}

export async function getClientesActivos(): Promise<{ id: string; nombre: string }[]> {
  const session = await getSession()
  if (!session?.roles.length) return []
  const escuelaId = session.roles[0].escuela_id
  const sb = await createClient()
  const { data } = await sb
    .from("clientes")
    .select("id, nombre")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("nombre")
  return (data ?? []) as { id: string; nombre: string }[]
}

/** Otros entornos activos de la escuela (destino "enviar a otro entorno", ej. Tambo → Industria). */
export async function getEntornosDestino(entornoId: string): Promise<{ id: string; nombre: string }[]> {
  const session = await getSession()
  if (!session?.roles.length) return []
  const escuelaId = session.roles[0].escuela_id
  const sb = await createClient()
  const { data } = await sb
    .from("entornos")
    .select("id, nombre")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .neq("id", entornoId)
    .order("nombre")
  return (data ?? []) as { id: string; nombre: string }[]
}

export async function guardarDiagnostico(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const situacionActual = formData.get("situacion_actual") as string
  const objetivos = formData.get("objetivos") as string
  const recursosDisponibles = formData.get("recursos_disponibles") as string
  const observaciones = formData.get("observaciones") as string

  const supabase = await createClient()
  const { error } = await supabase.from("ef_diagnostico").upsert(
    {
      escuela_id: escuelaId,
      entorno_id: entornoId,
      ciclo_lectivo_id: cicloId,
      situacion_actual: situacionActual || null,
      objetivos: objetivos || null,
      recursos_disponibles: recursosDisponibles || null,
      observaciones: observaciones || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "entorno_id,ciclo_lectivo_id" }
  )

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function crearPlanificacion(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const tema = formData.get("tema") as string
  if (!tema) return { error: "El tema es obligatorio" }

  const semana = formData.get("semana_numero")
  const fechaInicio = formData.get("fecha_inicio") as string
  const fechaFin = formData.get("fecha_fin") as string
  const actividades = formData.get("actividades") as string
  const alumnosPrevistos = formData.get("alumnos_previstos")
  const observaciones = formData.get("observaciones") as string

  const supabase = await createClient()
  const { error } = await supabase.from("ef_planificacion").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId,
    tema,
    semana_numero: semana ? Number(semana) : null,
    fecha_inicio: fechaInicio || null,
    fecha_fin: fechaFin || null,
    actividades: actividades || null,
    alumnos_previstos: alumnosPrevistos ? Number(alumnosPrevistos) : null,
    observaciones: observaciones || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function crearOperacionEF(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = formData.get("ciclo_lectivo_id") as string
  const tipo = formData.get("tipo") as string
  const categoria = ((formData.get("categoria") as string) || "").trim()
  const articulo = ((formData.get("articulo") as string) || "").trim()
  const fecha = (formData.get("fecha") as string) || new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
  const n = (k: string) => { const v = String(formData.get(k) ?? "").replace(",", ".").trim(); return v === "" ? null : Number(v) }
  const cantidad = n("cantidad")
  const costo = n("costo_unitario")
  const total = n("total") ?? (cantidad != null && costo != null ? cantidad * costo : null)

  if (tipo !== "ingreso" && tipo !== "egreso") return { error: "Elegí si es ingreso o egreso" }
  if (!articulo) return { error: "Poné el detalle (qué entró o qué se gastó)" }
  if (total == null || total < 0) return { error: "Poné el monto" }
  if (fecha > new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })) return { error: "La fecha no puede ser futura" }

  const supabase = await createClient()
  const { error } = await supabase.from("ef_operaciones").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId,
    fecha,
    tipo,
    categoria: categoria || "otro",
    articulo,
    cantidad,
    unidad: ((formData.get("unidad") as string) || "").trim() || null,
    costo_unitario: costo,
    total,
    observacion: ((formData.get("observacion") as string) || "").trim() || null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

export async function eliminarOperacionEF(entornoId: string, id: string): Promise<{ error?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const supabase = await createClient()
  const { data, error } = await supabase.from("ef_operaciones").delete().eq("id", id).eq("entorno_id", entornoId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (permisos)" }
  revalidatePath(`/entornos/${entornoId}`)
  return {}
}

/** Gallinas en postura activas del plantel (para prellenar el registro diario). */
export async function getGallinasActivas(entornoId: string): Promise<number> {
  const session = await getSession()
  if (!session?.roles.length) return 0
  const sb = await createClient()
  const { count } = await sb
    .from("postura_animales")
    .select("id", { count: "exact", head: true })
    .eq("entorno_id", entornoId)
    .eq("activo", true)
    .eq("categoria", "en_postura")
  return count ?? 0
}

/** Saldo de huevos sueltos del gallinero a una fecha (para mostrarlo al cargar la postura). */
export async function getSaldoHuevosEntorno(
  entornoId: string,
  hasta?: string
): Promise<{ saldo: number; maples: number; sueltos: number }> {
  const session = await getSession()
  if (!session?.roles.length) return { saldo: 0, maples: 0, sueltos: 0 }
  const { getSaldoHuevos } = await import("@/lib/queries/postura")
  const r = await getSaldoHuevos(entornoId, hasta)
  return { saldo: r.saldo, maples: r.maples, sueltos: r.sueltos }
}

/** Último precio por huevo registrado en el entorno (default al cargar la postura). */
export async function getUltimoPrecioHuevo(entornoId: string): Promise<number | null> {
  const session = await getSession()
  if (!session?.roles.length) return null
  const sb = await createClient()
  const { data } = await sb
    .from("postura_produccion")
    .select("precio_unidad")
    .eq("entorno_id", entornoId)
    .not("precio_unidad", "is", null)
    .order("fecha", { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data as { precio_unidad: number } | null)?.precio_unidad ?? null
}

/** ¿Ya hay un registro de postura en esa fecha? (para avisar antes de guardar). */
export async function existePosturaEnFecha(entornoId: string, fecha: string): Promise<boolean> {
  const session = await getSession()
  if (!session?.roles.length || !fecha) return false
  const sb = await createClient()
  const { data } = await sb
    .from("postura_produccion")
    .select("id")
    .eq("entorno_id", entornoId)
    .eq("fecha", fecha)
    .maybeSingle()
  return !!data
}
