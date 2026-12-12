"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import type { EstadoCaso, TipoSeguimiento } from "@/lib/reeb-config"

async function getCtx() {
  const session = await getSession()
  return { session, escuelaId: session?.roles[0]?.escuela_id }
}

function tablaFaltante(msg: string) {
  return msg.includes("reeb_casos") || msg.includes("reeb_seguimientos")
    ? "Falta crear las tablas. Corré supabase/reeb.sql en Supabase."
    : msg
}

export async function crearCasoReeb(args: {
  cicloId: string
  materiaId?: string | null
  docenteId?: string | null
  motivo?: string | null
  pctDesaprobacion?: number | null
}): Promise<{ error?: string } | null> {
  const { session, escuelaId } = await getCtx()
  if (!escuelaId || !session) return { error: "No autorizado" }
  if (!args.materiaId && !args.docenteId) return { error: "Indicá al menos una materia o un docente." }

  const supabase = await createClient()
  const { error } = await supabase.from("reeb_casos").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: args.cicloId,
    materia_id: args.materiaId ?? null,
    docente_id: args.docenteId ?? null,
    motivo: args.motivo?.trim() || null,
    pct_desaprobacion: args.pctDesaprobacion ?? null,
    estado: "abierto",
    registrado_por: session.user.id,
  })
  if (error) return { error: tablaFaltante(error.message) }
  revalidatePath("/reeb")
  return null
}

export async function cambiarEstadoCaso(id: string, estado: EstadoCaso): Promise<{ error?: string } | null> {
  const { escuelaId } = await getCtx()
  if (!escuelaId) return { error: "No autorizado" }
  const supabase = await createClient()
  const { error } = await supabase
    .from("reeb_casos")
    .update({ estado, updated_at: new Date().toISOString() })
    .eq("id", id)
  if (error) return { error: error.message }
  revalidatePath("/reeb")
  return null
}

export async function eliminarCasoReeb(id: string): Promise<{ error?: string } | null> {
  const { escuelaId } = await getCtx()
  if (!escuelaId) return { error: "No autorizado" }
  const supabase = await createClient()
  const { error } = await supabase.from("reeb_casos").delete().eq("id", id)
  if (error) return { error: error.message }
  revalidatePath("/reeb")
  return null
}

export async function agregarSeguimiento(args: {
  casoId: string
  fecha: string | null
  tipo: TipoSeguimiento
  descripcion: string
}): Promise<{ error?: string } | null> {
  const { session, escuelaId } = await getCtx()
  if (!escuelaId || !session) return { error: "No autorizado" }
  if (!args.descripcion.trim()) return { error: "La descripción no puede estar vacía." }

  const supabase = await createClient()
  const { error } = await supabase.from("reeb_seguimientos").insert({
    caso_id: args.casoId,
    escuela_id: escuelaId,
    fecha: args.fecha || new Date().toISOString().slice(0, 10),
    tipo: args.tipo,
    descripcion: args.descripcion.trim(),
    registrado_por: session.user.id,
  })
  if (error) return { error: tablaFaltante(error.message) }

  // Al sumar seguimiento, mover el caso a "en_seguimiento" si estaba abierto.
  await supabase
    .from("reeb_casos")
    .update({ estado: "en_seguimiento", updated_at: new Date().toISOString() })
    .eq("id", args.casoId)
    .eq("estado", "abierto")

  revalidatePath("/reeb")
  return null
}

export async function eliminarSeguimiento(id: string): Promise<{ error?: string } | null> {
  const { escuelaId } = await getCtx()
  if (!escuelaId) return { error: "No autorizado" }
  const supabase = await createClient()
  const { error } = await supabase.from("reeb_seguimientos").delete().eq("id", id)
  if (error) return { error: error.message }
  revalidatePath("/reeb")
  return null
}
