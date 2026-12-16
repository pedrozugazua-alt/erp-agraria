// Config compartida (server + client) del flujo de carga diaria mobile.
// Un "tipo" = una planilla diaria de un entorno: el registro del día + sus
// salidas en `distribuciones` + el stock del entorno.

export type TipoCarga = "ordene" | "postura"

export interface ConfigCarga {
  tipo: TipoCarga
  entornoTipo: string
  /** Lo que se carga, para los textos: "ordeñe", "postura". */
  nombre: string
  verbo: string
  pregunta: string
  unidad: string
  unidadCorta: string
  producto: string
  productoUnidad: string
  tabla: "tambo_produccion" | "postura_produccion"
  colCantidad: "litros" | "huevos_totales"
  colAnimales: "vacas_en_ordeño" | "gallinas_activas"
  preguntaAnimales: string
  /** Postura: un registro por día. Tambo: puede haber mañana y tarde. */
  unicoPorDia: boolean
  conTurno: boolean
  /** Paso de los botones − / + */
  paso: number
  /** Atajos de cantidad en los destinos (ej. 1 maple = 30 huevos). */
  atajo?: { label: string; valor: number }
  /** Si no se reparte nada, ¿se registra una salida "a stock"? (tambo sí, gallinero no: queda como saldo) */
  sinDestinosVaAStock: boolean
  color: string
}

export const CARGAS: Record<TipoCarga, ConfigCarga> = {
  ordene: {
    tipo: "ordene", entornoTipo: "tambo",
    nombre: "ordeñe", verbo: "Cargar ordeñe", pregunta: "¿Cuántos litros?",
    unidad: "litros", unidadCorta: "L", producto: "Leche", productoUnidad: "L",
    tabla: "tambo_produccion", colCantidad: "litros", colAnimales: "vacas_en_ordeño",
    preguntaAnimales: "¿Cuántas vacas se ordeñaron?",
    unicoPorDia: false, conTurno: true, paso: 5,
    sinDestinosVaAStock: true, color: "#3f5f72",
  },
  postura: {
    tipo: "postura", entornoTipo: "avicola_postura",
    nombre: "postura", verbo: "Cargar huevos", pregunta: "¿Cuántos huevos se juntaron?",
    unidad: "huevos", unidadCorta: "huevos", producto: "Huevos", productoUnidad: "unidades",
    tabla: "postura_produccion", colCantidad: "huevos_totales", colAnimales: "gallinas_activas",
    preguntaAnimales: "¿Cuántas gallinas en postura?",
    unicoPorDia: true, conTurno: false, paso: 1,
    atajo: { label: "1 maple", valor: 30 },
    sinDestinosVaAStock: false, color: "#8a5d0c",
  },
}

export const tipoPorEntorno = (entornoTipo: string): TipoCarga | null =>
  (Object.values(CARGAS).find((c) => c.entornoTipo === entornoTipo)?.tipo) ?? null

/**
 * Destino de una salida, como clave estable:
 *  comedor | kiosco | cooperadora | proyecto | stock | descarte | cliente:<id> | entorno:<id> | nuevo
 */
export type ClaveDestino = string

export interface LineaDestino {
  clave: ClaveDestino
  cantidad: number
  precioUnitario: number | null
  /** Solo para clave "nuevo": nombre del cliente a crear. */
  nuevoNombre?: string | null
}

export interface OpcionDestino {
  clave: ClaveDestino
  label: string
  /** Último precio unitario usado para ese destino (se prellena). */
  ultimoPrecio: number | null
  /** Veces usado últimamente (para ordenar: los habituales primero). */
  usos: number
}

export const DESTINOS_FIJOS: { clave: ClaveDestino; label: string }[] = [
  { clave: "comedor", label: "Comedor" },
  { clave: "kiosco", label: "Kiosco" },
  { clave: "cooperadora", label: "Cooperadora" },
  { clave: "proyecto", label: "Proyecto" },
  { clave: "stock", label: "Queda en el entorno" },
  { clave: "descarte", label: "Descarte" },
]

/** Fila de distribuciones → clave de destino. */
export function claveDeDistribucion(d: {
  es_comedor?: boolean | null; es_stock?: boolean | null; es_descarte?: boolean | null
  destino_especial?: string | null; entorno_destino_id?: string | null; cliente_id?: string | null
}): ClaveDestino | null {
  if (d.es_comedor) return "comedor"
  if (d.es_stock) return "stock"
  if (d.es_descarte) return "descarte"
  if (d.destino_especial === "kiosco") return "kiosco"
  if (d.destino_especial === "cooperadora") return "cooperadora"
  if (d.destino_especial === "proyecto") return "proyecto"
  if (d.entorno_destino_id) return `entorno:${d.entorno_destino_id}`
  if (d.cliente_id) return `cliente:${d.cliente_id}`
  return null
}

export const hoyISO = () => new Date().toLocaleDateString("en-CA")
export const ayerISO = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toLocaleDateString("en-CA")
}
