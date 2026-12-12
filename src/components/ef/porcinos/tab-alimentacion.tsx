"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarAlimentacion, eliminarAlimentacionPorcino, editarAlimentacionPorcino } from "@/lib/actions/porcinos"
import { Pencil, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { PorcinoAlimentacion, PorcinoPiquete } from "@/lib/queries/porcinos"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

interface Props {
  alimentacion: PorcinoAlimentacion[]
  piquetes: PorcinoPiquete[]
  entornoId: string
  cicloId: string
  productos?: { id: string; nombre: string }[]
}

function NuevoRegistroDialog({ entornoId, cicloId, piquetes, productos = [] }: { entornoId: string; cicloId: string; piquetes: PorcinoPiquete[]; productos?: { id: string; nombre: string }[] }) {
  const [result, action, pending] = useActionState(registrarAlimentacion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Alimentación registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar alimentación
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro de alimentación</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Piquete</label>
              <select name="piquete_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Todos —</option>
                {piquetes.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tipo de alimento <span className="text-red-500">*</span></label>
            <input
              name="tipo_alimento" required list="alim-prods-porcinos"
              placeholder="Ej: Balanceado iniciador, Maíz, Suero..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            <datalist id="alim-prods-porcinos">
              {productos.map((p) => <option key={p.id} value={p.nombre} />)}
            </datalist>
            <p className="text-[10px] text-muted-foreground">Se guarda en el catálogo si es nuevo.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad (kg) <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad_kg" step="0.1" min={0} required placeholder="0.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Costo unitario ($/kg)</label>
              <input type="number" name="costo_unitario" step="0.01" min={0} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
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

function AlimentacionRow({ a, piquetes, entornoId }: { a: PorcinoAlimentacion; piquetes: PorcinoPiquete[]; entornoId: string }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarAlimentacionPorcino, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Alimentación actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("alimentacion_id", a.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarAlimentacionPorcino(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {new Date(a.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
        {a.piquete_nombre ?? <span className="text-muted-foreground">Todos</span>}
      </TableCell>
      <TableCell className="text-sm text-foreground">
        {a.tipo_alimento}
        {a.observaciones && <p className="text-xs text-muted-foreground">{a.observaciones}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-foreground">{a.cantidad_kg.toLocaleString("es-AR")} kg</TableCell>
      <TableCell className="text-sm font-mono text-right text-muted-foreground hidden md:table-cell">
        {a.costo_unitario != null ? ARS.format(a.costo_unitario * a.cantidad_kg) : "—"}
      </TableCell>
      <TableCell className="w-20 text-right">
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
            <span className="text-label text-red-700">¿Eliminar?</span>
            <button onClick={handleDelete} disabled={delPending}
              className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
              {delPending ? "…" : "Sí"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-label text-muted-foreground hover:text-foreground ml-0.5">No</button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-0.5">
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger render={
                <button type="button" className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-success-muted transition-colors" title="Editar">
                  <Pencil className="w-3 h-3" />
                </button>
              } />
              <DialogContent className="sm:max-w-md bg-card border-border">
                <DialogHeader><DialogTitle className="text-foreground">Editar alimentación</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="alimentacion_id" value={a.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={a.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Piquete</label>
                      <select name="piquete_id" defaultValue={a.piquete_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Todos —</option>
                        {piquetes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Tipo de alimento</label>
                    <input name="tipo_alimento" required defaultValue={a.tipo_alimento}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cantidad (kg)</label>
                      <input type="number" name="cantidad_kg" step="0.1" min={0} required defaultValue={a.cantidad_kg}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Costo unitario ($/kg)</label>
                      <input type="number" name="costo_unitario" step="0.01" min={0} defaultValue={a.costo_unitario ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={a.observaciones ?? ""}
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
            <button type="button" onClick={() => setConfirmDelete(true)}
              className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}

export function TabAlimentacion({ alimentacion, piquetes, entornoId, cicloId, productos }: Props) {
  const totalKg = alimentacion.reduce((s, a) => s + a.cantidad_kg, 0)
  const totalCosto = alimentacion.reduce((s, a) => s + (a.costo_unitario ?? 0) * a.cantidad_kg, 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>Total: <span className="font-semibold text-foreground">{totalKg.toLocaleString("es-AR")} kg</span></span>
          {totalCosto > 0 && (
            <span>Costo: <span className="font-semibold text-foreground">{ARS.format(totalCosto)}</span></span>
          )}
        </div>
        <NuevoRegistroDialog entornoId={entornoId} cicloId={cicloId} piquetes={piquetes} productos={productos} />
      </div>

      {alimentacion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros de alimentación</h3>
          <p className="text-xs text-muted-foreground">Registrá el consumo de alimentos por piquete y por día.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Piquete</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Alimento</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Costo total</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {alimentacion.map((a) => (
                <AlimentacionRow key={a.id} a={a} piquetes={piquetes} entornoId={entornoId} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
