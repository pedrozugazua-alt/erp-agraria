"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { NuevaLaborLoteDialog } from "@/components/ef/agricola/nueva-labor-lote-dialog"
import { NuevaCampanaLoteDialog } from "@/components/ef/agricola/nueva-campana-lote-dialog"
import type { AgricolaLote, AgricolaCampana, AgricolaCosecha, AgricolaLabor } from "@/lib/queries/agricola"

const SUELO_LABEL: Record<string, string> = {
  arcilloso: "Arcilloso", franco: "Franco", arenoso: "Arenoso", limoso: "Limoso",
  franco_arcilloso: "Franco arcilloso", franco_arenoso: "Franco arenoso",
}

const ESTADO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  cosechado: "bg-muted text-muted-foreground",
  en_preparacion: "bg-warning-muted text-warning",
  barbecho: "bg-warning-muted text-muted-foreground",
  planificado: "bg-info-muted text-info",
}

function fmt(d: string | null) {
  if (!d) return "—"
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })
}

type Evento =
  | { tipo: "campana"; fecha: string; data: AgricolaCampana }
  | { tipo: "cosecha"; fecha: string; data: AgricolaCosecha }
  | { tipo: "labor"; fecha: string; data: AgricolaLabor }

interface Props {
  lote: AgricolaLote
  campanas: AgricolaCampana[]
  cosechas: AgricolaCosecha[]
  labores: AgricolaLabor[]
  entornoId: string
  cicloId: string | null
  open: boolean
  onClose: () => void
}

export function AgricolaLoteFichaSheet({ lote, campanas, cosechas, labores, entornoId, cicloId, open, onClose }: Props) {
  const misCampanas = campanas.filter((c) => c.lote_id === lote.id)
  const misCosechas = cosechas.filter((c) =>
    misCampanas.some((camp) => camp.id === c.campana_id)
  )
  const misLabores = labores.filter((l) =>
    l.lote_id === lote.id || misCampanas.some((camp) => camp.id === l.campana_id)
  )

  const kgTotal = misCosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const campanaActiva = misCampanas.filter((c) => c.estado === "en_crecimiento").length
  const rinde = lote.superficie_ha && kgTotal > 0 ? Math.round(kgTotal / lote.superficie_ha) : null

  const eventos: Evento[] = [
    ...misCampanas.map((c): Evento => ({
      tipo: "campana",
      fecha: c.fecha_siembra ?? c.created_at.split("T")[0],
      data: c,
    })),
    ...misCosechas.map((c): Evento => ({ tipo: "cosecha", fecha: c.fecha, data: c })),
    ...misLabores.map((l): Evento => ({ tipo: "labor", fecha: l.fecha, data: l })),
  ].filter((e) => e.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <SheetTitle className="text-lg font-semibold text-foreground">
            {lote.nombre}
          </SheetTitle>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {lote.tipo_suelo && (
              <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-medium">
                {SUELO_LABEL[lote.tipo_suelo] ?? lote.tipo_suelo}
              </span>
            )}
            {lote.superficie_ha && (
              <span className="text-xs font-mono text-muted-foreground">
                <span className="font-semibold text-foreground">{lote.superficie_ha}</span> ha
              </span>
            )}
            {lote.descripcion && (
              <span className="text-xs text-muted-foreground">{lote.descripcion}</span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {cicloId && (
              <NuevaCampanaLoteDialog loteId={lote.id} loteNombre={lote.nombre} superficieHa={lote.superficie_ha} entornoId={entornoId} cicloId={cicloId} />
            )}
            <NuevaLaborLoteDialog loteId={lote.id} loteNombre={lote.nombre} entornoId={entornoId} cicloId={cicloId} />
          </div>
        </SheetHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 divide-x divide-border border-b border-border bg-card">
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misCampanas.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Campañas</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className={`text-2xl font-mono font-bold ${campanaActiva > 0 ? "text-success" : "text-foreground"}`}>
              {campanaActiva}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">En cultivo</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misLabores.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Labores</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-xl font-mono font-bold text-foreground">
              {kgTotal > 0 ? (kgTotal >= 1000 ? `${(kgTotal / 1000).toFixed(1)}t` : `${kgTotal}kg`) : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Cosechado</p>
            {rinde != null && (
              <p className="text-[10px] text-success font-medium mt-0.5">{rinde.toLocaleString("es-AR")} kg/ha</p>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sin registros para este lote.</p>
          ) : (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial del lote ({eventos.length} registros)
              </p>
              {eventos.map((ev, i) => (
                <div key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      ev.tipo === "campana" ? "bg-primary" :
                      ev.tipo === "cosecha" ? "bg-warning" : "bg-muted-foreground"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      {ev.tipo === "campana" ? (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${ESTADO_STYLE[ev.data.estado] ?? "bg-muted text-muted-foreground"}`}>
                          Siembra
                        </span>
                      ) : ev.tipo === "cosecha" ? (
                        <span className="text-[10px] bg-warning-muted text-warning px-1.5 py-0.5 rounded font-medium">
                          Cosecha
                        </span>
                      ) : (
                        <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium capitalize">
                          {ev.data.tipo.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    {ev.tipo === "campana" ? (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-foreground">
                          {ev.data.especie}{ev.data.variedad ? ` · ${ev.data.variedad}` : ""}
                        </p>
                        {ev.data.superficie_sembrada_ha && (
                          <p className="text-xs text-muted-foreground">{ev.data.superficie_sembrada_ha} ha sembradas</p>
                        )}
                        {ev.data.fecha_cosecha_estimada && (
                          <p className="text-xs text-muted-foreground">Cosecha est.: {fmt(ev.data.fecha_cosecha_estimada)}</p>
                        )}
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
                      </div>
                    ) : ev.tipo === "cosecha" ? (
                      <div className="mt-0.5">
                        <p className="text-xs font-medium text-foreground">
                          {ev.data.especie}{ev.data.variedad ? ` · ${ev.data.variedad}` : ""}
                        </p>
                        <p className="text-xs text-success font-medium">
                          {ev.data.kg_cosechados.toLocaleString("es-AR")} kg
                          {ev.data.humedad_pct != null && ` · ${ev.data.humedad_pct}% humedad`}
                          {ev.data.destino && ` · ${ev.data.destino}`}
                        </p>
                        {ev.data.precio_ton != null && (
                          <p className="text-xs text-muted-foreground">
                            ${ev.data.precio_ton.toLocaleString("es-AR")}/t
                          </p>
                        )}
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground">{ev.data.descripcion}</p>
                        {ev.data.insumo && (
                          <p className="text-xs text-muted-foreground">
                            {ev.data.insumo}
                            {ev.data.cantidad_insumo ? ` · ${ev.data.cantidad_insumo}${ev.data.unidad_insumo ? " " + ev.data.unidad_insumo : ""}` : ""}
                          </p>
                        )}
                        {ev.data.maquinaria && (
                          <p className="text-xs text-muted-foreground">{ev.data.maquinaria}</p>
                        )}
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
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
