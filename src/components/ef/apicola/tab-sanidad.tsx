"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarSanidadApicola, eliminarSanidadApicola, editarSanidadApicola } from "@/lib/actions/apicola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ApicolaColmenaFichaSheet } from "@/components/ef/apicola/colmena-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { ApicolaSanidad, ApicolaColmena, ApicolaRevision, ApicolaCosecha } from "@/lib/queries/apicola"
import { fechaLocal } from "@/lib/utils"

const TIPO_STYLE: Record<string, string> = {
  tratamiento_varroasis:  "bg-danger-muted text-danger",
  tratamiento_nosemosis:  "bg-warning-muted text-warning",
  alimentacion_artificial: "bg-success-muted text-success",
  otro:                   "bg-muted text-muted-foreground",
}
const TIPO_LABEL: Record<string, string> = {
  tratamiento_varroasis:  "Varroasis",
  tratamiento_nosemosis:  "Nosemosis",
  alimentacion_artificial: "Alimentación art.",
  otro:                   "Otro",
}

function NuevoEventoDialog({ entornoId, cicloId, colmenas }: {
  entornoId: string
  cicloId: string
  colmenas: ApicolaColmena[]
}) {
  const [result, action, pending] = useActionState(registrarSanidadApicola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Sanidad registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo evento
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar evento sanitario</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
              <select name="tipo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                <option value="tratamiento_varroasis">Tratamiento varroasis</option>
                <option value="tratamiento_nosemosis">Tratamiento nosemosis</option>
                <option value="alimentacion_artificial">Alimentación artificial</option>
                <option value="otro">Otro</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Colmena(s)</label>
            <select name="colmena_id"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Todo el apiario —</option>
              {colmenas.filter((c) => c.activa).map((c) => (
                <option key={c.id} value={c.id}>{c.codigo}{c.ubicacion ? ` — ${c.ubicacion}` : ""}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Producto</label>
              <input name="producto" placeholder="Ej: Ácido oxálico, Jarabe 1:1"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Dosis</label>
              <input name="dosis" placeholder="Ej: 5 ml/colmena, 500 g"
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
  sanidad: ApicolaSanidad[]
  colmenas: ApicolaColmena[]
  revisiones: ApicolaRevision[]
  cosechas: ApicolaCosecha[]
  entornoId: string
  cicloId: string
}

function SanidadApicolaRow({ s, colmenas, entornoId, onFicha }: {
  s: ApicolaSanidad; colmenas: ApicolaColmena[]; entornoId: string; onFicha: (s: ApicolaSanidad) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarSanidadApicola, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Sanidad actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("sanidad_id", s.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarSanidadApicola(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(s.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <span className={`text-label px-2 py-0.5 rounded font-medium ${TIPO_STYLE[s.tipo] ?? "bg-muted text-muted-foreground"}`}>
          {TIPO_LABEL[s.tipo] ?? s.tipo}
        </span>
      </TableCell>
      <TableCell className="text-xs hidden sm:table-cell">
        {s.colmena_codigo ? (
          <button type="button" onClick={() => onFicha(s)} className="text-primary font-medium hover:underline">
            {s.colmena_codigo}
          </button>
        ) : (
          <span className="text-muted-foreground">Todo el apiario</span>
        )}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {s.producto
          ? <span>{s.producto}{s.dosis ? <span className="text-muted-foreground"> — {s.dosis}</span> : ""}</span>
          : "—"}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden lg:table-cell max-w-[200px] truncate">
        {s.observaciones ?? "—"}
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
                <DialogHeader><DialogTitle className="text-foreground">Editar evento sanitario</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="sanidad_id" value={s.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
                      <select name="tipo" required defaultValue={s.tipo}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="tratamiento_varroasis">Tratamiento varroasis</option>
                        <option value="tratamiento_nosemosis">Tratamiento nosemosis</option>
                        <option value="alimentacion_artificial">Alimentación artificial</option>
                        <option value="otro">Otro</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={s.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Colmena</label>
                    <select name="colmena_id" defaultValue={s.colmena_id ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                      <option value="">— Todo el apiario —</option>
                      {s.colmena_id && !colmenas.some((c) => c.id === s.colmena_id) && (
                        <option value={s.colmena_id}>{s.colmena_codigo ?? "(actual)"}</option>
                      )}
                      {colmenas.map((c) => <option key={c.id} value={c.id}>{c.codigo}{c.ubicacion ? ` — ${c.ubicacion}` : ""}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Producto</label>
                      <input name="producto" defaultValue={s.producto ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Dosis</label>
                      <input name="dosis" defaultValue={s.dosis ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={s.observaciones ?? ""}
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

export function TabApicolaSanidad({ sanidad, colmenas, revisiones, cosechas, entornoId, cicloId }: Props) {
  const [fichaColmena, setFichaColmena] = useState<ApicolaColmena | null>(null)

  function handleColmenaClick(s: ApicolaSanidad) {
    if (!s.colmena_id) return
    const col = colmenas.find((c) => c.id === s.colmena_id) ?? null
    setFichaColmena(col)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{sanidad.length} evento{sanidad.length !== 1 ? "s" : ""}</p>
        <NuevoEventoDialog entornoId={entornoId} cicloId={cicloId} colmenas={colmenas} />
      </div>

      {sanidad.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">💊</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin eventos sanitarios</h3>
          <p className="text-xs text-muted-foreground">Registrá tratamientos contra varroa, nosemosis y alimentación artificial.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Colmena</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Producto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Observaciones</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sanidad.map((s) => (
                <SanidadApicolaRow key={s.id} s={s} colmenas={colmenas} entornoId={entornoId} onFicha={handleColmenaClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {fichaColmena && (
        <ApicolaColmenaFichaSheet
          colmena={fichaColmena}
          revisiones={revisiones}
          cosechas={cosechas}
          sanidad={sanidad}
          open={fichaColmena !== null}
          onClose={() => setFichaColmena(null)}
        />
      )}
    </div>
  )
}
