"use client"

import { useState, useActionState } from "react"
import { crearLoteAgricola, editarLoteAgricola, eliminarLoteAgricola } from "@/lib/actions/agricola"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { AgricolaLoteFichaSheet } from "@/components/ef/agricola/lote-ficha-sheet"
import { DibujarParcelaDialog } from "@/components/ef/agricola/dibujar-parcela-dialog"
import { LoteThumbnail } from "@/components/ef/agricola/lote-thumbnail"
import { Pencil } from "lucide-react"
import type { AgricolaLote, AgricolaCampana, AgricolaCosecha, AgricolaLabor } from "@/lib/queries/agricola"
import type { EscuelaCentro } from "@/lib/queries/escuela"

const SUELO_LABEL: Record<string, string> = {
  arcilloso:       "Arcilloso",
  franco:          "Franco",
  arenoso:         "Arenoso",
  limoso:          "Limoso",
  franco_arcilloso: "Franco arcilloso",
  franco_arenoso:  "Franco arenoso",
}

function NuevoLoteDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearLoteAgricola, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo lote
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar lote</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required placeholder="Ej: Lote 1, La Cañada"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie (ha)</label>
              <input type="number" name="superficie_ha" step="0.01" min={0.01} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tipo de suelo</label>
            <select name="tipo_suelo"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Sin especificar —</option>
              <option value="franco">Franco</option>
              <option value="franco_arcilloso">Franco arcilloso</option>
              <option value="franco_arenoso">Franco arenoso</option>
              <option value="arcilloso">Arcilloso</option>
              <option value="arenoso">Arenoso</option>
              <option value="limoso">Limoso</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" placeholder="Ej: Zona baja, tendencia a anegamiento"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditarLoteDialog({ lote, entornoId }: { lote: AgricolaLote; entornoId: string }) {
  const [result, action, pending] = useActionState(editarLoteAgricola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Lote actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:bg-success-muted px-2 py-1 rounded transition-colors" title="Editar">
          <Pencil className="w-3 h-3" /><span className="text-label">Editar</span>
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar lote</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="lote_id" value={lote.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required defaultValue={lote.nombre}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie (ha)</label>
              <input type="number" name="superficie_ha" step="0.01" min={0.01} defaultValue={lote.superficie_ha ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tipo de suelo</label>
            <select name="tipo_suelo" defaultValue={lote.tipo_suelo ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Sin especificar —</option>
              <option value="franco">Franco</option>
              <option value="franco_arcilloso">Franco arcilloso</option>
              <option value="franco_arenoso">Franco arenoso</option>
              <option value="arcilloso">Arcilloso</option>
              <option value="arenoso">Arenoso</option>
              <option value="limoso">Limoso</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" defaultValue={lote.descripcion ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  lotes: AgricolaLote[]
  campanas: AgricolaCampana[]
  cosechas: AgricolaCosecha[]
  labores: AgricolaLabor[]
  entornoId: string
  cicloId: string | null
  escuelaCentro: EscuelaCentro | null
}

export function TabAgricolaLotes({ lotes, campanas, cosechas, labores, entornoId, cicloId, escuelaCentro }: Props) {
  const [fichaLote, setFichaLote] = useState<AgricolaLote | null>(null)
  const totalHa = lotes.reduce((s, l) => s + (l.superficie_ha ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {lotes.length} lote{lotes.length !== 1 ? "s" : ""}
          {totalHa > 0 && (
            <span className="ml-2 font-mono text-foreground">
              {totalHa.toLocaleString("es-AR", { maximumFractionDigits: 2 })} ha totales
            </span>
          )}
        </p>
        <NuevoLoteDialog entornoId={entornoId} />
      </div>

      {lotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🗺️</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin lotes registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá los lotes o potreros del entorno agrícola.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {lotes.map((l) => {
            const campanasLote = campanas.filter((c) => c.lote_id === l.id)
            const nCampanas = campanasLote.length
            const activa = campanasLote.find((c) => c.estado === "en_crecimiento")
            const cultivo = activa ? activa.especie : null
            const campanaChip = nCampanas > 0 ? `${nCampanas} camp.` : null
            return (
              <div
                key={l.id}
                className="bg-card rounded-xl border border-border overflow-hidden text-left hover:border-primary hover:shadow-sm transition-all flex flex-col"
              >
                {/* Miniatura satelital → abre el modal del mapa */}
                <DibujarParcelaDialog
                  lote={l}
                  entornoId={entornoId}
                  escuelaCentro={escuelaCentro}
                  otrosLotes={lotes}
                  trigger={
                    <button type="button" className="block w-full cursor-pointer" title="Ver / dibujar contorno">
                      <LoteThumbnail geojson={l.geojson} ha={l.superficie_ha} cultivo={cultivo} campana={campanaChip} />
                    </button>
                  }
                />

                {/* Cuerpo → abre la ficha del lote */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFichaLote(l)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setFichaLote(l) }}
                  className="p-4 cursor-pointer flex-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-foreground">{l.nombre}</p>
                    {l.tipo_suelo && (
                      <span className="text-label px-2 py-0.5 rounded bg-muted text-muted-foreground font-medium shrink-0">
                        {SUELO_LABEL[l.tipo_suelo] ?? l.tipo_suelo}
                      </span>
                    )}
                  </div>
                  {l.descripcion && (
                    <p className="text-xs text-muted-foreground mt-1">{l.descripcion}</p>
                  )}
                  {activa && (
                    <p className="text-label text-success font-medium mt-1">{activa.especie} en cultivo</p>
                  )}
                </div>

                {/* Acciones */}
                <div className="px-4 py-2 border-t border-border grid grid-cols-3 divide-x divide-border">
                  <div className="flex justify-center"><DibujarParcelaDialog lote={l} entornoId={entornoId} escuelaCentro={escuelaCentro} otrosLotes={lotes} /></div>
                  <div className="flex justify-center"><EditarLoteDialog lote={l} entornoId={entornoId} /></div>
                  <div className="flex justify-center"><DeleteEntityButton action={eliminarLoteAgricola} fields={{ lote_id: l.id, entorno_id: entornoId }} /></div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {fichaLote && (
        <AgricolaLoteFichaSheet
          lote={fichaLote}
          campanas={campanas}
          cosechas={cosechas}
          labores={labores}
          entornoId={entornoId}
          cicloId={cicloId}
          open={fichaLote !== null}
          onClose={() => setFichaLote(null)}
        />
      )}
    </div>
  )
}
