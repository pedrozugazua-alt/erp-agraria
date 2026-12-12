// Config compartida de Intensificación — SIN imports de servidor.

export type Instancia = "diciembre" | "febrero" | "marzo"
export type Resultado = "pendiente" | "aprobada" | "desaprobada" | "ausente"

export const INSTANCIAS: { id: Instancia; label: string }[] = [
  { id: "diciembre", label: "Diciembre" },
  { id: "febrero", label: "Febrero" },
  { id: "marzo", label: "Marzo" },
]

export interface ResultadoConfig {
  id: Resultado
  label: string
  /** chip/badge */
  badge: string
  dot: string
}

export const RESULTADOS: ResultadoConfig[] = [
  { id: "pendiente",   label: "Pendiente",   badge: "bg-[#fef3c7] text-[#b45309]", dot: "#d97706" },
  { id: "aprobada",    label: "Aprobada",    badge: "bg-[#dcfce7] text-[#15803d]", dot: "#16a34a" },
  { id: "desaprobada", label: "Desaprobada", badge: "bg-[#fee2e2] text-[#b91c1c]", dot: "#dc2626" },
  { id: "ausente",     label: "Ausente",     badge: "bg-[#f3f4f6] text-[#6b7280]", dot: "#9ca3af" },
]

export function resultadoConfig(r: string): ResultadoConfig {
  return RESULTADOS.find((x) => x.id === r) ?? RESULTADOS[0]
}

export function instanciaLabel(id: string): string {
  return INSTANCIAS.find((i) => i.id === id)?.label ?? id
}
