"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Result = { error?: string; id?: string } | null

function parseUuidArray(formData: FormData, field: string): string[] | null {
  const raw = formData.get(field) as string
  if (!raw) return null
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) && arr.length > 0 ? arr.filter(Boolean) : null
  } catch {
    return null
  }
}

export async function crearActa(_prev: Result, formData: FormData): Promise<Result> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" }
  const escuelaId = session.roles[0].escuela_id

  const tipo = formData.get("tipo") as string
  const fecha = (formData.get("fecha") as string) || new Date().toISOString().split("T")[0]
  const cuerpo = (formData.get("cuerpo_texto") as string)?.trim() || null

  if (!tipo) return { error: "Tipo de acta requerido" }
  if (!cuerpo) return { error: "El cuerpo del acta no puede quedar vacío" }

  const supabase = await createClient()
  const alumnos_ids = parseUuidArray(formData, "alumnos_ids")
  const docentes_ids = parseUuidArray(formData, "docentes_ids")
  const ciclo_lectivo_id = (formData.get("ciclo_lectivo_id") as string) || null

  const { data: acta, error } = await supabase.from("actas").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id,
    tipo,
    libro: (formData.get("libro") as string) || null,
    folio: (formData.get("folio") as string) || null,
    foja: (formData.get("foja") as string) || null,
    numero: (formData.get("numero") as string) || null,
    fecha,
    hora_inicio: (formData.get("hora_inicio") as string) || null,
    hora_fin: (formData.get("hora_fin") as string) || null,
    lugar: (formData.get("lugar") as string) || null,
    participantes_texto: (formData.get("participantes_texto") as string) || null,
    docentes_ids,
    alumnos_ids,
    curso_id: (formData.get("curso_id") as string) || null,
    materia_id: (formData.get("materia_id") as string) || null,
    entorno_id: (formData.get("entorno_id") as string) || null,
    cuerpo_texto: cuerpo,
    creada_por: session.user.id,
  }).select("id").single()

  if (error) return { error: error.message }

  // Integración con timeline: insertar un evento en alumnos_eventos por cada alumno involucrado
  if (alumnos_ids?.length && acta) {
    const eventosRows = alumnos_ids.map((alumno_id) => ({
      escuela_id: escuelaId,
      alumno_id,
      fecha,
      tipo: "acta",
      titulo: `Acta · ${tipo.replace(/_/g, " ")}`,
      descripcion: cuerpo.length > 500 ? cuerpo.slice(0, 500) + "…" : cuerpo,
      responsable_id: session.user.id,
      referencia_tipo: "acta",
      referencia_id: (acta as { id: string }).id,
    }))
    await supabase.from("alumnos_eventos").insert(eventosRows)
    for (const id of alumnos_ids) revalidatePath(`/alumnos/${id}`)
  }

  revalidatePath("/actas")
  return { id: (acta as { id: string } | null)?.id }
}

export async function eliminarActa(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session?.roles.length) return
  const supabase = await createClient()
  const actaId = formData.get("acta_id") as string

  // Borrar eventos atados al acta primero (RLS los protege por escuela)
  await supabase.from("alumnos_eventos").delete().eq("referencia_id", actaId).eq("referencia_tipo", "acta")
  await supabase.from("actas").delete().eq("id", actaId)

  revalidatePath("/actas")
}
