"use client"

import { useState } from "react"
import { fechaLocal } from "@/lib/utils"

export interface Punto { fecha: string; valor: number | null }

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })
const compacto = (n: number) => (n >= 1000 ? `${NUM.format(n / 1000)}K` : NUM.format(n))
const fCorta = (f: string) => fechaLocal(f).toLocaleDateString("es-AR", { day: "numeric", month: "short" })

/** Escala "linda" para el eje: 0, paso, 2·paso… cubriendo el máximo. */
function ticks(max: number): number[] {
  if (max <= 0) return [0]
  const bruto = max / 3
  const mag = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto) ?? bruto
  const out = []
  for (let v = 0; v <= max + paso * 0.001; v += paso) out.push(v)
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + paso)
  return out
}

/**
 * Columnas diarias de una sola serie (leche, huevos). Una serie → sin leyenda:
 * el título de la tarjeta dice qué es. Tooltip por columna; el último valor va
 * rotulado. Días sin planilla quedan vacíos (no es lo mismo que 0).
 */
export function ColumnasDiarias({
  puntos,
  unidad,
  colorClase,
  alto = 168,
}: {
  puntos: Punto[]
  unidad: string
  /** Clases que definen --serie (ej. "[--serie:#3b82f6] dark:[--serie:#5585ec]") */
  colorClase: string
  alto?: number
}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = alto, padL = 34, padR = 8, padT = 18, padB = 22
  const max = Math.max(0, ...puntos.map((p) => p.valor ?? 0))
  const t = ticks(max)
  const top = t[t.length - 1] || 1
  const n = puntos.length
  const banda = (W - padL - padR) / n
  const ancho = Math.min(14, banda - 2)
  const y = (v: number) => padT + (1 - v / top) * (H - padT - padB)
  const ultimoIdx = puntos.map((p) => p.valor != null).lastIndexOf(true)
  const h = hover != null ? puntos[hover] : null

  return (
    <div className={`relative ${colorClase}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Valores diarios en ${unidad}`} onPointerLeave={() => setHover(null)}>
        {t.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
            <text x={padL - 6} y={y(v) + 3.5} textAnchor="end" className="fill-muted-foreground text-[10px]">{compacto(v)}</text>
          </g>
        ))}
        {puntos.map((p, i) => {
          const x = padL + i * banda + (banda - ancho) / 2
          const v = p.valor ?? 0
          const yy = y(v)
          const hgt = Math.max(0, y(0) - yy)
          const r = Math.min(4, hgt / 2, ancho / 2)
          return (
            <g key={p.fecha}>
              {p.valor != null && hgt > 0 && (
                <path
                  d={`M${x},${y(0)} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + ancho - r} Q${x + ancho},${yy} ${x + ancho},${yy + r} V${y(0)} Z`}
                  style={{ fill: "var(--serie)", opacity: hover == null || hover === i ? 1 : 0.45 }}
                />
              )}
              {/* hit target: toda la banda, más grande que la columna */}
              <rect
                x={padL + i * banda} y={padT} width={banda} height={H - padT - padB} fill="transparent"
                onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}
                tabIndex={0} onFocus={() => setHover(i)} aria-label={`${fCorta(p.fecha)}: ${p.valor == null ? "sin carga" : `${NUM.format(p.valor)} ${unidad}`}`}
              />
            </g>
          )
        })}
        {ultimoIdx >= 0 && hover == null && (
          <text
            x={Math.min(W - padR, padL + ultimoIdx * banda + banda / 2)}
            y={y(puntos[ultimoIdx].valor!) - 5}
            textAnchor="end"
            className="fill-foreground text-[11px] font-semibold"
          >
            {NUM.format(puntos[ultimoIdx].valor!)}
          </text>
        )}
        {[0, Math.floor(n / 2), n - 1].map((i) => puntos[i] && (
          <text key={i} x={padL + i * banda + banda / 2} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-muted-foreground text-[10px]">
            {fCorta(puntos[i].fecha)}
          </text>
        ))}
      </svg>
      {h && hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: `${((padL + hover * banda + banda / 2) / W) * 100}%` }}
        >
          <p className="font-semibold text-foreground">{h.valor == null ? "Sin carga" : `${NUM.format(h.valor)} ${unidad}`}</p>
          <p className="text-muted-foreground">{fechaLocal(h.fecha).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" })}</p>
        </div>
      )}
    </div>
  )
}

/** Mini tendencia para tarjetas KPI (sin ejes; los nulos cortan la línea). */
export function Sparkline({ valores, colorClase, alto = 36 }: { valores: (number | null)[]; colorClase: string; alto?: number }) {
  const W = 120, H = alto
  const nums = valores.filter((v): v is number => v != null)
  if (nums.length < 2) return <div style={{ height: H }} />
  const max = Math.max(...nums), min = Math.min(0, ...nums)
  const x = (i: number) => (i / (valores.length - 1)) * (W - 4) + 2
  const y = (v: number) => H - 3 - ((v - min) / (max - min || 1)) * (H - 8)
  let d = "", area = "", abierto = false, ini = 0
  valores.forEach((v, i) => {
    if (v == null) { if (abierto) area += `L${x(i - 1)},${H} L${x(ini)},${H} Z`; abierto = false; return }
    if (!abierto) { d += `M${x(i)},${y(v)}`; area += `M${x(i)},${y(v)}`; abierto = true; ini = i }
    else { d += `L${x(i)},${y(v)}`; area += `L${x(i)},${y(v)}` }
  })
  if (abierto) area += `L${x(valores.length - 1)},${H} L${x(ini)},${H} Z`
  const li = valores.map((v) => v != null).lastIndexOf(true)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-9 w-full ${colorClase}`} preserveAspectRatio="none" aria-hidden>
      <path d={area} style={{ fill: "var(--serie)", opacity: 0.1 }} />
      <path d={d} fill="none" style={{ stroke: "var(--serie)" }} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {li >= 0 && <circle cx={x(li)} cy={y(valores[li]!)} r={3} style={{ fill: "var(--serie)" }} className="stroke-card" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}
