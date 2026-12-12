"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { ParrilleroLote, ParrilleroSanidad, ParrilleroFaena } from "@/lib/queries/parrillero"
import type { TareaProgramada } from "@/lib/queries/tareas"
import { fechaLocal } from "@/lib/utils"

const ESTADO_STYLE: Record<string, string> = {
  activo:  "bg-success-muted text-success",
  faenado: "bg-muted text-muted-foreground",
  vendido: "bg-info-muted text-info",
  cerrado: "bg-warning-muted text-muted-foreground",
}

function fmt(d: string | null) {
  if (!d) return "—"
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })
}

type Evento =
  | { tipo: "sanidad"; fecha: string; data: ParrilleroSanidad }
  | { tipo: "faena"; fecha: string; data: ParrilleroFaena }

interface Props {
  lote: ParrilleroLote
  sanidad: ParrilleroSanidad[]
  faenas: ParrilleroFaena[]
  tareas?: TareaProgramada[]
  open: boolean
  onClose: () => void
}

export function ParrilleroLoteFichaSheet({ lote, sanidad, faenas, tareas = [], open, onClose }: Props) {
  const misSanidad = sanidad.filter((s) => s.lote_id === lote.id)
  const misFaenas = faenas.filter((f) => f.lote_id === lote.id)

  const mortPct = lote.cantidad_inicial > 0 ? (lote.bajas_acumuladas / lote.cantidad_inicial) * 100 : 0
  const dias = Math.floor((Date.now() - fechaLocal(lote.fecha_ingreso).getTime()) / 86400000)

  const eventos: Evento[] = [
    ...misSanidad.map((s): Evento => ({ tipo: "sanidad", fecha: s.fecha, data: s })),
    ...misFaenas.map((f): Evento => ({ tipo: "faena", fecha: f.fecha_faena, data: f })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <SheetTitle className="text-lg font-semibold text-foreground">{lote.nombre}</SheetTitle>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize ${ESTADO_STYLE[lote.estado] ?? "bg-muted text-muted-foreground"}`}>
                  {lote.estado}
                </span>
                {lote.raza && <span className="text-xs text-muted-foreground">{lote.raza}</span>}
                {lote.galpon_nombre && <span className="text-xs text-muted-foreground">📍 {lote.galpon_nombre}</span>}
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* KPIs */}
        <div className="grid grid-cols-5 divide-x divide-border border-b border-border bg-card">
          <div className="px-2 py-3 text-center">
            <p className="text-xl font-mono font-bold text-foreground">{dias}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">días</p>
          </div>
          <div className="px-2 py-3 text-center">
            <p className="text-xl font-mono font-bold text-foreground">{lote.aves_actuales.toLocaleString("es-AR")}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">aves / {lote.cantidad_inicial}</p>
          </div>
          <div className={`px-2 py-3 text-center ${mortPct > 5 ? "bg-danger-muted" : mortPct > 2 ? "bg-warning-muted" : ""}`}>
            <p className={`text-xl font-mono font-bold ${mortPct > 5 ? "text-red-600" : mortPct > 2 ? "text-amber-600" : "text-foreground"}`}>
              {mortPct.toFixed(1)}%
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">mort.</p>
          </div>
          <div className="px-2 py-3 text-center">
            <p className="text-xl font-mono font-bold text-success">
              {lote.ultimo_peso_gr ? (lote.ultimo_peso_gr / 1000).toFixed(2) : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">kg/ave</p>
          </div>
          <div className="px-2 py-3 text-center">
            <p className="text-xl font-mono font-bold text-foreground">
              {lote.total_alimento_kg > 0 ? `${lote.total_alimento_kg.toLocaleString("es-AR", { maximumFractionDigits: 0 })}` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">kg alim.</p>
          </div>
        </div>

        {/* Tareas del lote */}
        {tareas.length > 0 && (
          <div className="px-5 py-3 border-b border-border space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              Tareas pendientes ({tareas.filter((t) => !t.completada).length})
            </p>
            {tareas
              .sort((a, b) => a.fecha_prevista.localeCompare(b.fecha_prevista))
              .map((t) => {
                const hoy = new Date().toISOString().split("T")[0]
                const vencida = !t.completada && t.fecha_prevista < hoy
                const hoyLabel = t.fecha_prevista === hoy
                return (
                  <div key={t.id} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 ${t.completada ? "opacity-40" : vencida ? "bg-danger-muted" : hoyLabel ? "bg-warning-muted" : "bg-background"}`}>
                    <div className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${t.completada ? "bg-primary" : vencida ? "bg-red-500" : "bg-warning"}`} />
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium leading-snug ${t.completada ? "line-through text-muted-foreground" : "text-foreground"}`}>{t.titulo}</p>
                      <p className={`text-[10px] font-mono ${vencida ? "text-red-500" : "text-muted-foreground"}`}>
                        {new Date(t.fecha_prevista + "T12:00:00Z").toLocaleDateString("es-AR")}
                        {vencida && " · vencida"}
                        {hoyLabel && " · hoy"}
                      </p>
                    </div>
                  </div>
                )
              })}
          </div>
        )}

        {/* Timeline */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sin eventos de sanidad ni faena para este lote.</p>
          ) : (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial ({eventos.length} eventos)
              </p>
              {eventos.map((ev, i) => (
                <div key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      ev.tipo === "sanidad" ? "bg-info" : "bg-warning"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        ev.tipo === "sanidad" ? "bg-info-muted text-info" : "bg-warning-muted text-warning"
                      }`}>
                        {ev.tipo === "sanidad" ? ev.data.tipo : "Faena"}
                      </span>
                    </div>
                    {ev.tipo === "sanidad" ? (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground">{ev.data.descripcion}</p>
                        {ev.data.producto && (
                          <p className="text-xs text-muted-foreground">{ev.data.producto}{ev.data.dosis ? ` · ${ev.data.dosis}` : ""}</p>
                        )}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>}
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-warning">
                          {ev.data.cantidad_faenados.toLocaleString("es-AR")} aves
                          {ev.data.peso_canal_total_kg != null && ` · ${ev.data.peso_canal_total_kg.toFixed(0)} kg canal`}
                        </p>
                        {ev.data.destino && <p className="text-xs text-muted-foreground">{ev.data.destino}</p>}
                        {ev.data.precio_kg != null && (
                          <p className="text-xs text-muted-foreground">${ev.data.precio_kg.toLocaleString("es-AR")}/kg</p>
                        )}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-border bg-card">
          <div className="flex gap-4 text-label text-muted-foreground">
            <span>Ingreso: {fmt(lote.fecha_ingreso)}</span>
            {lote.proveedor && <span>Proveedor: {lote.proveedor}</span>}
            {lote.fecha_cierre && <span>Cierre: {fmt(lote.fecha_cierre)}</span>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
