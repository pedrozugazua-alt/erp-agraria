"use client"

import { X } from "lucide-react"
import type { OpcionDestino } from "@/lib/carga-diaria-config"
import { cn } from "@/lib/utils"

export type LineaDestinoUI = { clave: string; cantidad: string; precio: string; nuevo: string }

export const lineasAPayload = (ls: LineaDestinoUI[]) =>
  ls.filter((l) => l.clave).map((l) => ({
    clave: l.clave,
    cantidad: Number(l.cantidad.replace(",", ".")) || 0,
    precioUnitario: l.precio ? Number(l.precio.replace(",", ".")) : null,
    nuevoNombre: l.nuevo,
  }))

/**
 * Repartir una producción en varios destinos (comedor, kiosco, clientes…),
 * cada uno con su cantidad y precio. Mismo patrón para leche, huevos, carne.
 */
export function DestinosEditor({
  opciones, lineas, onChange, total, unidad, etiquetaPrecio,
}: {
  opciones: OpcionDestino[]
  lineas: LineaDestinoUI[]
  onChange: (ls: LineaDestinoUI[]) => void
  /** Lo que hay para repartir (para mostrar cuánto queda). */
  total: number
  unidad: string
  etiquetaPrecio: string
}) {
  const repartido = lineas.reduce((s, l) => s + (Number(l.cantidad.replace(",", ".")) || 0), 0)
  const quedan = Math.round((total - repartido) * 100) / 100
  const upd = (i: number, k: keyof LineaDestinoUI, v: string) => onChange(lineas.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  const habituales = opciones.slice(0, 6)

  return (
    <div className="flex flex-col gap-2">
      {/* Atajos: tocar un destino lo agrega con lo que queda */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {habituales.map((o) => {
          const usado = lineas.some((l) => l.clave === o.clave)
          return (
            <button key={o.clave} type="button" disabled={usado}
              onClick={() => onChange([...lineas, { clave: o.clave, cantidad: quedan > 0 ? String(quedan) : "", precio: o.ultimoPrecio != null ? String(o.ultimoPrecio) : "", nuevo: "" }])}
              className={cn("min-h-12 rounded-xl border-2 px-2 text-[15px] font-bold leading-tight", usado ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>
              {usado ? "✓ " : "+ "}{o.label}
            </button>
          )
        })}
      </div>

      {lineas.map((l, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-2xl border-2 border-primary/30 bg-card p-3">
          <div className="flex gap-2">
            <select value={l.clave} onChange={(e) => upd(i, "clave", e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-border bg-card px-2 text-base font-semibold" aria-label="Destino">
              <option value="">Elegí destino…</option>
              {opciones.map((d) => <option key={d.clave} value={d.clave}>{d.label}</option>)}
              <option value="nuevo">+ Otro (nuevo)</option>
            </select>
            <button type="button" onClick={() => onChange(lineas.filter((_, j) => j !== i))} aria-label="Quitar destino" className="flex size-12 shrink-0 items-center justify-center rounded-xl text-danger"><X className="size-5" /></button>
          </div>
          {l.clave === "nuevo" && <input value={l.nuevo} onChange={(e) => upd(i, "nuevo", e.target.value)} placeholder="¿Quién? (ej. Juan Pérez)" className="min-h-12 rounded-xl border-2 border-border px-3" />}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">Cantidad ({unidad})
              <input inputMode="decimal" value={l.cantidad} onChange={(e) => upd(i, "cantidad", e.target.value.replace(/[^\d.,]/g, ""))} className="min-h-12 rounded-xl border-2 border-border px-3 text-lg font-semibold text-foreground" />
            </label>
            {!["stock", "descarte", "comedor"].includes(l.clave) && (
              <label className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">{etiquetaPrecio}
                <input inputMode="decimal" value={l.precio} onChange={(e) => upd(i, "precio", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="sin cargo" className="min-h-12 rounded-xl border-2 border-border px-3 text-lg text-foreground" />
              </label>
            )}
          </div>
        </div>
      ))}

      {lineas.length > 0 && (
        <p className={cn("rounded-xl px-3 py-2 text-sm font-bold", quedan < 0 ? "bg-danger-muted text-danger" : quedan === 0 ? "bg-success-muted text-success" : "bg-muted")}>
          {quedan < 0 ? `Te pasaste por ${-quedan} ${unidad}` : quedan === 0 ? "Repartido todo" : `Quedan ${quedan} ${unidad} sin repartir (quedan en stock)`}
        </p>
      )}
    </div>
  )
}
