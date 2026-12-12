// Config compartida de Notas de Avance — SIN imports de servidor,
// para poder usarse tanto en Server como en Client Components.

export type Valoracion = "sostenida" | "en_proceso" | "discontinua"

export interface ValoracionConfig {
  id: Valoracion
  label: string   // texto completo (régimen)
  short: string   // etiqueta corta para la pill
  /** clases tailwind cuando está activa */
  active: string
  /** clases tailwind cuando está inactiva (seleccionable) */
  idle: string
  /** color sólido para indicadores */
  dot: string
}

export const VALORACIONES: ValoracionConfig[] = [
  {
    id: "sostenida",
    label: "Trayectoria sostenida",
    short: "Sostenida",
    active: "bg-[#16a34a] text-white border-[#16a34a]",
    idle: "bg-white text-[#16a34a] border-[#bbf7d0] hover:bg-[#f0fdf4]",
    dot: "#16a34a",
  },
  {
    id: "en_proceso",
    label: "Trayectoria en proceso",
    short: "En proceso",
    active: "bg-[#d97706] text-white border-[#d97706]",
    idle: "bg-white text-[#b45309] border-[#fde68a] hover:bg-[#fefce8]",
    dot: "#d97706",
  },
  {
    id: "discontinua",
    label: "Trayectoria discontinua",
    short: "Discontinua",
    active: "bg-[#dc2626] text-white border-[#dc2626]",
    idle: "bg-white text-[#b91c1c] border-[#fecaca] hover:bg-[#fef2f2]",
    dot: "#dc2626",
  },
]

export function valoracionConfig(v: Valoracion | null): ValoracionConfig | null {
  return VALORACIONES.find((x) => x.id === v) ?? null
}

export interface InstanciaAvance {
  id: string
  label: string
}

// Estructura temporal del régimen: dos notas de avance (1er y 2do período).
export const INSTANCIAS_AVANCE: InstanciaAvance[] = [
  { id: "1er_avance", label: "1er Avance" },
  { id: "2do_avance", label: "2do Avance" },
]
