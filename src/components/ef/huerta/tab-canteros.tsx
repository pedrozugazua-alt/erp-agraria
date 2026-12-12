"use client"

import { useState, useActionState } from "react"
import { crearCantero, editarCantero, eliminarCantero } from "@/lib/actions/huerta"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { HuertaCanterFichaSheet } from "@/components/ef/huerta/cantero-ficha-sheet"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Pencil } from "lucide-react"
import type { HuertaCantero, HuertaCultivo, HuertaCosecha, HuertaLabor } from "@/lib/queries/huerta"

const ESTADO_STYLE: Record<string, string> = {
  libre:          "bg-success-muted text-success",
  sembrado:       "bg-warning-muted text-warning",
  en_preparacion: "bg-info-muted text-info",
  en_descanso:    "bg-muted text-muted-foreground",
}
const ESTADO_LABEL: Record<string, string> = {
  libre:          "Libre",
  sembrado:       "Sembrado",
  en_preparacion: "En preparación",
  en_descanso:    "En descanso",
}
const TIPO_LABEL: Record<string, string> = {
  exterior:    "Exterior",
  invernadero: "Invernadero",
  bajo_tunel:  "Bajo túnel",
  macetero:    "Macetero",
}

function NuevoCanterooDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearCantero, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo cantero
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar cantero</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required placeholder="Ej: Cantero A, Parcela 1"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie (m²)</label>
              <input type="number" name="superficie_m2" step="0.01" min={0.01} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <select name="tipo" defaultValue="exterior"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="exterior">Exterior</option>
                <option value="invernadero">Invernadero</option>
                <option value="bajo_tunel">Bajo túnel</option>
                <option value="macetero">Macetero / contenedor</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado inicial</label>
              <select name="estado" defaultValue="libre"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="libre">Libre</option>
                <option value="sembrado">Sembrado</option>
                <option value="en_preparacion">En preparación</option>
                <option value="en_descanso">En descanso</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" placeholder="Ej: Orientación norte, suelo franco"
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

function EditarCanteroDialog({ cantero, entornoId }: { cantero: HuertaCantero; entornoId: string }) {
  const [result, action, pending] = useActionState(editarCantero, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cantero actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:bg-success-muted px-2 py-1 rounded transition-colors" title="Editar">
          <Pencil className="w-3 h-3" /><span className="text-label">Editar</span>
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar cantero</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="cantero_id" value={cantero.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required defaultValue={cantero.nombre}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie (m²)</label>
              <input type="number" name="superficie_m2" step="0.01" min={0.01} defaultValue={cantero.superficie_m2 ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <select name="tipo" defaultValue={cantero.tipo}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="exterior">Exterior</option>
                <option value="invernadero">Invernadero</option>
                <option value="bajo_tunel">Bajo túnel</option>
                <option value="macetero">Macetero / contenedor</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado</label>
              <select name="estado" defaultValue={cantero.estado}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="libre">Libre</option>
                <option value="sembrado">Sembrado</option>
                <option value="en_preparacion">En preparación</option>
                <option value="en_descanso">En descanso</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" defaultValue={cantero.descripcion ?? ""}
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
  canteros: HuertaCantero[]
  cultivos: HuertaCultivo[]
  cosechas: HuertaCosecha[]
  labores: HuertaLabor[]
  entornoId: string
}

export function TabHuertaCanteros({ canteros, cultivos, cosechas, labores, entornoId }: Props) {
  const [fichaCantero, setFichaCantero] = useState<HuertaCantero | null>(null)
  const totalM2 = canteros.reduce((s, c) => s + (c.superficie_m2 ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {canteros.length} cantero{canteros.length !== 1 ? "s" : ""}
          {totalM2 > 0 && <span className="ml-2 font-mono text-foreground">{totalM2.toLocaleString("es-AR", { maximumFractionDigits: 1 })} m² totales</span>}
        </p>
        <NuevoCanterooDialog entornoId={entornoId} />
      </div>

      {canteros.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🪴</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin canteros registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá los canteros, parcelas o espacios productivos de la huerta.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {canteros.map((c) => {
            const nCultivos = cultivos.filter((cult) => cult.cantero_id === c.id).length
            const activos = cultivos.filter((cult) => cult.cantero_id === c.id && (cult.estado === "en_crecimiento" || cult.estado === "en_vivero")).length
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => setFichaCantero(c)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setFichaCantero(c) }}
                className="bg-card rounded-xl border border-border p-4 text-left hover:border-primary hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="font-semibold text-foreground">{c.nombre}</p>
                    <p className="text-xs text-muted-foreground">{TIPO_LABEL[c.tipo] ?? c.tipo}</p>
                  </div>
                  <span className={`text-label px-2 py-0.5 rounded font-medium shrink-0 ${ESTADO_STYLE[c.estado] ?? "bg-muted text-muted-foreground"}`}>
                    {ESTADO_LABEL[c.estado] ?? c.estado}
                  </span>
                </div>
                {c.superficie_m2 && (
                  <p className="text-sm font-mono text-muted-foreground">
                    <span className="text-foreground font-semibold">{c.superficie_m2}</span> m²
                  </p>
                )}
                {c.descripcion && <p className="text-xs text-muted-foreground mt-1">{c.descripcion}</p>}
                {nCultivos > 0 && (
                  <div className="flex gap-2 mt-1.5">
                    <span className="text-label text-muted-foreground">{nCultivos} cultivo{nCultivos !== 1 ? "s" : ""}</span>
                    {activos > 0 && <span className="text-label text-success font-medium">{activos} activo{activos !== 1 ? "s" : ""}</span>}
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-border flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} role="presentation">
                  <EditarCanteroDialog cantero={c} entornoId={entornoId} />
                  <DeleteEntityButton action={eliminarCantero} fields={{ cantero_id: c.id, entorno_id: entornoId }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {fichaCantero && (
        <HuertaCanterFichaSheet
          cantero={fichaCantero}
          cultivos={cultivos}
          cosechas={cosechas}
          labores={labores}
          open={fichaCantero !== null}
          onClose={() => setFichaCantero(null)}
        />
      )}
    </div>
  )
}
