"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { HuertaCultivo, HuertaCosecha, HuertaLabor } from "@/lib/queries/huerta"
import { fechaLocal } from "@/lib/utils"

const ESTADO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  en_vivero:      "bg-info-muted text-info",
  cosechado:      "bg-warning-muted text-muted-foreground",
  perdido:        "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  en_crecimiento: "En crecimiento",
  en_vivero:      "En vivero",
  cosechado:      "Cosechado",
  perdido:        "Perdido",
}

interface Props {
  cultivo: HuertaCultivo
  cosechas: HuertaCosecha[]
  labores: HuertaLabor[]
  open: boolean
  onClose: () => void
}

export function HuertaCultivoFichaSheet({ cultivo, cosechas, labores, open, onClose }: Props) {
  const misCosechas = cosechas.filter((c) => c.cultivo_id === cultivo.id)
  const misLabores  = labores.filter((l) => l.cultivo_id === cultivo.id)
  const totalKg     = misCosechas.reduce((s, c) => s + c.kg_cosechados, 0)

  type Event =
    | { kind: "cosecha"; fecha: string; data: HuertaCosecha }
    | { kind: "labor";   fecha: string; data: HuertaLabor }

  const timeline: Event[] = [
    ...misCosechas.map((c) => ({ kind: "cosecha" as const, fecha: c.fecha, data: c })),
    ...misLabores.map((l)  => ({ kind: "labor"   as const, fecha: l.fecha, data: l })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto bg-card border-l border-border">
        <SheetHeader className="pb-4 border-b border-border">
          <SheetTitle className="text-foreground text-base">
            {cultivo.especie}
            {cultivo.variedad && <span className="text-sm font-normal text-muted-foreground ml-2">{cultivo.variedad}</span>}
          </SheetTitle>
          <span className={`text-label px-2 py-0.5 rounded font-medium w-fit ${ESTADO_STYLE[cultivo.estado] ?? "bg-muted text-muted-foreground"}`}>
            {ESTADO_LABEL[cultivo.estado] ?? cultivo.estado}
          </span>
        </SheetHeader>

        <div className="space-y-5 pt-4">
          {/* Datos básicos */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {cultivo.cantero_nombre && (
              <>
                <span className="text-muted-foreground">Cantero</span>
                <span className="text-foreground font-medium">{cultivo.cantero_nombre}</span>
              </>
            )}
            {cultivo.cantidad_plantas != null && (
              <>
                <span className="text-muted-foreground">Plantas</span>
                <span className="text-foreground font-mono font-semibold">{cultivo.cantidad_plantas}</span>
              </>
            )}
            {cultivo.origen_semilla && (
              <>
                <span className="text-muted-foreground">Origen semilla</span>
                <span className="text-foreground capitalize">{cultivo.origen_semilla}</span>
              </>
            )}
            {cultivo.fecha_siembra && (
              <>
                <span className="text-muted-foreground">Siembra</span>
                <span className="text-foreground font-mono">{fechaLocal(cultivo.fecha_siembra).toLocaleDateString("es-AR")}</span>
              </>
            )}
            {cultivo.fecha_trasplante && (
              <>
                <span className="text-muted-foreground">Trasplante</span>
                <span className="text-foreground font-mono">{fechaLocal(cultivo.fecha_trasplante).toLocaleDateString("es-AR")}</span>
              </>
            )}
            {cultivo.fecha_cosecha_estimada && (
              <>
                <span className="text-muted-foreground">Cosecha est.</span>
                <span className="text-foreground font-mono">{fechaLocal(cultivo.fecha_cosecha_estimada).toLocaleDateString("es-AR")}</span>
              </>
            )}
          </div>

          {cultivo.observaciones && (
            <p className="text-xs text-muted-foreground bg-card border border-border rounded px-3 py-2">{cultivo.observaciones}</p>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Cosechas",  value: misCosechas.length.toString() },
              { label: "Kg totales", value: totalKg >= 1000 ? `${(totalKg / 1000).toFixed(2)} t` : `${totalKg.toLocaleString("es-AR", { maximumFractionDigits: 1 })} kg` },
              { label: "Labores",   value: misLabores.length.toString() },
            ].map(({ label, value }) => (
              <div key={label} className="bg-muted rounded-lg p-3 text-center">
                <p className="text-base font-mono font-semibold text-foreground">{value}</p>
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
                          {" — "}{ev.data.kg_cosechados} kg
                          {ev.data.calidad && <span className="text-muted-foreground"> · {ev.data.calidad}</span>}
                          {ev.data.destino && <span className="text-muted-foreground"> · {ev.data.destino}</span>}
                        </p>
                      ) : (
                        <p className="text-xs text-foreground">
                          <span className="font-semibold capitalize">{ev.data.tipo.replace(/_/g, " ")}</span>
                          {" — "}{ev.data.descripcion}
                          {ev.data.insumo && <span className="text-muted-foreground"> ({ev.data.insumo}{ev.data.cantidad_insumo ? ` ${ev.data.cantidad_insumo}` : ""})</span>}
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
