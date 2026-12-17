"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronDown, FileText, User, Package, ArrowRight } from "lucide-react"
import { MovimientoTipoBadge } from "@/components/movimientos/movimiento-tipo-badge"
import type { MovimientoRow } from "@/lib/queries/entornos"
import { AlumnoLink } from "@/components/academico/alumno-link"

interface Props {
  movimientos: MovimientoRow[]
}

// Agrupar fechas en cubetas legibles
function bucketDate(fechaStr: string): { key: string; label: string; order: number } {
  const fecha = new Date(fechaStr + "T12:00:00Z")
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const diff = Math.floor((hoy.getTime() - fecha.getTime()) / 86_400_000)

  if (diff === 0) return { key: "hoy", label: "Hoy", order: 0 }
  if (diff === 1) return { key: "ayer", label: "Ayer", order: 1 }
  if (diff <= 7) return { key: "semana", label: "Esta semana", order: 2 }
  if (diff <= 30) return { key: "mes", label: "Este mes", order: 3 }
  // Por mes/año
  const mes = fecha.toLocaleDateString("es-AR", { month: "long", year: "numeric" })
  return { key: `mes-${fecha.getFullYear()}-${fecha.getMonth()}`, label: mes.charAt(0).toUpperCase() + mes.slice(1), order: 100 + (2030 - fecha.getFullYear()) * 12 + (12 - fecha.getMonth()) }
}

function MovimientoCard({ m, expanded, onToggle }: { m: MovimientoRow; expanded: boolean; onToggle: () => void }) {
  const prod = m.productos as { nombre: string } | null
  const recurso = m.recursos as { nombre: string } | null
  const lote = m.lotes as { codigo: string } | null
  const alumno = m.alumnos as { id?: string; nombre: string; apellido: string } | null
  const origen = m.entorno_origen_rel as { id: string; nombre: string } | null
  const destino = m.entorno_destino_rel as { id: string; nombre: string } | null
  const productoNombre = prod?.nombre ?? recurso?.nombre ?? "—"
  const destinoEspecial = m.destino_especial as string | null
  const hayDetalle = m.observaciones || alumno || lote || destinoEspecial

  return (
    <div className={`bg-card border border-border rounded-lg overflow-hidden transition-all ${expanded ? "shadow-sm" : ""}`}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3 py-2.5 flex items-start gap-3 hover:bg-card text-left transition-colors"
      >
        <div className="shrink-0 mt-0.5">
          <MovimientoTipoBadge tipo={m.tipo} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground truncate">{productoNombre}</p>
            {recurso && <span className="text-[9px] bg-info-muted text-info px-1.5 py-0 rounded font-medium">recurso</span>}
          </div>
          <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground flex-wrap">
            <span className="font-mono font-semibold text-foreground">{m.cantidad} {m.unidad_medida}</span>
            {origen && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <Link href={`/entornos/${origen.id}`} onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">
                  {origen.nombre}
                </Link>
              </>
            )}
            {destino && (
              <>
                <ArrowRight className="w-3 h-3 text-muted-foreground" />
                <Link href={`/entornos/${destino.id}`} onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">
                  {destino.nombre}
                </Link>
              </>
            )}
            {destinoEspecial && !destino && (
              <>
                <ArrowRight className="w-3 h-3 text-muted-foreground" />
                <span className="text-warning bg-warning-muted px-1.5 py-0.5 rounded font-medium capitalize">{destinoEspecial}</span>
              </>
            )}
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          <p className="text-xs font-mono text-muted-foreground whitespace-nowrap hidden sm:block">
            {new Date(m.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short" })}
          </p>
          {hayDetalle && (
            <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
          )}
        </div>
      </button>

      {expanded && hayDetalle && (
        <div className="border-t border-border bg-card px-3 py-2.5 space-y-1.5 text-xs">
          {m.observaciones && (
            <div className="flex items-start gap-2">
              <FileText className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-foreground">{m.observaciones}</p>
            </div>
          )}
          {alumno && (
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-muted-foreground" />
              <p className="text-foreground">Registró: {alumno.id ? <AlumnoLink id={alumno.id} apellido={alumno.apellido} nombre={alumno.nombre} /> : `${alumno.apellido}, ${alumno.nombre}`}</p>
            </div>
          )}
          {lote && (
            <div className="flex items-center gap-2">
              <Package className="w-3.5 h-3.5 text-muted-foreground" />
              <p className="text-foreground font-mono">Lote: {lote.codigo}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function MovimientosListView({ movimientos }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Agrupar por fecha
  const grupos = new Map<string, { label: string; order: number; items: MovimientoRow[] }>()
  for (const m of movimientos) {
    const b = bucketDate(m.fecha)
    if (!grupos.has(b.key)) grupos.set(b.key, { label: b.label, order: b.order, items: [] })
    grupos.get(b.key)!.items.push(m)
  }
  const gruposOrdenados = Array.from(grupos.entries()).sort(([, a], [, b]) => a.order - b.order)

  return (
    <div className="space-y-5">
      {gruposOrdenados.map(([key, g]) => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center gap-2 px-1">
            <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{g.label}</h3>
            <div className="flex-1 h-px bg-muted" />
            <span className="text-[10px] text-muted-foreground font-mono">{g.items.length}</span>
          </div>
          <div className="space-y-1.5">
            {g.items.map((m) => (
              <MovimientoCard
                key={m.id}
                m={m}
                expanded={expanded.has(m.id)}
                onToggle={() => toggle(m.id)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
