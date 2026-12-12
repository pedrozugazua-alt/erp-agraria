"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { claveDestino } from "@/lib/vehiculos-estado"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })

type Tipo = "nafta" | "gasoil"

export interface LineaCombustible {
  tipo: Tipo
  destino: string
  vehiculoId: string | null
  litros: number
  precioLitro: number | null
}

export interface GuardarCombustibleInput {
  /** Si viene, se corrige esa carga (y `lineas` trae una sola). */
  id?: string | null
  fecha: string
  lineas: LineaCombustible[]
  responsable: string | null
  observaciones: string | null
}

const revalidar = () => {
  revalidatePath("/combustibles")
  revalidatePath("/vehiculos")
  revalidatePath("/cargar")
}

/**
 * Alta de una o varias cargas del mismo día (gasoil y nafta juntos), o corrección de una (`id`).
 * Una sola carga por día + destino + tipo: si ya existe, se corrige esa (devuelve `existenteId`).
 */
export async function guardarCargaCombustible(input: GuardarCombustibleInput): Promise<{ error?: string; ids?: string[]; existenteId?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const { fecha } = input
  if (!fecha) return { error: "Poné la fecha" }
  // Se carga con atraso: solo se valida que no sea futura.
  if (fecha > new Date().toLocaleDateString("en-CA")) return { error: "La fecha no puede ser futura" }
  if (!input.lineas.length) return { error: "Elegí a qué le cargaste" }
  if (input.id && input.lineas.length !== 1) return { error: "Al corregir va una sola carga" }

  const { data: mismoDia } = await supabase
    .from("combustible_cargas")
    .select("id, tipo, destino, litros")
    .eq("escuela_id", escuelaId)
    .eq("fecha", fecha)
  const existentes = ((mismoDia ?? []) as { id: string; tipo: Tipo; destino: string; litros: number }[]).filter((c) => c.id !== input.id)

  const vistos = new Set<string>()
  const filas = []
  for (const l of input.lineas) {
    if (l.tipo !== "nafta" && l.tipo !== "gasoil") return { error: "Elegí nafta o gasoil" }
    const destino = l.destino?.trim()
    if (!destino) return { error: "Poné el destino (vehículo, tractores, pasto…)" }
    if (!(l.litros > 0)) return { error: `Poné los litros de ${l.tipo} a ${destino}` }
    const k = `${l.tipo}|${claveDestino(destino)}`
    if (vistos.has(k)) return { error: `${destino} tiene ${l.tipo} dos veces: sumalo en una sola.` }
    vistos.add(k)
    const dup = existentes.find((c) => c.tipo === l.tipo && claveDestino(c.destino) === claveDestino(destino))
    if (dup) {
      return {
        error: `Ese día ya hay ${NUM.format(Number(dup.litros))} L de ${l.tipo} cargados a ${dup.destino}. Corregí esa carga en vez de hacer otra.`,
        existenteId: dup.id,
      }
    }
    filas.push({
      fecha,
      tipo: l.tipo,
      destino,
      vehiculo_id: l.vehiculoId || null,
      litros: l.litros,
      precio_litro: l.precioLitro,
      responsable: input.responsable?.trim() || null,
      observaciones: input.observaciones?.trim() || null,
    })
  }

  const q = input.id
    ? supabase.from("combustible_cargas").update(filas[0]).eq("id", input.id).eq("escuela_id", escuelaId).select("id")
    : supabase.from("combustible_cargas").insert(filas.map((f) => ({ ...f, escuela_id: escuelaId }))).select("id")
  const { data, error } = await q
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (sin permisos)." }

  revalidar()
  return { ids: (data as { id: string }[]).map((d) => d.id) }
}

export async function eliminarCargaCombustible(id: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const supabase = await createClient()
  const { data, error } = await supabase.from("combustible_cargas").delete().eq("id", id).eq("escuela_id", session.roles[0].escuela_id).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos)." }
  revalidar()
  return null
}
