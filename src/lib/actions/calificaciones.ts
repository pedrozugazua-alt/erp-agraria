"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { permisoCargarNota } from "@/lib/auth/gate"
import { cargaSinRestriccion } from "@/lib/permisos"
import { ventanaAbierta } from "@/lib/queries/ventanas-carga"
import { APRUEBA_INTENSIF, APRUEBA_DIC_FEB } from "@/lib/calificacion-final"
import { editarModulo, EDITAN_NOTAS_POR_DEFECTO } from "@/lib/permisos"
import { getPermisosRol } from "@/lib/queries/permisos"
import type { AppRole } from "@/types/database"

async function getEscuelaId() {
  const session = await getSession()
  return session?.roles[0]?.escuela_id ?? null
}

export async function guardarNota(
  cursoId: string,
  cicloId: string,
  alumnoId: string,
  materiaId: string,
  periodoId: string,
  nota: number | null
): Promise<{ error?: string } | null> {
  const ok = await permisoCargarNota("calificaciones", { cicloId, cursoId, materiaId })
  if ("error" in ok) return { error: ok.error }
  const { escuelaId } = ok

  // Candado por ventana de carga: dirección/admin lo ignoran.
  if (!cargaSinRestriccion(ok.rol) && !(await ventanaAbierta(escuelaId, cicloId, "cuatrimestre", periodoId))) {
    return { error: "La carga de este cuatrimestre está cerrada por dirección." }
  }

  const supabase = await createClient()

  if (nota === null) {
    await supabase
      .from("calificaciones")
      .delete()
      .eq("curso_id", cursoId)
      .eq("alumno_id", alumnoId)
      .eq("materia_id", materiaId)
      .eq("periodo_id", periodoId)
    // Sin revalidatePath: la grilla ya actualiza la nota localmente (optimista).
    // Recargar el server acá hacía "saltar" la pantalla en cada carga.
    return null
  }

  const { error } = await supabase.from("calificaciones").upsert(
    {
      escuela_id: escuelaId,
      ciclo_lectivo_id: cicloId,
      curso_id: cursoId,
      alumno_id: alumnoId,
      materia_id: materiaId,
      periodo_id: periodoId,
      nota,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "curso_id,alumno_id,materia_id,periodo_id" }
  )

  if (error) return { error: error.message }
  // Sin revalidatePath: ver nota en la rama de borrado.
  return null
}

export async function crearPeriodo(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const escuelaId = await getEscuelaId()
  if (!escuelaId) return { error: "No autorizado" }

  const cicloId = formData.get("ciclo_lectivo_id") as string
  const supabase = await createClient()

  const { error } = await supabase.from("periodos_evaluacion").insert({
    escuela_id: escuelaId,
    ciclo_lectivo_id: cicloId,
    nombre: formData.get("nombre") as string,
    numero: Number(formData.get("numero")),
    fecha_inicio: (formData.get("fecha_inicio") as string) || null,
    fecha_fin: (formData.get("fecha_fin") as string) || null,
  })

  if (error) return { error: error.message }
  revalidatePath("/calificaciones")
  return null
}

export async function crearPeriodosDefault(
  cicloId: string,
  cicloAnio: number
): Promise<void> {
  const escuelaId = await getEscuelaId()
  if (!escuelaId) return

  const supabase = await createClient()
  await supabase.from("periodos_evaluacion").upsert(
    [
      { escuela_id: escuelaId, ciclo_lectivo_id: cicloId, nombre: "1° Cuatrimestre", numero: 1, fecha_inicio: `${cicloAnio}-03-01`, fecha_fin: `${cicloAnio}-07-15` },
      { escuela_id: escuelaId, ciclo_lectivo_id: cicloId, nombre: "2° Cuatrimestre", numero: 2, fecha_inicio: `${cicloAnio}-07-16`, fecha_fin: `${cicloAnio}-12-15` },
    ],
    { onConflict: "ciclo_lectivo_id,numero", ignoreDuplicates: true }
  )
  revalidatePath("/calificaciones")
}

/**
 * Nota de intensificación desde la planilla de la materia: del 1° o 2°
 * cuatrimestre ("1c" / "2c": aprueba con 7 o más), diciembre o febrero (aprueban con 4 o más)
 * (APRUEBA_INTENSIF); sin nota vuelve a "pendiente".
 */
