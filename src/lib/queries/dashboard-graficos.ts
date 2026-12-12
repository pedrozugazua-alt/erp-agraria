import { createClient } from "@/lib/supabase/server"
import { fetchAll } from "@/lib/supabase/fetch-all"

export interface PuntoDia {
  fecha: string
  /** null = ese día no se cargó planilla (no es lo mismo que 0) */
  valor: number | null
}

export interface SerieProduccion {
  dias: PuntoDia[]
  mes: number
  /** Mismo tramo de días del mes anterior (1 al día de hoy), para comparar parejo. */
  mesAnterior: number
  ultimo: PuntoDia | null
}

const iso = (d: Date) => d.toLocaleDateString("en-CA")

function armarSerie(rows: { fecha: string; v: number }[], dias: number): SerieProduccion {
  const porDia = new Map<string, number>()
  for (const r of rows) porDia.set(r.fecha, (porDia.get(r.fecha) ?? 0) + r.v)

  const hoy = new Date()
  const serie: PuntoDia[] = []
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(hoy)
    d.setDate(d.getDate() - i)
    const k = iso(d)
    serie.push({ fecha: k, valor: porDia.has(k) ? porDia.get(k)! : null })
  }

  const inicioMes = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
  const iniAnt = iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1))
  const finAnt = iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, hoy.getDate()))
  let mes = 0, mesAnterior = 0
  for (const [f, v] of porDia) {
    if (f >= inicioMes) mes += v
    else if (f >= iniAnt && f <= finAnt) mesAnterior += v
  }
  const ultimo = [...serie].reverse().find((p) => p.valor != null) ?? null
  return { dias: serie, mes, mesAnterior, ultimo }
}

/** Leche (tambo) y huevos (postura) por día, para los gráficos del inicio. */
export async function getSeriesProduccion(
  escuelaId: string,
  entornoIds: string[] | null,
  dias = 30
): Promise<{ leche: SerieProduccion; huevos: SerieProduccion }> {
  const sb = await createClient()
  const hoy = new Date()
  // Desde el 1° del mes anterior o hace `dias` días, lo que sea antes.
  const desdeA = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)
  const desdeB = new Date(hoy)
  desdeB.setDate(desdeB.getDate() - dias)
  const desde = iso(desdeA < desdeB ? desdeA : desdeB)

  const filtrar = <T extends { entorno_id: string }>(rows: T[]) =>
    entornoIds?.length ? rows.filter((r) => entornoIds.includes(r.entorno_id)) : rows

  const [leche, huevos] = await Promise.all([
    fetchAll<{ fecha: string; litros: number; entorno_id: string }>((d, h) =>
      sb.from("tambo_produccion").select("fecha, litros, entorno_id").eq("escuela_id", escuelaId).gte("fecha", desde).range(d, h)
    ).catch(() => []),
    fetchAll<{ fecha: string; huevos_totales: number; entorno_id: string }>((d, h) =>
      sb.from("postura_produccion").select("fecha, huevos_totales, entorno_id").eq("escuela_id", escuelaId).gte("fecha", desde).range(d, h)
    ).catch(() => []),
  ])

  return {
    leche: armarSerie(filtrar(leche).map((r) => ({ fecha: r.fecha, v: Number(r.litros) || 0 })), dias),
    huevos: armarSerie(filtrar(huevos).map((r) => ({ fecha: r.fecha, v: Number(r.huevos_totales) || 0 })), dias),
  }
}
