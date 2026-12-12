"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { cargaSinRestriccion } from "@/lib/permisos"
import type { AppRole } from "@/types/database"
import type { Valoracion } from "@/lib/notas-avance-config"

// Correcciones puntuales desde la ficha del alumno: editar/borrar una nota,
// mover todo lo cargado en una materia a otra (materia mal cruzada) o sacar la
// materia del alumno. Solo dirección / secretaría (los que cargan sin ventana).

type Result = { error?: string; ok?: string } | null

async function contexto(alumnoId: string, cicloId: string) {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin sesión" } as const
  const rol = session.roles[0].rol as AppRole
  if (!cargaSinRestriccion(rol)) return { error: "Solo dirección o secretaría pueden corregir notas" } as const
  const supabase = await createClient()
  const { data: insc } = await supabase.from("inscripciones").select("curso_id")
    .eq("alumno_id", alumnoId).eq("ciclo_lectivo_id", cicloId).limit(1)
  const cursoId = insc?.[0]?.curso_id as string | undefined
  if (!cursoId) return { error: "El alumno no está inscripto en el ciclo" } as const
  return { supabase, session, escuelaId: session.roles[0].escuela_id, cursoId } as const
}

export async function corregirAvance(args: {
  alumnoId: string; cicloId: string; materiaId: string; instancia: string; valoracion: Valoracion | null
}): Promise<Result> {
  const ctx = await contexto(args.alumnoId, args.cicloId)
  if ("error" in ctx) return { error: ctx.error }
  const { supabase } = ctx
  if (!args.valoracion) {
    const { error } = await supabase.from("notas_avance").delete()
      .eq("alumno_id", args.alumnoId).eq("materia_id", args.materiaId)
      .eq("instancia", args.instancia).eq("ciclo_lectivo_id", args.cicloId)
    if (error) return { error: error.message }
  } else {
    const { data, error } = await supabase.from("notas_avance").upsert({
      escuela_id: ctx.escuelaId, ciclo_lectivo_id: args.cicloId, curso_id: ctx.cursoId,
      materia_id: args.materiaId, alumno_id: args.alumnoId, instancia: args.instancia,
      valoracion: args.valoracion, registrado_por: ctx.session.user.id, updated_at: new Date().toISOString(),
    }, { onConflict: "curso_id,materia_id,alumno_id,instancia" }).select("id")
    if (error) return { error: error.message }
    if (!data?.length) return { error: "No se pudo guardar (permisos)" }
  }
  revalidatePath(`/alumnos/${args.alumnoId}`)
  return null
}

export async function corregirCalificacion(args: {
  alumnoId: string; cicloId: string; materiaId: string; periodoId: string; nota: number | null
}): Promise<Result> {
  const ctx = await contexto(args.alumnoId, args.cicloId)
  if ("error" in ctx) return { error: ctx.error }
  const { supabase } = ctx
  if (args.nota == null) {
    const { error } = await supabase.from("calificaciones").delete()
      .eq("alumno_id", args.alumnoId).eq("materia_id", args.materiaId)
      .eq("periodo_id", args.periodoId).eq("ciclo_lectivo_id", args.cicloId)
    if (error) return { error: error.message }
  } else {
    if (!(args.nota >= 1 && args.nota <= 10)) return { error: "La nota va de 1 a 10" }
    const { data, error } = await supabase.from("calificaciones").upsert({
      escuela_id: ctx.escuelaId, ciclo_lectivo_id: args.cicloId, curso_id: ctx.cursoId,
      alumno_id: args.alumnoId, materia_id: args.materiaId, periodo_id: args.periodoId,
      nota: args.nota, updated_at: new Date().toISOString(),
    }, { onConflict: "curso_id,alumno_id,materia_id,periodo_id" }).select("id")
    if (error) return { error: error.message }
    if (!data?.length) return { error: "No se pudo guardar (permisos)" }
  }
  revalidatePath(`/alumnos/${args.alumnoId}`)
  return null
}

// Tablas con datos por alumno+materia en el ciclo, y la clave que no puede repetirse
const TABLAS = [
  { tabla: "notas_avance", clave: "instancia" },
  { tabla: "calificaciones", clave: "periodo_id" },
  { tabla: "alumnos_materias_estado", clave: null },
  { tabla: "intensificaciones", clave: "instancia" },
] as const

/** Pasa TODO lo cargado del alumno en `desde` a `hacia` (materia mal cruzada). */
export async function moverMateriaAlumno(args: {
  alumnoId: string; cicloId: string; desde: string; hacia: string
}): Promise<Result> {
  if (args.desde === args.hacia) return { error: "Elegí otra materia" }
  const ctx = await contexto(args.alumnoId, args.cicloId)
  if ("error" in ctx) return { error: ctx.error }
  const { supabase } = ctx

  // Choques: si la materia destino ya tiene un dato en la misma instancia/período, no se pisa
  for (const { tabla, clave } of TABLAS) {
    const cols = clave ? `id, ${clave}` : "id"
    const [{ data: origen }, { data: destino }] = await Promise.all([
      supabase.from(tabla).select(cols).eq("alumno_id", args.alumnoId).eq("materia_id", args.desde).eq("ciclo_lectivo_id", args.cicloId),
      supabase.from(tabla).select(cols).eq("alumno_id", args.alumnoId).eq("materia_id", args.hacia).eq("ciclo_lectivo_id", args.cicloId),
    ])
    const o = (origen ?? []) as unknown as Record<string, string>[]
    const d = (destino ?? []) as unknown as Record<string, string>[]
    const choca = clave ? o.some((x) => d.some((y) => y[clave] === x[clave])) : o.length > 0 && d.length > 0
    if (choca) return { error: `La materia destino ya tiene datos cargados en ${tabla.replace(/_/g, " ")}. Borrá esa nota primero.` }
  }

  let movidos = 0
  for (const { tabla } of TABLAS) {
    const { data, error } = await supabase.from(tabla).update({ materia_id: args.hacia })
      .eq("alumno_id", args.alumnoId).eq("materia_id", args.desde).eq("ciclo_lectivo_id", args.cicloId).select("id")
    if (error) return { error: `${tabla}: ${error.message}` }
    movidos += data?.length ?? 0
  }
  revalidatePath(`/alumnos/${args.alumnoId}`)
  return { ok: `${movidos} registro${movidos !== 1 ? "s" : ""} movido${movidos !== 1 ? "s" : ""}` }
}

/** Saca la materia del alumno en el ciclo: borra notas, estado e intensificaciones. */
export async function quitarMateriaAlumno(args: { alumnoId: string; cicloId: string; materiaId: string }): Promise<Result> {
  const ctx = await contexto(args.alumnoId, args.cicloId)
  if ("error" in ctx) return { error: ctx.error }
  let borrados = 0
  for (const { tabla } of TABLAS) {
    const { data, error } = await ctx.supabase.from(tabla).delete()
      .eq("alumno_id", args.alumnoId).eq("materia_id", args.materiaId).eq("ciclo_lectivo_id", args.cicloId).select("id")
    if (error) return { error: `${tabla}: ${error.message}` }
    borrados += data?.length ?? 0
  }
  revalidatePath(`/alumnos/${args.alumnoId}`)
  return { ok: `${borrados} registro${borrados !== 1 ? "s" : ""} borrado${borrados !== 1 ? "s" : ""}` }
}
