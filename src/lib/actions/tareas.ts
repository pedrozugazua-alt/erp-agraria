"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type ActionResult = { error: string } | null

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

// ─── Internal helper used by other actions ───────────────────────────────────

type TareaInput = {
  escuela_id: string
  entorno_id: string
  ciclo_lectivo_id?: string | null
  titulo: string
  descripcion?: string | null
  tipo: string
  fecha_prevista: string
  prioridad?: string
  origen_tipo?: string
  origen_id?: string
  origen_descripcion?: string
  individuo_id?: string | null
  individuo_tipo?: string | null
  producto_sugerido?: string | null
  dosis_sugerida?: string | null
}

export async function insertarTareas(tareas: TareaInput[]): Promise<void> {
  if (!tareas.length) return
  const sb = await createClient()
  await sb.from("tareas_programadas").insert(tareas)
}

// ─── Manual task creation ────────────────────────────────────────────────────

export async function crearTareaProgramada(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const titulo = formData.get("titulo") as string
  const fechaPrevista = formData.get("fecha_prevista") as string
  if (!titulo || !fechaPrevista) return { error: "Título y fecha son obligatorios" }

  const sb = await createClient()
  const { error } = await sb.from("tareas_programadas").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: (formData.get("ciclo_lectivo_id") as string) || null,
    titulo,
    descripcion: (formData.get("descripcion") as string) || null,
    tipo: (formData.get("tipo") as string) || "otro",
    fecha_prevista: fechaPrevista,
    prioridad: (formData.get("prioridad") as string) || "normal",
    origen_tipo: "manual",
  })

  if (error) return { error: error.message }
  revalidatePath(`/entornos/${entornoId}`)
  return null
}

// ─── Mark task done/undone ───────────────────────────────────────────────────

export async function marcarTareaCompletada(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return

  const tareaId = formData.get("tarea_id") as string
  const entornoId = formData.get("entorno_id") as string
  const completada = formData.get("completada") === "true"
  const observaciones = (formData.get("observaciones") as string) || null
  const productoAplicado = (formData.get("producto_aplicado") as string) || null
  const dosisAplicada = (formData.get("dosis_aplicada") as string) || null

  const sb = await createClient()
  await sb.from("tareas_programadas").update({
    completada,
    fecha_realizada: completada ? new Date().toISOString().split("T")[0] : null,
    observaciones: completada ? observaciones : null,
    producto_aplicado: completada ? productoAplicado : null,
    dosis_aplicada: completada ? dosisAplicada : null,
  }).eq("id", tareaId)

  revalidatePath(`/entornos/${entornoId}`)
}

// ─── Diagnóstico de preñez post-IATF ────────────────────────────────────────
// Completa la tarea Y actualiza tambo_reproduccion con tacto_resultado

export async function completarDiagnosticoPreñez(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return

  const tareaId = formData.get("tarea_id") as string
  const entornoId = formData.get("entorno_id") as string
  const reproduccionId = (formData.get("reproduccion_id") as string) || null
  const tactoFecha = (formData.get("tacto_fecha") as string) || new Date().toISOString().split("T")[0]
  const tactoResultado = (formData.get("tacto_resultado") as string) || null

  const sb = await createClient()

  await sb.from("tareas_programadas").update({
    completada: true,
    fecha_realizada: new Date().toISOString().split("T")[0],
    observaciones: tactoResultado,
  }).eq("id", tareaId)

  if (reproduccionId && tactoResultado) {
    await sb.from("tambo_reproduccion").update({
      tacto_fecha: tactoFecha,
      tacto_resultado: tactoResultado,
    }).eq("id", reproduccionId)
  }

  revalidatePath(`/entornos/${entornoId}`)
}

// ─── IATF Protocol ──────────────────────────────────────────────────────────
// Standard Argentina: Progesterona + Estradiol (DIB/CIDR + EB)
// Day 0:  Insert device + Estradiol Benzoate 2mg IM
// Day 7:  Remove device + PGF2α (cloprostenol) + eCG (Novormon 400UI)
// Day 9:  Estradiol Benzoate 1mg IM
// Day 11: IATF (56h after device removal)
// Day 35: Pregnancy diagnosis (echography)

