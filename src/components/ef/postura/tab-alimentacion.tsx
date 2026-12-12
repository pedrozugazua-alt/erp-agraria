"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarPosturaAlimentacion, eliminarPosturaAlimentacion, editarPosturaAlimentacion } from "@/lib/actions/postura"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Pencil, Trash2 } from "lucide-react"
import type { PosturaAlimentacion } from "@/lib/queries/postura"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const TIPO_LABEL: Record<string, string> = {
  postura:    "Postura",
  crecimiento: "Crecimiento",
  otro:       "Otro",
}

function NuevoRegistroDialog({ entornoId, cicloId, productos = [] }: { entornoId: string; cicloId: string; productos?: { id: string; nombre: string }[] }) {
  const [result, action, pending] = useActionState(registrarPosturaAlimentacion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Alimentación registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar alimento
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
              <label className="text-xs text-muted-foreground">Tipo de alimento</label>
              <input
                name="tipo_alimento"
                list="alim-prods-postura"
                placeholder="Ej: Balanceado postura, Maíz, X..."
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
              <datalist id="alim-prods-postura">
                {productos.map((p) => <option key={p.id} value={p.nombre} />)}
              </datalist>
              <p className="text-[10px] text-muted-foreground">Se guarda en el catálogo si es nuevo.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Kg suministrados <span className="text-red-500">*</span></label>
              <input type="number" name="kg_alimento" required step="0.1" min={0.1} placeholder="0.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Costo total ($)</label>
              <input type="number" name="costo_total" step="0.01" min={0} placeholder="0.00"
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

interface Props {
  alimentacion: PosturaAlimentacion[]
  entornoId: string
  cicloId: string
  gallinasActivas: number
  productos?: { id: string; nombre: string }[]
}

function AlimentacionPosturaRow({ a, entornoId, productos = [] }: { a: PosturaAlimentacion; entornoId: string; productos?: { id: string; nombre: string }[] }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarPosturaAlimentacion, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Alimentación actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("alimentacion_id", a.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarPosturaAlimentacion(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(a.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
        {a.tipo_alimento ? TIPO_LABEL[a.tipo_alimento] ?? a.tipo_alimento : "—"}
        {a.observaciones && <p className="text-muted-foreground">{a.observaciones}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {a.kg_alimento.toLocaleString("es-AR", { maximumFractionDigits: 1 })} kg
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success hidden md:table-cell">
        {a.costo_total != null ? ARS.format(a.costo_total) : "—"}
      </TableCell>
      <TableCell className="w-16 text-right">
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
                      <label className="text-xs text-muted-foreground">Tipo de alimento</label>
                      <input name="tipo_alimento" list="alim-prods-postura-edit" defaultValue={a.tipo_alimento ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                      <datalist id="alim-prods-postura-edit">
                        {productos.map((p) => <option key={p.id} value={p.nombre} />)}
                      </datalist>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Kg suministrados</label>
                      <input type="number" name="kg_alimento" required step="0.1" min={0.1} defaultValue={a.kg_alimento}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Costo total ($)</label>
                      <input type="number" name="costo_total" step="0.01" min={0} defaultValue={a.costo_total ?? ""}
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

export function TabPosturaAlimentacion({ alimentacion, entornoId, cicloId, gallinasActivas, productos }: Props) {
  const totalKg    = alimentacion.reduce((s, a) => s + a.kg_alimento, 0)
  const totalCosto = alimentacion.reduce((s, a) => s + (a.costo_total ?? 0), 0)
  const kgPorAve   = gallinasActivas > 0 && alimentacion.length > 0
    ? (totalKg / alimentacion.length) / gallinasActivas * 1000
    : 0

  return (
    <div className="space-y-6">
      {alimentacion.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalKg.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">kg totales</p>
          </div>
          <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-success">
              {kgPorAve > 0 ? `${kgPorAve.toFixed(0)} g` : "—"}
            </p>
            <p className="text-xs text-success mt-1">g/ave/día prom.</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            {totalCosto > 0 ? (
              <>
                <p className="text-2xl font-mono font-semibold text-success">{ARS.format(totalCosto)}</p>
                <p className="text-xs text-muted-foreground mt-1">costo total</p>
              </>
            ) : (
              <>
                <p className="text-3xl font-mono font-semibold text-foreground">{alimentacion.length}</p>
                <p className="text-xs text-muted-foreground mt-1">registros</p>
              </>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{alimentacion.length} registro{alimentacion.length !== 1 ? "s" : ""}</p>
        <NuevoRegistroDialog entornoId={entornoId} cicloId={cicloId} productos={productos} />
      </div>

      {alimentacion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros de alimentación</h3>
          <p className="text-xs text-muted-foreground">Registrá el alimento diario suministrado al plantel.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Kg</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Costo</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {alimentacion.map((a) => (
                <AlimentacionPosturaRow key={a.id} a={a} entornoId={entornoId} productos={productos} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