export async function guardarNotaIntensificacion(a: {
  cicloId: string; cursoId: string; alumnoId: string; materiaId: string; instancia: "1c" | "2c" | "diciembre" | "febrero" | "marzo"; nota: number | null
  /** Ausente: no se presentó. Cuenta como rendida y no aprobada (sin nota). */
  ausente?: boolean
}): Promise<{ error?: string } | null> {
  const ok = await permisoCargarNota("calificaciones", a)
  if ("error" in ok) return { error: ok.error }
  if (a.nota != null && !(a.nota >= 1 && a.nota <= 10)) return { error: "La nota va de 1 a 10" }
  const supabase = await createClient()
  const { data: existe } = await supabase.from("intensificaciones").select("id")
    .eq("alumno_id", a.alumnoId).eq("materia_id", a.materiaId).eq("ciclo_lectivo_id", a.cicloId).eq("instancia", a.instancia).limit(1)
  const minimo = a.instancia === "1c" || a.instancia === "2c" ? APRUEBA_INTENSIF : APRUEBA_DIC_FEB
  if (a.ausente) a.nota = null
  const resultado = a.ausente ? "ausente" : a.nota == null ? "pendiente" : a.nota >= minimo ? "aprobada" : "desaprobada"
  const id = (existe?.[0] as { id: string } | undefined)?.id
  const { data, error } = id
    ? await supabase.from("intensificaciones").update({ nota: a.nota, resultado, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : a.nota == null && !a.ausente
      ? { data: [{ id: "-" }], error: null }
      : await supabase.from("intensificaciones").insert({
          escuela_id: ok.escuelaId, ciclo_lectivo_id: a.cicloId, curso_id: a.cursoId, alumno_id: a.alumnoId, materia_id: a.materiaId,
          instancia: a.instancia, resultado, nota: a.nota, registrado_por: ok.session.user.id,
        }).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (permisos)" }
  revalidatePath("/calificaciones")
  revalidatePath("/intensificacion")
  return null
}

/**
 * Cursa (C) o recursa (R) una materia este ciclo. La marcan las preceptoras:
 * R = fila en alumnos_materias_estado con estado "recursada"; C = "cursando".
 */
export async function marcarCursada(a: { cicloId: string; alumnoId: string; materiaId: string; recursa: boolean }): Promise<{ error?: string } | null> {
  const session = await getSession()
  const activo = session?.roles[0]
  if (!session || !activo) return { error: "No autorizado" }
  const rol = activo.rol as AppRole
  const permisos = await getPermisosRol(activo.escuela_id, rol).catch(() => ({}))
  const puede = editarModulo("calificaciones", rol, permisos, EDITAN_NOTAS_POR_DEFECTO)
    || editarModulo("alumnos", rol, permisos, ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"])
  if (!puede) return { error: "Tu rol no puede marcar cursa / recursa" }
  const supabase = await createClient()
  const estado = a.recursa ? "recursada" : "cursando"
  const { data: fila } = await supabase.from("alumnos_materias_estado").select("id")
    .eq("alumno_id", a.alumnoId).eq("materia_id", a.materiaId).eq("ciclo_lectivo_id", a.cicloId).limit(1)
  const id = (fila?.[0] as { id: string } | undefined)?.id
  const { data, error } = id
    ? await supabase.from("alumnos_materias_estado").update({ estado, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await supabase.from("alumnos_materias_estado").insert({
        escuela_id: activo.escuela_id, ciclo_lectivo_id: a.cicloId, alumno_id: a.alumnoId, materia_id: a.materiaId,
        estado, registrado_por: session.user.id,
      }).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (permisos)" }
  revalidatePath("/calificaciones")
  revalidatePath("/recursantes")
  return null
}

/** Quiénes acomodan la lista de una materia (agregar recursantes de otros cursos, quitar). */
const GESTIONAN_LISTA: AppRole[] = ["preceptora", "directora", "director_provincial", "inspector", "equipo_orientacion", "jefe_area", "administrativo"]

/**
 * Lista de una materia: "agregar" suma a un alumno de otro curso que la recursa
 * (queda con R); "quitar" lo saca de la lista de esta materia este ciclo (no lo
 * da de baja de la escuela: eso se hace desde su ficha).
 */
export async function gestionarAlumnoMateria(a: { cicloId: string; alumnoId: string; materiaId: string; accion: "agregar" | "quitar" }): Promise<{ error?: string } | null> {
  const session = await getSession()
  const activo = session?.roles[0]
  if (!session || !activo) return { error: "No autorizado" }
  if (!GESTIONAN_LISTA.includes(activo.rol as AppRole)) return { error: "Solo preceptoría, dirección, EOE y jefes de área acomodan la lista" }
  const supabase = await createClient()
  const estado = a.accion === "agregar" ? "recursada" : "no_cursa"
  const { data: fila } = await supabase.from("alumnos_materias_estado").select("id")
    .eq("alumno_id", a.alumnoId).eq("materia_id", a.materiaId).eq("ciclo_lectivo_id", a.cicloId).limit(1)
  const id = (fila?.[0] as { id: string } | undefined)?.id
  const { data, error } = id
    ? await supabase.from("alumnos_materias_estado").update({ estado, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await supabase.from("alumnos_materias_estado").insert({
        escuela_id: activo.escuela_id, ciclo_lectivo_id: a.cicloId, alumno_id: a.alumnoId, materia_id: a.materiaId,
        estado, registrado_por: session.user.id,
      }).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (permisos)" }
  revalidatePath("/calificaciones")
  revalidatePath("/recursantes")
  return null
}
