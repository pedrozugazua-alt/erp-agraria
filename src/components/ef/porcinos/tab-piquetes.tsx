"use client"

import { useActionState } from "react"
import { crearPiquete, editarPiquete, eliminarPiquete } from "@/lib/actions/porcinos"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Pencil } from "lucide-react"
import type { PorcinoPiquete, PorcinoAnimal } from "@/lib/queries/porcinos"

interface Props {
  piquetes: PorcinoPiquete[]
  animales: PorcinoAnimal[]
  entornoId: string
}

function NuevoPiqueteDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearPiquete, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo piquete
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo piquete</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required placeholder="Ej: Piquete 1 — Madres"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Capacidad (animales)</label>
            <input type="number" name="capacidad" min={0} placeholder="0"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Crear piquete"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditarPiqueteDialog({ piquete, entornoId }: { piquete: PorcinoPiquete; entornoId: string }) {
  const [result, action, pending] = useActionState(editarPiquete, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Piquete actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:bg-success-muted px-2 py-1 rounded transition-colors" title="Editar">
          <Pencil className="w-3 h-3" /><span className="text-label">Editar</span>
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar piquete</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="piquete_id" value={piquete.id} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required defaultValue={piquete.nombre}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Capacidad (animales)</label>
            <input type="number" name="capacidad" min={0} defaultValue={piquete.capacidad ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" defaultValue={piquete.descripcion ?? ""}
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

export function TabPiquetes({ piquetes, animales, entornoId }: Props) {
  const animalesPorPiquete = (piqueteId: string) =>
    animales.filter((a) => a.activo && a.piquete_id === piqueteId)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{piquetes.length} piquete{piquetes.length !== 1 ? "s" : ""}</p>
        <NuevoPiqueteDialog entornoId={entornoId} />
      </div>

      {piquetes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🏠</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin piquetes configurados</h3>
          <p className="text-xs text-muted-foreground">Creá los piquetes o corrales del entorno.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {piquetes.map((p) => {
            const enPiquete = animalesPorPiquete(p.id)
            const ocupacion = p.capacidad ? Math.round((enPiquete.length / p.capacidad) * 100) : null

            return (
              <div key={p.id} className="bg-card rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{p.nombre}</p>
                    {p.descripcion && (
                      <p className="text-xs text-muted-foreground">{p.descripcion}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-mono font-semibold text-foreground">{enPiquete.length}</p>
                    {p.capacidad && (
                      <p className="text-[10px] text-muted-foreground">/ {p.capacidad}</p>
                    )}
                  </div>
                </div>

                {ocupacion !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>Ocupación</span>
                      <span>{ocupacion}%</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${ocupacion > 90 ? "bg-red-400" : ocupacion > 70 ? "bg-amber-400" : "bg-primary"}`}
                        style={{ width: `${Math.min(ocupacion, 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {enPiquete.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {enPiquete.slice(0, 6).map((a) => (
                      <span key={a.id} className="text-[10px] font-mono bg-muted text-primary px-1.5 py-0.5 rounded">
                        {a.caravana}
                      </span>
                    ))}
                    {enPiquete.length > 6 && (
                      <span className="text-[10px] text-muted-foreground">+{enPiquete.length - 6} más</span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-1 pt-2 border-t border-border">
                  <EditarPiqueteDialog piquete={p} entornoId={entornoId} />
                  <DeleteEntityButton action={eliminarPiquete} fields={{ piquete_id: p.id, entorno_id: entornoId }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
