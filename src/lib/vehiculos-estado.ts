// Helpers puros de vehículos/combustibles (los usan server y client).
import { fechaLocal } from "@/lib/utils"

export const TIPOS_VEHICULO = [
  { value: "vehiculo", label: "Vehículo" },
  { value: "tractor", label: "Tractor" },
  { value: "maquina", label: "Máquina / herramienta" },
  { value: "otro", label: "Otro" },
] as const

export const TIPOS_REGISTRO = [
  { value: "vtv", label: "VTV" },
  { value: "mantenimiento", label: "Mantenimiento / service" },
  { value: "seguro", label: "Seguro" },
  { value: "otro", label: "Otro" },
] as const

export type TipoRegistro = (typeof TIPOS_REGISTRO)[number]["value"]

export const labelRegistro = (t: string) => TIPOS_REGISTRO.find((x) => x.value === t)?.label ?? t
export const labelTipoVehiculo = (t: string) => TIPOS_VEHICULO.find((x) => x.value === t)?.label ?? t

/** Días que faltan hasta `fecha` (negativo si ya pasó). */
export function diasHasta(fecha: string): number {
  const hoy = new Date()
  hoy.setHours(12, 0, 0, 0)
  return Math.round((fechaLocal(fecha).getTime() - hoy.getTime()) / 86_400_000)
}

/** Estado de un vencimiento: vencido / por vencer (≤30 días) / vigente. */
export function estadoVencimiento(fecha: string | null): { tono: "exito" | "atencion" | "riesgo" | "neutral"; label: string } {
  if (!fecha) return { tono: "neutral", label: "Sin registro" }
  const d = diasHasta(fecha)
  if (d < 0) return { tono: "riesgo", label: `Vencida hace ${-d} d` }
  if (d === 0) return { tono: "riesgo", label: "Vence hoy" }
  if (d <= 30) return { tono: "atencion", label: `Vence en ${d} d` }
  return { tono: "exito", label: "Vigente" }
}

/** Clave de agrupamiento de destinos: "Tractores ", "tractores" y "TRACTORES" van juntos. */
export const claveDestino = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ")

export const TIPOS_DOCUMENTO = [
  { value: "seguro", label: "Seguro", vence: true },
  { value: "cedula_verde", label: "Cédula verde", vence: false },
  { value: "cedula_azul", label: "Cédula azul", vence: true },
  { value: "titulo", label: "Título", vence: false },
  { value: "vtv", label: "VTV", vence: true },
  { value: "carnet", label: "Carnet del chofer", vence: true },
  { value: "otro", label: "Otro", vence: false },
] as const

export const labelDocumento = (t: string) => TIPOS_DOCUMENTO.find((x) => x.value === t)?.label ?? t
