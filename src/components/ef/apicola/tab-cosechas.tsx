"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarCosechaApicola, eliminarCosechaApicola, editarCosechaApicola } from "@/lib/actions/apicola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ApicolaColmenaFichaSheet } from "@/components/ef/apicola/colmena-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { ApicolaCosecha, ApicolaColmena, ApicolaRevision, ApicolaSanidad } from "@/lib/queries/apicola"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const TIPO_MIEL_LABEL: Record<string, string> = {
  cruda:    "Cruda",
  filtrada: "Filtrada",
  cremada:  "Cremada",
}
const DESTINO_LABEL: Record<string, string> = {
  consumo:  "Consumo",
  venta:    "Venta",
  comedor:  "Comedor",
  donacion: "Donación",
}

function NuevaCosechaDialog({ entornoId, cicloId, colmenas }: {
  entornoId: string
  cicloId: string
  colmenas: ApicolaColmena[]
}) {
  const [result, action, pending] = useActionState(registrarCosechaApicola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cosecha registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar cosecha
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar cosecha de miel</DialogTitle>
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
              <label className="text-xs text-muted-foreground">Kg cosechados <span className="text-red-500">*</span></label>
              <input type="number" name="kg_cosechados" required step="0.01" min={0.01} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Colmena(s)</label>
              <select name="colmena_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Todo el apiario —</option>
                {colmenas.filter((c) => c.activa).map((c) => (
                  <option key={c.id} value={c.id}>{c.codigo}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo de miel</label>
              <select name="tipo_miel"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="cruda">Cruda</option>
                <option value="filtrada">Filtrada</option>
                <option value="cremada">Cremada</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destino</label>
              <select name="destino"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="consumo">Consumo</option>
                <option value="venta">Venta</option>
                <option value="comedor">Comedor</option>
                <option value="donacion">Donación</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Precio ($/kg)</label>
              <input type="number" name="precio_kg" step="0.01" min={0} placeholder="Opcional"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Ej: Miel multifloral, buena densidad"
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
  cosechas: ApicolaCosecha[]
  colmenas: ApicolaColmena[]
  revisiones: ApicolaRevision[]
  sanidad: ApicolaSanidad[]
  entornoId: string
  cicloId: string
}

function CosechaApicolaRow({ c, colmenas, entornoId, onFicha }: {
  c: ApicolaCosecha; colmenas: ApicolaColmena[]; entornoId: string; onFicha: (c: ApicolaCosecha) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarCosechaApicola, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Cosecha actualizada")

  const monto = c.precio_kg ? c.kg_cosechados * c.precio_kg : null

  function handleDelete() {
    const fd = new FormData()
    fd.set("cosecha_id", c.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarCosechaApicola(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(c.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {c.kg_cosechados.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        {c.tipo_miel ? (
          <span className="text-label px-2 py-0.5 rounded bg-warning-muted text-warning font-medium">
            {TIPO_MIEL_LABEL[c.tipo_miel] ?? c.tipo_miel}
          </span>
        ) : <span className="text-xs text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-xs hidden sm:table-cell">
        {c.colmena_codigo ? (
          <button type="button" onClick={() => onFicha(c)} className="text-primary font-medium hover:underline">
            {c.colmena_codigo}
          </button>
        ) : (
          <span className="text-muted-foreground">Todo el apiario</span>
        )}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {c.destino ? DESTINO_LABEL[c.destino] ?? c.destino : "—"}
        {c.observaciones && <p className="text-muted-foreground">{c.observaciones}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-warning hidden lg:table-cell">
        {monto != null ? ARS.format(monto) : "—"}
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
                <DialogHeader><DialogTitle className="text-foreground">Editar cosecha</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="cosecha_id" value={c.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={c.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Kg cosechados</label>
                      <input type="number" name="kg_cosechados" required step="0.01" min={0.01} defaultValue={c.kg_cosechados}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Colmena(s)</label>
                      <select name="colmena_id" defaultValue={c.colmena_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Todo el apiario —</option>
                        {colmenas.map((col) => <option key={col.id} value={col.id}>{col.codigo}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Tipo de miel</label>
                      <select name="tipo_miel" defaultValue={c.tipo_miel ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="cruda">Cruda</option>
                        <option value="filtrada">Filtrada</option>
                        <option value="cremada">Cremada</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Destino</label>
                      <select name="destino" defaultValue={c.destino ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="consumo">Consumo</option>
                        <option value="venta">Venta</option>
                        <option value="comedor">Comedor</option>
                        <option value="donacion">Donación</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Precio ($/kg)</label>
                      <input type="number" name="precio_kg" step="0.01" min={0} defaultValue={c.precio_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={c.observaciones ?? ""}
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

export function TabApicolaCosechas({ cosechas, colmenas, revisiones, sanidad, entornoId, cicloId }: Props) {
  const [fichaColmena, setFichaColmena] = useState<ApicolaColmena | null>(null)

  function handleColmenaClick(c: ApicolaCosecha) {
    if (!c.colmena_id) return
    const col = colmenas.find((col) => col.id === c.colmena_id) ?? null
    setFichaColmena(col)
  }
  const totalKg    = cosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const totalMonto = cosechas.reduce((s, c) => c.precio_kg ? s + c.kg_cosechados * c.precio_kg : s, 0)
  const kgPorColmena = colmenas.filter((c) => c.activa).length > 0
    ? totalKg / colmenas.filter((c) => c.activa).length
    : null

  return (
    <div className="space-y-6">
      {cosechas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalKg.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">kg de miel</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">{cosechas.length}</p>
            <p className="text-xs text-muted-foreground mt-1">cosechas</p>
          </div>
          {totalMonto > 0 ? (
            <div className="bg-warning-muted rounded-xl border border-warning/30 p-4 text-center">
              <p className="text-2xl font-mono font-semibold text-warning">{ARS.format(totalMonto)}</p>
              <p className="text-xs text-warning mt-1">monto total</p>
            </div>
          ) : kgPorColmena != null ? (
            <div className="bg-warning-muted rounded-xl border border-warning/30 p-4 text-center">
              <p className="text-2xl font-mono font-semibold text-warning">
                {kgPorColmena.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
              </p>
              <p className="text-xs text-warning mt-1">kg/colmena</p>
            </div>
          ) : null}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{cosechas.length} cosecha{cosechas.length !== 1 ? "s" : ""}</p>
        <NuevaCosechaDialog entornoId={entornoId} cicloId={cicloId} colmenas={colmenas} />
      </div>

      {cosechas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="text-4xl mb-3">🍯</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin cosechas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las extracciones de miel del ciclo.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Kg</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Colmena</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Monto</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cosechas.map((c) => (
                <CosechaApicolaRow key={c.id} c={c} colmenas={colmenas} entornoId={entornoId} onFicha={handleColmenaClick} />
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
