// Los entornos de tipo `huerta` son tres cosas distintas en la escuela: la
// Huerta, el Vivero y el Monte frutal. Cada uno usa palabras y secciones
// propias. La variante sale de entorno_config.config.variante (o del nombre).

export type VarianteHuerta = "huerta" | "vivero" | "frutal"

export function varianteHuerta(nombre: string, config?: unknown): VarianteHuerta {
  const v = (config as { variante?: string } | null | undefined)?.variante
  if (v === "huerta" || v === "vivero" || v === "frutal") return v
  const n = nombre.toLowerCase()
  if (n.includes("vivero")) return "vivero"
  if (n.includes("frutal") || n.includes("monte")) return "frutal"
  return "huerta"
}

export const TEXTOS_HUERTA: Record<VarianteHuerta, {
  tipo: string
  item: string
  items: string
  /** Estado de un ítem vivo (en la tabla huerta_cultivos). */
  estadoActivo: "en_crecimiento" | "en_vivero"
  cantidad: string
  fecha: string
}> = {
  huerta: { tipo: "Huerta", item: "Cultivo", items: "Cultivos", estadoActivo: "en_crecimiento", cantidad: "Plantas (opcional)", fecha: "Fecha de siembra" },
  vivero: { tipo: "Vivero", item: "Planta", items: "Plantas", estadoActivo: "en_vivero", cantidad: "Cantidad de plantas", fecha: "Fecha de siembra o ingreso" },
  frutal: { tipo: "Monte frutal", item: "Especie", items: "Especies", estadoActivo: "en_crecimiento", cantidad: "Cantidad de plantas", fecha: "Fecha de plantación" },
}

export const LABORES_HUERTA: Record<string, string> = {
  riego: "Riego", poda: "Poda", desmalezado: "Desmalezado", fertilizacion: "Fertilización",
  fumigacion: "Curación / fumigación", siembra: "Siembra", trasplante: "Trasplante",
  preparacion: "Preparación del suelo", otro: "Otra labor",
}

/** Años de la planta a partir de su fecha de plantación. */
export function aniosDesde(fecha: string | null): number | null {
  if (!fecha) return null
  const [y, m, d] = fecha.split("-").map(Number)
  const hoy = new Date()
  let a = hoy.getFullYear() - y
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) a--
  return Math.max(0, a)
}
