"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"

type Res = { error: string } | null

const num = (v: FormDataEntryValue | null): number | null => {
  if (v == null || v === "") return null
  let s = String(v).trim()
  // "120.000" / "1.500,50" → separador de miles argentino
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "")
  const n = Number(s.replace(",", "."))
  return Number.isFinite(n) ? n : null
}
const txt = (v: FormDataEntryValue | null) => (v == null ? null : String(v).trim() || null)

async function ctx() {
  const session = await getSession()
  if (!session?.roles.length) return null
  return { escuelaId: session.roles[0].escuela_id, supabase: await createClient() }
}

function revalidar(id?: string | null) {
  revalidatePath("/vehiculos")
  if (id) revalidatePath(`/vehiculos/${id}`)
  revalidatePath("/combustibles")
}

/** Alta o edición (si viene `id`) de un vehículo. */
export async function guardarVehiculo(_prev: Res, formData: FormData): Promise<Res> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  const nombre = txt(formData.get("nombre"))
  if (!nombre) return { error: "Poné un nombre (ej: Ford, Combi, Tractor Deutz)" }
  const id = txt(formData.get("id"))
  const payload = {
    nombre,
    tipo: txt(formData.get("tipo")) ?? "vehiculo",
    marca: txt(formData.get("marca")),
    modelo: txt(formData.get("modelo")),
    patente: txt(formData.get("patente"))?.toUpperCase() ?? null,
    anio: num(formData.get("anio")),
    combustible: txt(formData.get("combustible")),
    activo: formData.get("activo") !== "false",
    observaciones: txt(formData.get("observaciones")),
  }
  const q = id
    ? c.supabase.from("vehiculos").update(payload).eq("id", id).eq("escuela_id", c.escuelaId).select("id")
    : c.supabase.from("vehiculos").insert({ ...payload, escuela_id: c.escuelaId }).select("id")
  const { data, error } = await q
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (sin permisos)." }
  revalidar(id)
  return null
}

export async function eliminarVehiculo(id: string): Promise<{ error?: string } | null> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  const { data, error } = await c.supabase.from("vehiculos").delete().eq("id", id).eq("escuela_id", c.escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos)." }
  revalidar()
  return null
}

/** Alta o edición de un registro (VTV, mantenimiento, seguro…). */
export async function guardarRegistroVehiculo(_prev: Res, formData: FormData): Promise<Res> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  const vehiculoId = txt(formData.get("vehiculo_id"))
  const tipo = txt(formData.get("tipo"))
  const fecha = txt(formData.get("fecha"))
  if (!vehiculoId || !tipo) return { error: "Falta el vehículo o el tipo" }
  if (!fecha) return { error: "Poné la fecha en que se hizo" }
  const vencimiento = txt(formData.get("vencimiento"))
  if (vencimiento && vencimiento < fecha) return { error: "El vencimiento no puede ser anterior a la fecha" }
  if (tipo === "vtv" && !vencimiento) return { error: "Para la VTV poné la fecha de vencimiento" }

  const id = txt(formData.get("id"))
  const payload = {
    vehiculo_id: vehiculoId,
    tipo,
    fecha,
    vencimiento,
    descripcion: txt(formData.get("descripcion")),
    resultado: txt(formData.get("resultado")),
    km: num(formData.get("km")),
    costo: num(formData.get("costo")),
    taller: txt(formData.get("taller")),
  }
  const q = id
    ? c.supabase.from("vehiculo_registros").update(payload).eq("id", id).eq("escuela_id", c.escuelaId).select("id")
    : c.supabase.from("vehiculo_registros").insert({ ...payload, escuela_id: c.escuelaId }).select("id")
  const { data, error } = await q
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo guardar (sin permisos)." }
  revalidar(vehiculoId)
  return null
}

export async function eliminarRegistroVehiculo(id: string, vehiculoId: string): Promise<{ error?: string } | null> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  const { data, error } = await c.supabase.from("vehiculo_registros").delete().eq("id", id).eq("escuela_id", c.escuelaId).select("id")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos)." }
  revalidar(vehiculoId)
  return null
}

/**
 * Registra un documento ya subido a Storage. El archivo lo sube el navegador
 * directo al bucket "vehiculos" (las server actions cortan en 1 MB y una foto
 * de celular pesa más); acá solo se valida y se guarda la fila.
 */
export async function registrarDocumentoVehiculo(input: {
  vehiculoId: string
  tipo: string
  titular: string | null
  vencimiento: string | null
  archivos: { nombre: string; path: string; contentType: string | null; tamano: number }[]
}): Promise<{ error?: string } | null> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  if (!input.archivos.length) return { error: "No hay archivos" }
  // El path lo arma el cliente: verifico que caiga en la carpeta de esta escuela y vehículo.
  const prefijo = `${c.escuelaId}/${input.vehiculoId}/`
  if (input.archivos.some((a) => !a.path.startsWith(prefijo))) return { error: "Ruta de archivo inválida" }

  const { error } = await c.supabase.from("vehiculo_documentos").insert(
    input.archivos.map((a) => ({
      escuela_id: c.escuelaId,
      vehiculo_id: input.vehiculoId,
      tipo: input.tipo || "otro",
      titular: input.titular?.trim() || null,
      vencimiento: input.vencimiento || null,
      nombre_archivo: a.nombre,
      storage_path: a.path,
      content_type: a.contentType,
      tamano: a.tamano,
    }))
  )
  if (error) {
    await c.supabase.storage.from("vehiculos").remove(input.archivos.map((a) => a.path))
    return { error: error.message }
  }
  revalidar(input.vehiculoId)
  return null
}

export async function eliminarDocumentoVehiculo(id: string, vehiculoId: string): Promise<{ error?: string } | null> {
  const c = await ctx()
  if (!c) return { error: "Sin autorización" }
  const { data, error } = await c.supabase
    .from("vehiculo_documentos").delete().eq("id", id).eq("escuela_id", c.escuelaId).select("storage_path")
  if (error) return { error: error.message }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos)." }
  await c.supabase.storage.from("vehiculos").remove((data as { storage_path: string }[]).map((d) => d.storage_path))
  revalidar(vehiculoId)
  return null
}
