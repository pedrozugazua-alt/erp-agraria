import { createClient } from "@/lib/supabase/server"

export interface Vehiculo {
  id: string
  nombre: string
  tipo: string
  marca: string | null
  modelo: string | null
  patente: string | null
  anio: number | null
  combustible: string | null
  activo: boolean
  observaciones: string | null
}

export interface VehiculoRegistro {
  id: string
  vehiculo_id: string
  tipo: string
  fecha: string
  vencimiento: string | null
  descripcion: string | null
  resultado: string | null
  km: number | null
  costo: number | null
  taller: string | null
}

export interface VehiculoResumen extends Vehiculo {
  vtv: VehiculoRegistro | null
  seguro: VehiculoRegistro | null
  ultimoMantenimiento: VehiculoRegistro | null
  registros: number
  litrosAnio: number
}

const COLS_VEH = "id, nombre, tipo, marca, modelo, patente, anio, combustible, activo, observaciones"
const COLS_REG = "id, vehiculo_id, tipo, fecha, vencimiento, descripcion, resultado, km, costo, taller"

export async function getVehiculos(escuelaId: string): Promise<Vehiculo[]> {
  const sb = await createClient()
  const { data } = await sb.from("vehiculos").select(COLS_VEH).eq("escuela_id", escuelaId).order("nombre")
  return (data ?? []) as Vehiculo[]
}

/** Vehículos con su última VTV / seguro / mantenimiento y litros cargados en el año. */
export async function getVehiculosResumen(escuelaId: string): Promise<VehiculoResumen[]> {
  const sb = await createClient()
  const anio = new Date().getFullYear()
  const [veh, regs, cargas] = await Promise.all([
    getVehiculos(escuelaId),
    sb.from("vehiculo_registros").select(COLS_REG).eq("escuela_id", escuelaId).order("fecha", { ascending: false }),
    sb.from("combustible_cargas").select("vehiculo_id, litros").eq("escuela_id", escuelaId).gte("fecha", `${anio}-01-01`).not("vehiculo_id", "is", null),
  ])
  const registros = (regs.data ?? []) as VehiculoRegistro[]
  const litros = new Map<string, number>()
  for (const c of (cargas.data ?? []) as { vehiculo_id: string; litros: number }[]) {
    litros.set(c.vehiculo_id, (litros.get(c.vehiculo_id) ?? 0) + Number(c.litros))
  }
  // registros viene ordenado por fecha desc → el primero de cada tipo es el último hecho
  const ultimo = (vid: string, tipo: string) => registros.find((r) => r.vehiculo_id === vid && r.tipo === tipo) ?? null
  return veh.map((v) => ({
    ...v,
    vtv: ultimo(v.id, "vtv"),
    seguro: ultimo(v.id, "seguro"),
    ultimoMantenimiento: ultimo(v.id, "mantenimiento"),
    registros: registros.filter((r) => r.vehiculo_id === v.id).length,
    litrosAnio: litros.get(v.id) ?? 0,
  }))
}

export async function getVehiculoDetalle(escuelaId: string, id: string) {
  const sb = await createClient()
  const [veh, regs, cargas] = await Promise.all([
    sb.from("vehiculos").select(COLS_VEH).eq("escuela_id", escuelaId).eq("id", id).maybeSingle(),
    sb.from("vehiculo_registros").select(COLS_REG).eq("vehiculo_id", id).order("fecha", { ascending: false }),
    sb.from("combustible_cargas").select("id, fecha, tipo, litros, precio_litro").eq("vehiculo_id", id).order("fecha", { ascending: false }).limit(200),
  ])
  if (!veh.data) return null
  return {
    vehiculo: veh.data as Vehiculo,
    registros: (regs.data ?? []) as VehiculoRegistro[],
    cargas: (cargas.data ?? []) as { id: string; fecha: string; tipo: string; litros: number; precio_litro: number | null }[],
  }
}

export interface VehiculoDocumento {
  id: string
  vehiculo_id: string
  tipo: string
  titular: string | null
  vencimiento: string | null
  nombre_archivo: string
  storage_path: string
  content_type: string | null
  tamano: number | null
  created_at: string
  signed_url: string | null
}

/** Documentos del vehículo con URL firmada (1 h) para verlos/descargarlos. */
export async function getDocumentosVehiculo(vehiculoId: string): Promise<VehiculoDocumento[]> {
  const sb = await createClient()
  const { data, error } = await sb
    .from("vehiculo_documentos")
    .select("id, vehiculo_id, tipo, titular, vencimiento, nombre_archivo, storage_path, content_type, tamano, created_at")
    .eq("vehiculo_id", vehiculoId)
    .order("created_at", { ascending: false })
  if (error || !data?.length) return []
  const rows = data as Omit<VehiculoDocumento, "signed_url">[]
  const { data: firmadas } = await sb.storage.from("vehiculos").createSignedUrls(rows.map((r) => r.storage_path), 3600)
  const url = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]))
  return rows.map((r) => ({ ...r, signed_url: url.get(r.storage_path) ?? null }))
}

/** Vencimientos de documentos (seguro, carnet…) por vehículo, para los avisos del listado. */
export async function getVencimientosDocumentos(escuelaId: string): Promise<{ vehiculo_id: string; tipo: string; titular: string | null; vencimiento: string }[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("vehiculo_documentos")
    .select("vehiculo_id, tipo, titular, vencimiento")
    .eq("escuela_id", escuelaId)
    .not("vencimiento", "is", null)
    .order("vencimiento", { ascending: false })
  // Me quedo con el último vencimiento de cada (vehículo, tipo, titular): el documento vigente.
  const vistos = new Set<string>()
  return ((data ?? []) as { vehiculo_id: string; tipo: string; titular: string | null; vencimiento: string }[]).filter((d) => {
    const k = `${d.vehiculo_id}|${d.tipo}|${(d.titular ?? "").toLowerCase()}`
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })
}
