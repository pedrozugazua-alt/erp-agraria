"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarAlimentacionParrillero, eliminarAlimentacionParrillero, editarAlimentacionParrillero } from "@/lib/actions/parrillero"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, X, Pencil, Trash2 } from "lucide-react"
import type { ParrilleroAlimentacion, ParrilleroLote } from "@/lib/queries/parrillero"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

// Tipos sugeridos típicos de un balanceado de pollos
const SUGERENCIAS = ["Pre-iniciador", "Iniciador", "Terminador", "Crecimiento", "Ponedoras"]

interface Props {
  alimentacion: ParrilleroAlimentacion[]
  lotes: ParrilleroLote[]
  entornoId: string
  cicloId: string
  productos?: { id: string; nombre: string }[]
}

interface Linea {
  id: number
  tipo_alimento: string
  kg_alimento: string
  costo_total: string
}

function NuevoIngresoDialog({ entornoId, cicloId, lotes, productos = [] }: {
  entornoId: string; cicloId: string; lotes: ParrilleroLote[]; productos?: { id: string; nombre: string }[]
}) {
  const [result, action, pending] = useActionState(registrarAlimentacionParrillero, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Alimento registrado")
  const [lineas, setLineas] = useState<Linea[]>([
    { id: 1, tipo_alimento: "Iniciador", kg_alimento: "", costo_total: "" },
    { id: 2, tipo_alimento: "Terminador", kg_alimento: "", costo_total: "" },
  ])

  function add() {
    setLineas((prev) => [...prev, { id: Date.now(), tipo_alimento: "", kg_alimento: "", costo_total: "" }])
  }
  function remove(id: number) {
    setLineas((prev) => prev.filter((l) => l.id !== id))
  }
  function update(id: number, field: keyof Omit<Linea, "id">, value: string) {
    setLineas((prev) => prev.map((l) => l.id === id ? { ...l, [field]: value } : l))
  }

  const lineasJson = JSON.stringify(
    lineas
      .filter((l) => l.tipo_alimento.trim() && Number(l.kg_alimento) > 0)
      .map((l) => ({
        tipo_alimento: l.tipo_alimento.trim(),
        kg_alimento: Number(l.kg_alimento),
        costo_total: l.costo_total ? Number(l.costo_total) : null,
      }))
  )

  const totalKg = lineas.reduce((s, l) => s + (Number(l.kg_alimento) || 0), 0)
  const totalCosto = lineas.reduce((s, l) => s + (Number(l.costo_total) || 0), 0)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar compra
        </button>
      } />
      <DialogContent className="sm:max-w-2xl bg-card border-border max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">Ingreso de alimento balanceado</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">Cargá una compra: una fecha, varios tipos de alimento con sus kg.</p>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="lineas" value={lineasJson} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha <span className="text-red-500">*</span></label>
              <input type="date" name="fecha" required defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Lote (opcional)</label>
              <select name="lote_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— General (sin asignar a lote) —</option>
                {lotes.filter((l) => l.estado === "activo").map((l) => (
                  <option key={l.id} value={l.id}>{l.nombre}</option>
                ))}
              </select>
              <p className="text-[10px] text-muted-foreground">Si no asignás, queda en el inventario general del entorno.</p>
            </div>
          </div>

          <div className="border border-border rounded-lg p-3 space-y-2 bg-card">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground uppercase tracking-wide">Alimentos en la compra</p>
              <span className="text-[10px] text-muted-foreground">{lineas.filter((l) => Number(l.kg_alimento) > 0).length} con kg</span>
            </div>

            {lineas.map((l) => (
              <div key={l.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-5 space-y-1">
                  <label className="text-[10px] text-muted-foreground">Tipo</label>
                  <input
                    list="alim-prods-parrillero"
                    value={l.tipo_alimento}
                    onChange={(e) => update(l.id, "tipo_alimento", e.target.value)}
                    placeholder="Ej: Iniciador, Terminador, Pre-iniciador..."
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3 space-y-1">
                  <label className="text-[10px] text-muted-foreground">kg</label>
                  <input
                    type="number" min={0} step="0.1"
                    value={l.kg_alimento}
                    onChange={(e) => update(l.id, "kg_alimento", e.target.value)}
                    placeholder="0"
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3 space-y-1">
                  <label className="text-[10px] text-muted-foreground">Costo $ (opcional)</label>
                  <input
                    type="number" min={0} step="0.01"
                    value={l.costo_total}
                    onChange={(e) => update(l.id, "costo_total", e.target.value)}
                    placeholder="0"
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end pb-1">
                  <button type="button" onClick={() => remove(l.id)}
                    className="p-1 text-muted-foreground hover:text-red-500 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            <datalist id="alim-prods-parrillero">
              {[...SUGERENCIAS, ...productos.map((p) => p.nombre)].map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>

            <button type="button" onClick={add}
              className="text-xs text-primary hover:text-success font-medium flex items-center gap-1">
              <Plus className="w-3 h-3" /> Agregar otro alimento
            </button>

            <div className="border-t border-border pt-2 flex justify-between text-xs">
              <span className="text-muted-foreground">Total: <span className="font-semibold text-foreground font-mono">{totalKg.toLocaleString("es-AR")} kg</span></span>
              {totalCosto > 0 && (
                <span className="text-muted-foreground">{ARS.format(totalCosto)}</span>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Ej: Compra mensual, Proveedor X"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending || !lineasJson || lineasJson === "[]"}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar compra"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AlimentoRow({ a, entornoId, lotes, productos = [] }: {
  a: ParrilleroAlimentacion; entornoId: string; lotes: ParrilleroLote[]; productos?: { id: string; nombre: string }[]
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarAlimentacionParrillero, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Alimento actualizado")

  function handleDelete() {
    const fd = new FormData()
    fd.set("alimentacion_id", a.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarAlimentacionParrillero(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {new Date(a.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell className="text-sm font-medium text-foreground">
        {a.tipo_alimento ?? <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-foreground">
        {a.kg_alimento.toLocaleString("es-AR")} <span className="text-xs text-muted-foreground">kg</span>
      </TableCell>
      <TableCell className="text-xs text-right text-muted-foreground hidden sm:table-cell">
        {a.costo_total != null ? ARS.format(a.costo_total) : "—"}
      </TableCell>
      <TableCell className="text-xs hidden md:table-cell">
        {a.lote_nombre ? (
          <span className="bg-info-muted text-info px-2 py-0.5 rounded font-medium">{a.lote_nombre}</span>
        ) : (
          <span className="text-muted-foreground italic">general</span>
        )}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">{a.observaciones ?? "—"}</TableCell>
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
                <DialogHeader><DialogTitle className="text-foreground">Editar ingreso de alimento</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="alimentacion_id" value={a.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" required defaultValue={a.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Lote</label>
                      <select name="lote_id" defaultValue={a.lote_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— General (sin asignar) —</option>
                        {lotes.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Tipo de alimento</label>
                      <input name="tipo_alimento" list="alim-prods-parrillero-edit" defaultValue={a.tipo_alimento ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                      <datalist id="alim-prods-parrillero-edit">
                        {[...SUGERENCIAS, ...productos.map((p) => p.nombre)].map((n) => <option key={n} value={n} />)}
                      </datalist>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Kg</label>
                      <input type="number" name="kg_alimento" required min={0} step="0.1" defaultValue={a.kg_alimento}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Costo $ (opcional)</label>
                      <input type="number" name="costo_total" min={0} step="0.01" defaultValue={a.costo_total ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Observaciones</label>
                      <input name="observaciones" defaultValue={a.observaciones ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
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

export function TabParrilleroAlimento({ alimentacion, lotes, entornoId, cicloId, productos }: Props) {
  // Totales por tipo
  const porTipo = new Map<string, { kg: number; costo: number; count: number }>()
  for (const a of alimentacion) {
    const tipo = a.tipo_alimento ?? "Sin especificar"
    const prev = porTipo.get(tipo) ?? { kg: 0, costo: 0, count: 0 }
    prev.kg += Number(a.kg_alimento)
    prev.costo += Number(a.costo_total ?? 0)
    prev.count += 1
    porTipo.set(tipo, prev)
  }
  const totalKg = alimentacion.reduce((s, a) => s + Number(a.kg_alimento), 0)
  const totalCosto = alimentacion.reduce((s, a) => s + Number(a.costo_total ?? 0), 0)
  const lotesActivos = lotes.filter((l) => l.estado === "activo").length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-4 text-sm text-muted-foreground flex-wrap">
          <span>{alimentacion.length} ingreso{alimentacion.length !== 1 ? "s" : ""}</span>
          <span>Total: <span className="font-semibold text-foreground font-mono">{totalKg.toLocaleString("es-AR")} kg</span></span>
          {totalCosto > 0 && <span>Costo: <span className="font-semibold text-foreground">{ARS.format(totalCosto)}</span></span>}
          {lotesActivos > 0 && <span className="text-muted-foreground">· {lotesActivos} camada{lotesActivos !== 1 ? "s" : ""} activa{lotesActivos !== 1 ? "s" : ""}</span>}
        </div>
        <NuevoIngresoDialog entornoId={entornoId} cicloId={cicloId} lotes={lotes} productos={productos} />
      </div>

      {/* Resumen por tipo de alimento */}
      {porTipo.size > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {Array.from(porTipo.entries()).map(([tipo, v]) => (
            <div key={tipo} className="bg-background rounded-lg p-3 border border-border">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{tipo}</p>
              <p className="text-lg font-mono font-semibold text-foreground">
                {v.kg.toLocaleString("es-AR", { maximumFractionDigits: 1 })} <span className="text-xs text-muted-foreground">kg</span>
              </p>
              {v.costo > 0 && (
                <p className="text-[10px] text-muted-foreground font-mono">{ARS.format(v.costo)}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {alimentacion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-card rounded-lg border border-border">
          <div className="text-4xl mb-3">🌾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin alimento registrado</h3>
          <p className="text-xs text-muted-foreground max-w-md">
            Cargá las compras de balanceado: una fecha y los kg de cada tipo (Pre-iniciador, Iniciador, Terminador...).
            Podés dejarlo general o asignarlo a una camada específica.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Kg</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Costo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Observaciones</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {alimentacion.map((a) => (
                <AlimentoRow key={a.id} a={a} entornoId={entornoId} lotes={lotes} productos={productos} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
