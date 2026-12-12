"use client"

import { useActionState } from "react"
import { crearGalpon, editarGalpon, eliminarGalpon } from "@/lib/actions/parrillero"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Pencil } from "lucide-react"
import type { ParrilleroGalpon } from "@/lib/queries/parrillero"

const ESTADO_STYLE: Record<string, string> = {
  libre:          "bg-success-muted text-success",
  ocupado:        "bg-warning-muted text-warning",
  limpieza:       "bg-info-muted text-info",
  fuera_servicio: "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  libre:          "Libre",
  ocupado:        "Ocupado",
  limpieza:       "En limpieza",
  fuera_servicio: "Fuera de servicio",
}

function NuevoGalponDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearGalpon, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo galpón
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar galpón</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required placeholder="Ej: Galpón 1"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Capacidad (aves)</label>
              <input type="number" name="capacidad" min={1} placeholder="500"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Estado inicial</label>
            <select name="estado" defaultValue="libre"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="libre">Libre</option>
              <option value="ocupado">Ocupado</option>
              <option value="limpieza">En limpieza</option>
              <option value="fuera_servicio">Fuera de servicio</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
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

function GalponCard({ g, entornoId }: { g: ParrilleroGalpon; entornoId: string }) {
  const [editResult, editAction, editPending] = useActionState(editarGalpon, null)
  const { open, setOpen, formKey } = useFormDialog(editResult, editPending, "Galpón actualizado")

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="font-semibold text-foreground">{g.nombre}</p>
        <span className={`text-label px-2 py-0.5 rounded font-medium ${ESTADO_STYLE[g.estado] ?? "bg-muted text-muted-foreground"}`}>
          {ESTADO_LABEL[g.estado] ?? g.estado}
        </span>
      </div>
      {g.capacidad && (
        <p className="text-sm font-mono text-muted-foreground">
          Cap. <span className="text-foreground font-semibold">{g.capacidad.toLocaleString("es-AR")}</span> aves
        </p>
      )}
      {g.observaciones && (
        <p className="text-xs text-muted-foreground mt-1">{g.observaciones}</p>
      )}
      <div className="flex items-center justify-end gap-1 mt-3 pt-2 border-t border-border">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={
            <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:bg-success-muted px-2 py-1 rounded transition-colors" title="Editar">
              <Pencil className="w-3 h-3" /><span className="text-label">Editar</span>
            </button>
          } />
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader><DialogTitle className="text-foreground">Editar galpón</DialogTitle></DialogHeader>
            <form key={formKey} action={editAction} className="space-y-4 mt-2">
              <input type="hidden" name="galpon_id" value={g.id} />
              <input type="hidden" name="entorno_id" value={entornoId} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
                  <input name="nombre" required defaultValue={g.nombre}
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Capacidad (aves)</label>
                  <input type="number" name="capacidad" min={1} defaultValue={g.capacidad ?? ""}
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Estado</label>
                <select name="estado" defaultValue={g.estado}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                  <option value="libre">Libre</option>
                  <option value="ocupado">Ocupado</option>
                  <option value="limpieza">En limpieza</option>
                  <option value="fuera_servicio">Fuera de servicio</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Observaciones</label>
                <input name="observaciones" defaultValue={g.observaciones ?? ""}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              {editResult?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{editResult.error}</p>}
              <div className="flex justify-end pt-2">
                <button type="submit" disabled={editPending}
                  className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
                  {editPending ? "Guardando…" : "Guardar cambios"}
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <DeleteEntityButton action={eliminarGalpon} fields={{ galpon_id: g.id, entorno_id: entornoId }} />
      </div>
    </div>
  )
}

interface Props {
  galpones: ParrilleroGalpon[]
  entornoId: string
}

export function TabParrilleroGalpones({ galpones, entornoId }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{galpones.length} galpón{galpones.length !== 1 ? "es" : ""}</p>
        <NuevoGalponDialog entornoId={entornoId} />
      </div>

      {galpones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🏚️</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin galpones registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá los galpones disponibles para asignarlos a los lotes.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {galpones.map((g) => (
            <GalponCard key={g.id} g={g} entornoId={entornoId} />
          ))}
        </div>
      )}
    </div>
  )
}