const IATF_PASOS = [
  { diasDesdeInicio: 0,  titulo: "Colocar dispositivo + Estradiol Benzoato 2mg IM",              tipo: "reproduccion", prioridad: "alta",   producto_sugerido: "Estradiol Benzoato",        dosis_sugerida: "2mg IM" },
  { diasDesdeInicio: 7,  titulo: "Retirar dispositivo + PGF2α + eCG (Novormon 400UI)",            tipo: "reproduccion", prioridad: "alta",   producto_sugerido: "PGF2α + eCG (Novormon)",   dosis_sugerida: "400UI" },
  { diasDesdeInicio: 9,  titulo: "Estradiol Benzoato 1mg IM",                                     tipo: "reproduccion", prioridad: "alta",   producto_sugerido: "Estradiol Benzoato",        dosis_sugerida: "1mg IM" },
  { diasDesdeInicio: 11, titulo: "IATF — Inseminación artificial (56h post retiro dispositivo)",  tipo: "reproduccion", prioridad: "alta",   producto_sugerido: null,                        dosis_sugerida: null },
  { diasDesdeInicio: 35, titulo: "Diagnóstico de preñez (ecografía)",                             tipo: "reproduccion", prioridad: "normal", producto_sugerido: null,                        dosis_sugerida: null },
]

export async function iniciarProtocoloIATF(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const entornoId = formData.get("entorno_id") as string
  const cicloId = (formData.get("ciclo_lectivo_id") as string) || null
  const madreId = formData.get("madre_id") as string
  const fechaInicio = formData.get("fecha_inicio") as string
  const observaciones = (formData.get("observaciones") as string) || null
  const pajuelaId = (formData.get("pajuela_id") as string) || null

  if (!madreId || !fechaInicio) return { error: "Animal y fecha de inicio son obligatorios" }

  const sb = await createClient()

  // Get animal name for context
  const { data: animal } = await sb
    .from("tambo_animales")
    .select("caravana, nombre")
    .eq("id", madreId)
    .single()
  const animalLabel = animal
    ? `${animal.caravana}${animal.nombre ? " — " + animal.nombre : ""}`
    : madreId

  // Register the service in tambo_reproduccion
  const { data: repro, error: reproError } = await sb.from("tambo_reproduccion").insert({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId,
    madre_id: madreId,
    tipo_servicio: "inseminacion_artificial",
    fecha_servicio: fechaInicio,
    pajuela_id: pajuelaId,
    observaciones: observaciones ? `IATF — ${observaciones}` : "Protocolo IATF iniciado",
  }).select("id").single()

  if (reproError) return { error: reproError.message }

  // Descontar dosis de pajuela si se indicó una
  if (pajuelaId) {
    const { data: paj } = await sb.from("tambo_pajuelas").select("dosis_stock").eq("id", pajuelaId).single()
    if (paj?.dosis_stock != null && paj.dosis_stock > 0) {
      await sb.from("tambo_pajuelas").update({ dosis_stock: paj.dosis_stock - 1 }).eq("id", pajuelaId)
    }
  }

  // Create all protocol tasks — linked to the individual animal
  const tareas = IATF_PASOS.map((paso) => ({
    escuela_id: escuelaId,
    entorno_id: entornoId,
    ciclo_lectivo_id: cicloId,
    titulo: `${paso.titulo} — ${animalLabel}`,
    tipo: paso.tipo,
    fecha_prevista: addDays(fechaInicio, paso.diasDesdeInicio),
    prioridad: paso.prioridad,
    origen_tipo: "iatf",
    origen_id: repro?.id ?? undefined,
    origen_descripcion: `IATF — ${animalLabel}`,
    individuo_id: madreId,
    individuo_tipo: "tambo_animal",
    producto_sugerido: paso.producto_sugerido,
    dosis_sugerida: paso.dosis_sugerida,
  }))

  const { error: tareasError } = await sb.from("tareas_programadas").insert(tareas)
  if (tareasError) return { error: tareasError.message }

  revalidatePath(`/entornos/${entornoId}`)
  return null
}
