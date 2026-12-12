"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarLabor, eliminarLaborHuerta, editarLaborHuerta } from "@/lib/actions/huerta"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { HuertaCultivoFichaSheet } from "@/components/ef/huerta/cultivo-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { HuertaLabor, HuertaCantero, HuertaCultivo, HuertaCosecha } from "@/lib/queries/huerta"
import { fechaLocal } from "@/lib/utils"

const TIPO_STYLE: Record<string, string> = {
  preparacion_suelo:         "bg-warning-muted text-muted-foreground",
  siembra:                   "bg-success-muted text-success",
  trasplante:                "bg-success-muted text-success",
  riego:                     "bg-info-muted text-info",
  fertilizacion:             "bg-warning-muted text-warning",
  carpida:                   "bg-muted text-muted-foreground",
  poda:                      "bg-warning-muted text-muted-foreground",
  tratamiento_fitosanitario: "bg-danger-muted text-danger",
  cosecha:                   "bg-success-muted text-success",
  otro:                      "bg-muted text-muted-foreground",
}

const TIPOS_LABOR = [
  { value: "preparacion_suelo",         label: "Preparación de suelo" },
  { value: "siembra",                   label: "Siembra" },
  { value: "trasplante",                label: "Trasplante" },
  { value: "riego",                     label: "Riego" },
  { value: "fertilizacion",             label: "Fertilización" },
  { value: "carpida",                   label: "Carpida / desmalezado" },
  { value: "poda",                      label: "Poda" },
  { value: "tratamiento_fitosanitario", label: "Tratamiento fitosanitario" },
  { value: "cosecha",                   label: "Cosecha" },
  { value: "otro",                      label: "Otro" },
]

function NuevaLaborDialog({ entornoId, cicloId, canteros, cultivos }: {
  entornoId: string
  cicloId: string
  canteros: HuertaCantero[]
  cultivos: HuertaCultivo[]
}) {
  const [result, action, pending] = useActionState(registrarLabor, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Labor registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar labor
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar labor</DialogTitle>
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
                {TIPOS_LABOR.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantero</label>
              <select name="cantero_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {canteros.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cultivo</label>
              <select name="cultivo_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {cultivos.filter((c) => c.estado === "en_crecimiento" || c.estado === "en_vivero").map((c) => (
                  <option key={c.id} value={c.id}>{c.especie}{c.variedad ? ` — ${c.variedad}` : ""}{c.cantero_nombre ? ` (${c.cantero_nombre})` : ""}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción <span className="text-red-500">*</span></label>
            <input name="descripcion" required placeholder="Ej: Riego por aspersión 30 min"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Insumo utilizado</label>
              <input name="insumo" placeholder="Ej: Compost, Cal, Neem"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad</label>
              <input name="cantidad_insumo" placeholder="Ej: 5 kg, 10 L"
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
  labores: HuertaLabor[]
  canteros: HuertaCantero[]
  cultivos: HuertaCultivo[]
  cosechas: HuertaCosecha[]
  entornoId: string
  cicloId: string
}

function LaborHuertaRow({ l, canteros, cultivos, entornoId, onFicha }: {
  l: HuertaLabor; canteros: HuertaCantero[]; cultivos: HuertaCultivo[]; entornoId: string; onFicha: (cultivoId: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarLaborHuerta, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Labor actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("labor_id", l.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarLaborHuerta(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(l.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <span className={`text-label px-2 py-0.5 rounded font-medium ${TIPO_STYLE[l.tipo] ?? "bg-muted text-muted-foreground"}`}>
          {TIPOS_LABOR.find((t) => t.value === l.tipo)?.label ?? l.tipo}
        </span>
      </TableCell>
      <TableCell className="text-sm text-foreground">
        {l.descripcion}
        {l.observaciones && <p className="text-xs text-muted-foreground">{l.observaciones}</p>}
      </TableCell>
      <TableCell className="text-xs hidden sm:table-cell">
        {l.cultivo_id
          ? <button type="button" onClick={() => onFicha(l.cultivo_id!)} className="text-primary font-medium hover:underline">{l.cultivo_especie}</button>
          : l.cantero_nombre
            ? <span className="text-muted-foreground">{l.cantero_nombre}</span>
            : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {l.insumo ? `${l.insumo}${l.cantidad_insumo ? ` — ${l.cantidad_insumo}` : ""}` : "—"}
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
              <DialogContent className="sm:max-w-lg bg-card border-border">
                <DialogHeader><DialogTitle className="text-foreground">Editar labor</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="labor_id" value={l.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Tipo</label>
                      <select name="tipo" required defaultValue={l.tipo}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        {TIPOS_LABOR.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={l.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cantero</label>
                      <select name="cantero_id" defaultValue={l.cantero_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        {canteros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cultivo</label>
                      <select name="cultivo_id" defaultValue={l.cultivo_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        {cultivos.map((c) => <option key={c.id} value={c.id}>{c.especie}{c.variedad ? ` — ${c.variedad}` : ""}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Descripción</label>
                    <input name="descripcion" required defaultValue={l.descripcion}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Insumo</label>
                      <input name="insumo" defaultValue={l.insumo ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cantidad</label>
                      <input name="cantidad_insumo" defaultValue={l.cantidad_insumo ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={l.observaciones ?? ""}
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

export function TabHuertaLabores({ labores, canteros, cultivos, cosechas, entornoId, cicloId }: Props) {
  const [fichaCultivo, setFichaCultivo] = useState<HuertaCultivo | null>(null)
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{labores.length} labor{labores.length !== 1 ? "es" : ""}</p>
        <NuevaLaborDialog entornoId={entornoId} cicloId={cicloId} canteros={canteros} cultivos={cultivos} />
      </div>

      {labores.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌿</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin labores registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá riegos, fertilizaciones, carpidas y otras actividades.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Descripción</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Lugar</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Insumo</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {labores.map((l) => (
                <LaborHuertaRow key={l.id} l={l} canteros={canteros} cultivos={cultivos} entornoId={entornoId}
                  onFicha={(id) => { const cv = cultivos.find((cv) => cv.id === id) ?? null; setFichaCultivo(cv) }} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaCultivo && (
        <HuertaCultivoFichaSheet
          cultivo={fichaCultivo}
          cosechas={cosechas}
          labores={labores}
          open={fichaCultivo !== null}
          onClose={() => setFichaCultivo(null)}
        />
      )}
    </div>
  )
}
