import {
  Wheat, Ham, Milk, Bird, Beef, Egg, Hexagon, Sprout, Factory,
  type LucideIcon,
} from "lucide-react"

/**
 * Identidad visual por tipo de entorno formativo.
 *
 * Esto NO es color semántico (ver los tokens --success/--warning/--danger):
 * es color identificatorio, para reconocer el tambo del chanchero de un vistazo.
 * Por eso se queda como paleta propia, pero centralizada: antes se redefinía
 * dentro del render del dashboard, de `/entornos` y del detalle de entorno,
 * con valores que ya habían empezado a divergir entre sí.
 */
export interface EntornoVisual {
  icon: LucideIcon
  /** Clases Tailwind del contenedor del ícono (listados y tarjetas). */
  chip: string
  /** Clases del encabezado del detalle de entorno (hero). */
  hero: string
  /** Clases del texto sobre el hero. */
  heroText: string
  label: string
  emoji: string
}

const VISUAL: Record<string, EntornoVisual> = {
  tambo: {
    icon: Milk, label: "Tambo", emoji: "🐄",
    chip: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
    hero: "bg-gradient-to-br from-sky-100 to-sky-300 dark:from-sky-950 dark:to-sky-900",
    heroText: "text-sky-900 dark:text-sky-100",
  },
  porcinos: {
    icon: Ham, label: "Porcinos", emoji: "🐷",
    chip: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
    hero: "bg-gradient-to-br from-rose-100 to-rose-300 dark:from-rose-950 dark:to-rose-900",
    heroText: "text-rose-900 dark:text-rose-100",
  },
  avicola_postura: {
    icon: Egg, label: "Gallinas ponedoras", emoji: "🥚",
    chip: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    hero: "bg-gradient-to-br from-yellow-100 to-amber-200 dark:from-amber-950 dark:to-amber-900",
    heroText: "text-amber-900 dark:text-amber-100",
  },
  avicola_parrillero: {
    icon: Beef, label: "Pollos parrilleros", emoji: "🍗",
    chip: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
    hero: "bg-gradient-to-br from-orange-100 to-orange-300 dark:from-orange-950 dark:to-orange-900",
    heroText: "text-orange-900 dark:text-orange-100",
  },
  avicola: {
    icon: Bird, label: "Avícola", emoji: "🐔",
    chip: "bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
    hero: "bg-gradient-to-br from-amber-100 to-orange-300 dark:from-orange-950 dark:to-orange-900",
    heroText: "text-orange-900 dark:text-orange-100",
  },
  huerta: {
    icon: Sprout, label: "Huerta", emoji: "🥦",
    chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    hero: "bg-gradient-to-br from-emerald-100 to-emerald-300 dark:from-emerald-950 dark:to-emerald-900",
    heroText: "text-emerald-900 dark:text-emerald-100",
  },
  apicola: {
    icon: Hexagon, label: "Apícola", emoji: "🐝",
    chip: "bg-yellow-50 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
    hero: "bg-gradient-to-br from-yellow-100 to-yellow-300 dark:from-yellow-950 dark:to-yellow-900",
    heroText: "text-yellow-900 dark:text-yellow-100",
  },
  agricultura: {
    icon: Wheat, label: "Agricultura", emoji: "🌾",
    chip: "bg-lime-50 text-lime-800 dark:bg-lime-950 dark:text-lime-300",
    hero: "bg-gradient-to-br from-lime-100 to-green-300 dark:from-lime-950 dark:to-green-900",
    heroText: "text-green-900 dark:text-green-100",
  },
  industria: {
    icon: Factory, label: "Industria", emoji: "🏭",
    chip: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    hero: "bg-gradient-to-br from-violet-100 to-violet-300 dark:from-violet-950 dark:to-violet-900",
    heroText: "text-violet-900 dark:text-violet-100",
  },
}

const FALLBACK: EntornoVisual = {
  icon: Sprout,
  chip: "bg-muted text-muted-foreground",
  hero: "bg-gradient-to-br from-muted to-secondary",
  heroText: "text-foreground",
  label: "Entorno",
  emoji: "🌱",
}

export function entornoVisual(tipo: string | null | undefined): EntornoVisual {
  if (!tipo) return FALLBACK
  return VISUAL[tipo] ?? FALLBACK
}

/**
 * Acento agrario por tipo, para lo que necesita un color puntual y calculado
 * (sparkline de la tarjeta, avatar del responsable, botón de carga rápida).
 * Es la paleta terrosa que ya venía usando la tarjeta de entorno.
 *
 * Preferí `entornoVisual().chip/hero` cuando alcanza con clases: esto queda
 * para los casos donde hace falta el valor para componer una opacidad.
 */
export const ENTORNO_ACENTO: Record<string, string> = {
  agricultura:        "#6a7a4a",
  porcinos:           "#b25a3a",
  tambo:              "#4d6a7a",
  avicola:            "#c49a47",
  avicola_parrillero: "#a85f38",
  avicola_postura:    "#c49a47",
  apicola:            "#8d4327",
  huerta:             "#5c6b3a",
  industria:          "#6b5b95",
}

export const entornoAcento = (tipo: string | null | undefined): string =>
  (tipo && ENTORNO_ACENTO[tipo]) || "#6b7280"

/** Nombre legible del tipo de entorno. */
export const entornoLabel = (tipo: string | null | undefined): string =>
  entornoVisual(tipo).label
