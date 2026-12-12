import { createClient } from "@/lib/supabase/server"

export interface PosturaAnimal {
  id: string
  caravana: string
  nombre: string | null
  categoria: string
  raza: string | null
  fecha_nacimiento: string | null
  fecha_ingreso: string | null
  activo: boolean
  motivo_baja: string | null
  fecha_baja: string | null
  observaciones: string | null
}

export interface PosturaProduccion {
  id: string
  fecha: string
  huevos_totales: number
  gallinas_activas: number | null
  huevos_cat_a: number | null
  huevos_cat_b: number | null
  rotos: number | null
  sucios: number | null
  destino: string | null
  precio_unidad: number | null
  observaciones: string | null
}

export interface PosturaAlimentacion {
  id: string
  fecha: string
  tipo_alimento: string | null
  kg_alimento: number
  costo_total: number | null
  observaciones: string | null
}

export interface PosturaSanidad {
  id: string
  animal_id: string | null
  animal_caravana: string | null
  tipo: string
  fecha: string
  descripcion: string
  producto: string | null
  dosis: string | null
  observaciones: string | null
}

export async function getPosturaAnimales(entornoId: string): Promise<PosturaAnimal[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("postura_animales")
    .select("*")
    .eq("entorno_id", entornoId)
    .order("caravana")
  return (data ?? []) as unknown as PosturaAnimal[]
}

export async function getPosturaProduccion(entornoId: string, cicloId: string): Promise<PosturaProduccion[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("postura_produccion")
    .select("*")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as PosturaProduccion[]
}

export async function getPosturaAlimentacion(entornoId: string, cicloId: string): Promise<PosturaAlimentacion[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("postura_alimentacion")
    .select("*")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as PosturaAlimentacion[]
}

export async function getPosturaSanidad(entornoId: string, cicloId: string): Promise<PosturaSanidad[]> {
  const sb = await createClient()
  const { data } = await sb
    .from("postura_sanidad")
    .select("*, postura_animales(caravana)")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })
  return (data ?? []).map((s) => ({
    ...s,
    animal_caravana: (s.postura_animales as unknown as { caravana: string } | null)?.caravana ?? null,
  })) as unknown as PosturaSanidad[]
}

export interface SaldoHuevos {
  /** Huevos sueltos disponibles (no entregados) al cierre de la última fecha con datos. */
  saldo: number
  /** Maples completos que se pueden armar con el saldo. */
  maples: number
  /** Huevos que sobran después de armar los maples completos. */
  sueltos: number
  /** Fecha del último movimiento considerado. */
  hasta: string | null
}

const HUEVOS_POR_MAPLE = 30

/**
 * Saldo de huevos "en mano" del gallinero: lo recolectado menos lo entregado,
 * acumulado hasta `hasta` (inclusive). Es derivado — nunca se guarda — así que
 * editar o borrar un registro lo recalcula solo.
 */
export async function getSaldoHuevos(entornoId: string, hasta?: string): Promise<SaldoHuevos> {
  const sb = await createClient()

  let qProd = sb.from("postura_produccion").select("fecha, huevos_totales").eq("entorno_id", entornoId)
  let qDist = sb.from("distribuciones").select("fecha, cantidad, es_stock")
    .eq("entorno_id", entornoId).eq("producto", "Huevos").eq("es_stock", false)
  if (hasta) {
    qProd = qProd.lte("fecha", hasta)
    qDist = qDist.lte("fecha", hasta)
  }

  const [{ data: prod }, { data: dist }] = await Promise.all([qProd, qDist])

  const recolectado = (prod ?? []).reduce((s, p) => s + Number(p.huevos_totales ?? 0), 0)
  const entregado = (dist ?? []).reduce((s, d) => s + Number(d.cantidad ?? 0), 0)
  const saldo = recolectado - entregado

  const fechas = [...(prod ?? []).map((p) => p.fecha), ...(dist ?? []).map((d) => d.fecha)].sort()

  return {
    saldo,
    maples: Math.floor(Math.max(saldo, 0) / HUEVOS_POR_MAPLE),
    sueltos: Math.max(saldo, 0) % HUEVOS_POR_MAPLE,
    hasta: fechas.length ? fechas[fechas.length - 1] : null,
  }
}
