"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { AgricolaCampana, AgricolaCosecha, AgricolaLabor } from "@/lib/queries/agricola"
import { fechaLocal } from "@/lib/utils"

const ESTADO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  cosechado:      "bg-info-muted text-info",
  perdido:        "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  en_crecimiento: "En crecimiento",
  cosechado:      "Cosechado",
  perdido:        "Perdido",
}

interface Props {
  campana: AgricolaCampana
  cosechas: AgricolaCosecha[]
  labores: AgricolaLabor[]
  open: boolean
  onClose: () => void
}

export function AgricolaCampanaFichaSheet({ campana, cosechas, labores, open, onClose }: Props) {
  const misCosechas = cosechas.filter((c) => c.campana_id === campana.id)
  const misLabores  = labores.filter((l) => l.campana_id === campana.id)
  const totalKg     = misCosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const rendQqHa    = campana.superficie_sembrada_ha && totalKg > 0
    ? (totalKg / campana.superficie_sembrada_ha / 100).toFixed(1)
    : null

  type Event =
    | { kind: "cosecha"; fecha: string; data: AgricolaCosecha }
    | { kind: "labor";   fecha: string; data: AgricolaLabor }

  const timeline: Event[] = [
    ...misCosechas.map((c) => ({ kind: "cosecha" as const, fecha: c.fecha, data: c })),
    ...misLabores.map((l)  => ({ kind: "labor"   as const, fecha: l.fecha, data: l })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto bg-card border-l border-border">
        <SheetHeader className="pb-4 border-b border-border">
          <SheetTitle className="text-foreground text-base">
            {campana.especie}
            {campana.variedad && <span className="text-sm font-normal text-muted-foreground ml-2">{campana.variedad}</span>}
          </SheetTitle>
          <span className={`text-label px-2 py-0.5 rounded font-medium w-fit ${ESTADO_STYLE[campana.estado] ?? "bg-muted text-muted-foreground"}`}>
            {ESTADO_LABEL[campana.estado] ?? campana.estado}
          </span>
        </SheetHeader>

        <div className="space-y-5 pt-4">
          {/* Datos básicos */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {campana.lote_nombre && (
              <>
                <span className="text-muted-foreground">Lote</span>
                <span className="text-foreground font-medium">{campana.lote_nombre}</span>
              </>
            )}
            {campana.superficie_sembrada_ha != null && (
              <>
                <span className="text-muted-foreground">Superficie</span>
                <span className="text-foreground font-mono font-semibold">{campana.superficie_sembrada_ha} ha</span>
              </>
            )}
            {campana.densidad_siembra && (
              <>
                <span className="text-muted-foreground">Densidad</span>
                <span className="text-foreground">{campana.densidad_siembra}</span>
              </>
            )}
            {campana.fecha_siembra && (
              <>
                <span className="text-muted-foreground">Siembra</span>
                <span className="text-foreground font-mono">{fechaLocal(campana.fecha_siembra).toLocaleDateString("es-AR")}</span>
              </>
            )}
            {campana.fecha_cosecha_estimada && (
              <>
                <span className="text-muted-foreground">Cosecha est.</span>
                <span className="text-foreground font-mono">{fechaLocal(campana.fecha_cosecha_estimada).toLocaleDateString("es-AR")}</span>
              </>
            )}
          </div>

          {campana.observaciones && (
            <p className="text-xs text-muted-foreground bg-card border border-border rounded px-3 py-2">{campana.observaciones}</p>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Cosechas",  value: misCosechas.length.toString() },
              { label: "Kg total",  value: totalKg >= 1000 ? `${(totalKg / 1000).toFixed(1)} t` : `${totalKg.toLocaleString("es-AR", { maximumFractionDigits: 0 })} kg` },
              { label: "qq/ha",     value: rendQqHa ?? "—" },
              { label: "Labores",   value: misLabores.length.toString() },
            ].map(({ label, value }) => (
              <div key={label} className="bg-muted rounded-lg p-2.5 text-center">
                <p className="text-sm font-mono font-semibold text-foreground">{value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {/* Timeline */}
          {timeline.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">Sin eventos registrados aún.</p>
          ) : (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Historial</p>
              <div className="space-y-2 pt-1">
                {timeline.map((ev, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="flex flex-col items-center shrink-0">
                      <div className={`w-2.5 h-2.5 rounded-full mt-0.5 ${ev.kind === "cosecha" ? "bg-primary" : "bg-muted-foreground"}`} />
                      {i < timeline.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                    </div>
                    <div className="pb-3 min-w-0">
                      <p className="text-[10px] text-muted-foreground font-mono">
                        {fechaLocal(ev.fecha).toLocaleDateString("es-AR")}
                      </p>
                      {ev.kind === "cosecha" ? (
                        <p className="text-xs text-foreground">
                          <span className="font-semibold text-success">Cosecha</span>
                          {" — "}{(ev.data.kg_cosechados / 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })} qq
                          {ev.data.humedad_pct != null && <span className="text-muted-foreground"> · H: {ev.data.humedad_pct}%</span>}
                          {ev.data.destino && <span className="text-muted-foreground"> · {ev.data.destino}</span>}
                        </p>
                      ) : (
                        <p className="text-xs text-foreground">
                          <span className="font-semibold capitalize">{ev.data.tipo.replace(/_/g, " ")}</span>
                          {" — "}{ev.data.descripcion}
                          {ev.data.insumo && <span className="text-muted-foreground"> ({ev.data.insumo}{ev.data.cantidad_insumo ? ` ${ev.data.cantidad_insumo}${ev.data.unidad_insumo ? ev.data.unidad_insumo : ""}` : ""})</span>}
                          {ev.data.maquinaria && <span className="text-muted-foreground"> · {ev.data.maquinaria}</span>}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
