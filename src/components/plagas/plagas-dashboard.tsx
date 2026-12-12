"use client"

// Dashboard de métricas del módulo de plagas. Sin librería de gráficos: las
// tendencias se dibujan con SVG inline (mismo enfoque que las sparklines del
// resto de la app). La idea de negocio: si el consumo de veneno baja mes a mes,
// hay menos roedores.

import { useMemo, useState } from "react"
import { StatCard } from "@/components/ui/stat-card"
import type { Inspeccion, Hallazgo, Cueva, TrampaConResumen } from "@/lib/queries/plagas"

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

function mesLabel(ym: string): string {
  const [a, m] = ym.split("-").map(Number)
  return `${MESES[m - 1]} ${String(a).slice(2)}`
}

/** Agrupa valores por mes (YYYY-MM) sumando, dentro del rango pedido. */
function serieMensual(rows: { fecha: string; valor: number }[], desde: string, hasta: string) {
  const map = new Map<string, number>()
  for (const r of rows) {
    if (r.fecha < desde || r.fecha > hasta) continue
    const ym = r.fecha.slice(0, 7)
    map.set(ym, (map.get(ym) ?? 0) + r.valor)
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([ym, valor]) => ({ ym, valor }))
}

/** Gráfico de barras simple en SVG. */
function BarChart({ data, color = "fill-primary", unidad }: { data: { ym: string; valor: number }[]; color?: string; unidad?: string }) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground py-8 text-center">Sin datos en el período.</p>
  const max = Math.max(1, ...data.map((d) => d.valor))
  const W = Math.max(data.length * 48, 240)
  const H = 140
  const padB = 22
  const bw = W / data.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 180 }} preserveAspectRatio="xMidYMid meet">
      {data.map((d, i) => {
        const h = ((H - padB) * d.valor) / max
        const x = i * bw + bw * 0.2
        const w = bw * 0.6
        const y = H - padB - h
        return (
          <g key={d.ym}>
            <rect x={x} y={y} width={w} height={h} rx={3} className={color} />
            <text x={x + w / 2} y={y - 4} textAnchor="middle" fontSize="9" fill="currentColor" className="fill-foreground font-mono">
              {d.valor.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
            </text>
            <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="9" fill="currentColor" className="fill-muted-foreground">
              {mesLabel(d.ym)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}


interface Props {
  trampas: TrampaConResumen[]
  inspecciones: Inspeccion[]
  hallazgos: Hallazgo[]
  cuevas: Cueva[]
}

export function PlagasDashboard({ trampas, inspecciones, hallazgos, cuevas }: Props) {
  // Rango por defecto: últimos 6 meses
  const hoy = new Date().toISOString().split("T")[0]
  const hace6 = (() => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d.toISOString().split("T")[0] })()
  const [desde, setDesde] = useState(hace6)
  const [hasta, setHasta] = useState(hoy)

  const consumoPorMes = useMemo(
    () => serieMensual(inspecciones.map((i) => ({ fecha: i.fecha, valor: i.cantidad_consumida })), desde, hasta),
    [inspecciones, desde, hasta]
  )
  const roedoresPorMes = useMemo(
    () => serieMensual(hallazgos.map((h) => ({ fecha: h.fecha, valor: h.cantidad })), desde, hasta),
    [hallazgos, desde, hasta]
  )
  const cuevasPorMes = useMemo(
    () => serieMensual(cuevas.map((c) => ({ fecha: c.fecha_deteccion, valor: 1 })), desde, hasta),
    [cuevas, desde, hasta]
  )

  // KPIs
  const trampasActivas = trampas.filter((t) => t.estado === "activa").length
  const trampasConConsumo = trampas.filter((t) => t.estado === "activa" && t.total_consumido > 0).length
  const pctConsumo = trampasActivas > 0 ? Math.round((trampasConConsumo / trampasActivas) * 100) : 0
  const cuevasActivas = cuevas.filter((c) => c.estado === "activa").length

  const roedoresEnRango = roedoresPorMes.reduce((s, r) => s + r.valor, 0)
  const mesesConDatos = roedoresPorMes.length || 1
  const promRoedores = Math.round((roedoresEnRango / mesesConDatos) * 10) / 10

  // Tendencia de consumo: comparo el último mes con el anterior
  const tendencia = (() => {
    if (consumoPorMes.length < 2) return null
    const ult = consumoPorMes.at(-1)!.valor
    const prev = consumoPorMes.at(-2)!.valor
    if (prev === 0) return null
    const pct = Math.round(((ult - prev) / prev) * 100)
    return pct
  })()

  const SELECT_CLS = "rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

  return (
    <div className="space-y-6">
      {/* Filtro de fechas */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Desde</span>
        <input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} className={SELECT_CLS} />
        <span className="text-xs text-muted-foreground">hasta</span>
        <input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} className={SELECT_CLS} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Trampas activas" value={trampasActivas} tono="neutral" />
        <StatCard label="Trampas con consumo" value={`${pctConsumo}%`} sub={`${trampasConConsumo} de ${trampasActivas}`} tono="atencion" />
        <StatCard label="Cuevas activas" value={cuevasActivas} tono={cuevasActivas > 0 ? "riesgo" : "neutral"} />
        <StatCard label="Roedores/mes (prom.)" value={promRoedores} sub={`${roedoresEnRango} en el período`} tono="info" />
      </div>

      {/* Consumo de veneno por mes */}
      <div className="bg-card rounded-xl border border-border p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Veneno consumido por mes</p>
          {tendencia != null && (
            <span className={`text-xs font-medium ${tendencia <= 0 ? "text-success" : "text-danger"}`}>
              {tendencia <= 0 ? "▼" : "▲"} {Math.abs(tendencia)}% vs. mes anterior
              {tendencia <= 0 ? " — menos roedores 👍" : ""}
            </span>
          )}
        </div>
        <BarChart data={consumoPorMes} color="fill-warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Roedores detectados por mes */}
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Roedores detectados por mes</p>
          <BarChart data={roedoresPorMes} color="fill-info" />
        </div>
        {/* Cuevas detectadas por mes */}
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Cuevas nuevas detectadas por mes</p>
          <BarChart data={cuevasPorMes} color="fill-danger" />
        </div>
      </div>
    </div>
  )
}
