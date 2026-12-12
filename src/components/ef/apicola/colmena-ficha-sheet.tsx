"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { ApicolaColmena, ApicolaRevision, ApicolaCosecha, ApicolaSanidad } from "@/lib/queries/apicola"

const TIPO_LABEL: Record<string, string> = {
  langstroth: "Langstroth", dadant: "Dadant", colmena_rustica: "Rústica", otro: "Otro",
}

function fmt(d: string | null) {
  if (!d) return "—"
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })
}

type Evento =
  | { tipo: "revision"; fecha: string; data: ApicolaRevision }
  | { tipo: "cosecha"; fecha: string; data: ApicolaCosecha }
  | { tipo: "sanidad"; fecha: string; data: ApicolaSanidad }

interface Props {
  colmena: ApicolaColmena
  revisiones: ApicolaRevision[]
  cosechas: ApicolaCosecha[]
  sanidad: ApicolaSanidad[]
  open: boolean
  onClose: () => void
}

export function ApicolaColmenaFichaSheet({ colmena, revisiones, cosechas, sanidad, open, onClose }: Props) {
  const misRevisiones = revisiones.filter((r) => r.colmena_id === colmena.id)
  const misCosechas = cosechas.filter((c) => c.colmena_id === colmena.id)
  const misSanidad = sanidad.filter((s) => s.colmena_id === colmena.id)

  const kgTotal = misCosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const ultimaRevision = misRevisiones[0]

  const eventos: Evento[] = [
    ...misRevisiones.map((r): Evento => ({ tipo: "revision", fecha: r.fecha, data: r })),
    ...misCosechas.map((c): Evento => ({ tipo: "cosecha", fecha: c.fecha, data: c })),
    ...misSanidad.map((s): Evento => ({ tipo: "sanidad", fecha: s.fecha, data: s })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <SheetTitle className="text-lg font-mono font-bold text-warning">
            {colmena.codigo}
          </SheetTitle>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-xs px-2 py-0.5 rounded bg-warning-muted text-warning font-medium">
              {TIPO_LABEL[colmena.tipo] ?? colmena.tipo}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${colmena.activa ? "bg-success-muted text-success" : "bg-muted text-muted-foreground"}`}>
              {colmena.activa ? "Activa" : "Inactiva"}
            </span>
            {colmena.ubicacion && <span className="text-xs text-muted-foreground">📍 {colmena.ubicacion}</span>}
          </div>
        </SheetHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 divide-x divide-border border-b border-border bg-card">
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misRevisiones.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Revisiones</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misCosechas.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Cosechas</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-xl font-mono font-bold text-warning">
              {kgTotal > 0 ? `${kgTotal.toFixed(1)}` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">kg miel</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misSanidad.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Sanidad</p>
          </div>
        </div>

        {/* Estado actual */}
        {ultimaRevision && (
          <div className="px-5 py-3 border-b border-border bg-warning-muted">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">Última revisión — {fmt(ultimaRevision.fecha)}</p>
            <div className="flex gap-4 flex-wrap">
              {ultimaRevision.estado_reina && (
                <span className="text-xs text-foreground">Reina: <strong>{ultimaRevision.estado_reina}</strong></span>
              )}
              {ultimaRevision.cuadros_cria != null && (
                <span className="text-xs text-foreground">Cría: <strong>{ultimaRevision.cuadros_cria} cuadros</strong></span>
              )}
              {ultimaRevision.cuadros_miel != null && (
                <span className="text-xs text-foreground">Miel: <strong>{ultimaRevision.cuadros_miel} cuadros</strong></span>
              )}
              {ultimaRevision.nivel_varroa && (
                <span className={`text-xs font-medium ${ultimaRevision.nivel_varroa === "alto" ? "text-red-600" : ultimaRevision.nivel_varroa === "medio" ? "text-amber-600" : "text-success"}`}>
                  Varroa: {ultimaRevision.nivel_varroa}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Timeline */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sin eventos registrados para esta colmena.</p>
          ) : (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial ({eventos.length} eventos)
              </p>
              {eventos.map((ev, i) => (
                <div key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      ev.tipo === "revision" ? "bg-warning" :
                      ev.tipo === "cosecha" ? "bg-primary" : "bg-info"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        ev.tipo === "revision" ? "bg-warning-muted text-warning" :
                        ev.tipo === "cosecha" ? "bg-success-muted text-success" : "bg-info-muted text-info"
                      }`}>
                        {ev.tipo === "revision" ? "Revisión" : ev.tipo === "cosecha" ? "Cosecha" : ev.data.tipo}
                      </span>
                    </div>
                    {ev.tipo === "revision" ? (
                      <div className="mt-0.5 flex gap-3 flex-wrap">
                        {ev.data.estado_reina && <p className="text-xs text-foreground">Reina: {ev.data.estado_reina}</p>}
                        {ev.data.cuadros_cria != null && <p className="text-xs text-muted-foreground">{ev.data.cuadros_cria} cuadros cría</p>}
                        {ev.data.cuadros_miel != null && <p className="text-xs text-muted-foreground">{ev.data.cuadros_miel} cuadros miel</p>}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic w-full">{ev.data.observaciones}</p>}
                      </div>
                    ) : ev.tipo === "cosecha" ? (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-success">
                          {ev.data.kg_cosechados} kg
                          {ev.data.tipo_miel ? ` · ${ev.data.tipo_miel}` : ""}
                          {ev.data.destino ? ` · ${ev.data.destino}` : ""}
                        </p>
                        {ev.data.precio_kg != null && (
                          <p className="text-xs text-muted-foreground">${ev.data.precio_kg.toLocaleString("es-AR")}/kg</p>
                        )}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>}
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        {ev.data.producto && (
                          <p className="text-xs text-foreground">{ev.data.producto}{ev.data.dosis ? ` · ${ev.data.dosis}` : ""}</p>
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

        {colmena.fecha_instalacion && (
          <div className="px-5 py-3 border-t border-border bg-card">
            <p className="text-label text-muted-foreground">Instalada: {fmt(colmena.fecha_instalacion)}</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
