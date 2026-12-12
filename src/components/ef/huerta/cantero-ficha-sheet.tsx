"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { HuertaCantero, HuertaCultivo, HuertaCosecha, HuertaLabor } from "@/lib/queries/huerta"

const ESTADO_CULTIVO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  en_vivero:      "bg-info-muted text-info",
  cosechado:      "bg-muted text-muted-foreground",
  perdido:        "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  en_crecimiento: "En crecimiento", en_vivero: "En vivero",
  cosechado: "Cosechado", perdido: "Perdido",
}
const TIPO_LABEL: Record<string, string> = {
  exterior: "Exterior", invernadero: "Invernadero", bajo_tunel: "Bajo túnel", macetero: "Macetero",
}

function fmt(d: string | null) {
  if (!d) return "—"
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })
}

type Evento =
  | { tipo: "cultivo"; fecha: string; data: HuertaCultivo }
  | { tipo: "cosecha"; fecha: string; data: HuertaCosecha }
  | { tipo: "labor"; fecha: string; data: HuertaLabor }

interface Props {
  cantero: HuertaCantero
  cultivos: HuertaCultivo[]
  cosechas: HuertaCosecha[]
  labores: HuertaLabor[]
  open: boolean
  onClose: () => void
}

export function HuertaCanterFichaSheet({ cantero, cultivos, cosechas, labores, open, onClose }: Props) {
  const misCultivos = cultivos.filter((c) => c.cantero_id === cantero.id)
  const misLabores = labores.filter((l) => l.cantero_id === cantero.id)
  const misCosechas = cosechas.filter((c) =>
    misCultivos.some((cult) => cult.id === c.cultivo_id)
  )

  const kgTotal = misCosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const activos = misCultivos.filter((c) => c.estado === "en_crecimiento" || c.estado === "en_vivero").length

  const eventos: Evento[] = [
    ...misCultivos.map((c): Evento => ({
      tipo: "cultivo",
      fecha: c.fecha_siembra ?? c.fecha_trasplante ?? "",
      data: c,
    })),
    ...misCosechas.map((c): Evento => ({ tipo: "cosecha", fecha: c.fecha, data: c })),
    ...misLabores.map((l): Evento => ({ tipo: "labor", fecha: l.fecha, data: l })),
  ].filter((e) => e.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <SheetTitle className="text-lg font-semibold text-foreground">{cantero.nombre}</SheetTitle>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-medium">
              {TIPO_LABEL[cantero.tipo] ?? cantero.tipo}
            </span>
            {cantero.superficie_m2 && (
              <span className="text-xs font-mono text-muted-foreground">
                <span className="font-semibold text-foreground">{cantero.superficie_m2}</span> m²
              </span>
            )}
            {cantero.descripcion && <span className="text-xs text-muted-foreground">{cantero.descripcion}</span>}
          </div>
        </SheetHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 divide-x divide-border border-b border-border bg-card">
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misCultivos.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Cultivos</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className={`text-2xl font-mono font-bold ${activos > 0 ? "text-success" : "text-foreground"}`}>{activos}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Activos</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misLabores.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Labores</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-xl font-mono font-bold text-foreground">
              {kgTotal > 0 ? `${kgTotal.toFixed(1)}` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">kg cosech.</p>
          </div>
        </div>

        {/* Timeline */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sin registros para este cantero.</p>
          ) : (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial del cantero ({eventos.length} registros)
              </p>
              {eventos.map((ev, i) => (
                <div key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      ev.tipo === "cultivo" ? "bg-primary" :
                      ev.tipo === "cosecha" ? "bg-warning" : "bg-muted-foreground"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      {ev.tipo === "cultivo" ? (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${ESTADO_CULTIVO_STYLE[ev.data.estado] ?? "bg-muted text-muted-foreground"}`}>
                          {ESTADO_LABEL[ev.data.estado] ?? ev.data.estado}
                        </span>
                      ) : ev.tipo === "cosecha" ? (
                        <span className="text-[10px] bg-warning-muted text-warning px-1.5 py-0.5 rounded font-medium">Cosecha</span>
                      ) : (
                        <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium capitalize">
                          {ev.data.tipo.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    {ev.tipo === "cultivo" ? (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-foreground">
                          {ev.data.especie}{ev.data.variedad ? ` · ${ev.data.variedad}` : ""}
                        </p>
                        {ev.data.cantidad_plantas != null && (
                          <p className="text-xs text-muted-foreground">{ev.data.cantidad_plantas} plantas</p>
                        )}
                        {ev.data.fecha_cosecha_estimada && (
                          <p className="text-xs text-muted-foreground">Cosecha est.: {fmt(ev.data.fecha_cosecha_estimada)}</p>
                        )}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>}
                      </div>
                    ) : ev.tipo === "cosecha" ? (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-foreground">
                          {ev.data.especie}{ev.data.variedad ? ` · ${ev.data.variedad}` : ""}
                        </p>
                        <p className="text-xs text-success font-medium">
                          {ev.data.kg_cosechados} kg
                          {ev.data.calidad ? ` · calidad ${ev.data.calidad}` : ""}
                          {ev.data.destino ? ` · ${ev.data.destino}` : ""}
                        </p>
                        {ev.data.precio_kg != null && (
                          <p className="text-xs text-muted-foreground">${ev.data.precio_kg.toLocaleString("es-AR")}/kg</p>
                        )}
                        {ev.data.observaciones && <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>}
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground">{ev.data.descripcion}</p>
                        {ev.data.cultivo_especie && (
                          <p className="text-xs text-muted-foreground">Cultivo: {ev.data.cultivo_especie}</p>
                        )}
                        {ev.data.insumo && (
                          <p className="text-xs text-muted-foreground">
                            {ev.data.insumo}{ev.data.cantidad_insumo ? ` · ${ev.data.cantidad_insumo}` : ""}
                          </p>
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
      </SheetContent>
    </Sheet>
  )
}
