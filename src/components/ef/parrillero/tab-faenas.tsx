"use client"

import { useState, useTransition, useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarFaenaParrillero, eliminarFaenaParrillero, editarFaenaParrillero } from "@/lib/actions/parrillero"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { InlineDistribucionForm } from "@/components/ef/inline-distribucion-form"
import { getCicloActivoId, getClientesActivos, getEntornosDestino } from "@/lib/actions/ef-compartido"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ParrilleroLoteFichaSheet } from "@/components/ef/parrillero/lote-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { ParrilleroFaena, ParrilleroLote, ParrilleroSanidad } from "@/lib/queries/parrillero"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const DESTINO_LABEL: Record<string, string> = {
  consumo:   "Consumo",
  venta:     "Venta",
  industria: "Industria",
}

function NuevoFaenaDialog({ entornoId, lotes }: { entornoId: string; lotes: ParrilleroLote[] }) {
  const [result, action, pending] = useActionState(registrarFaenaParrillero, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Faena registrada")
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([])
  const [entornos, setEntornos] = useState<{ id: string; nombre: string }[]>([])
  const [kg, setKg] = useState(0)
  const [cicloId, setCicloId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (!cicloId) getCicloActivoId().then(setCicloId)
    if (clientes.length === 0) getClientesActivos().then(setClientes)
    if (entornos.length === 0) getEntornosDestino(entornoId).then(setEntornos)
  }, [open, cicloId, clientes.length, entornos.length, entornoId])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar faena
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro de faena</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId ?? ""} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Lote <span className="text-red-500">*</span></label>
              <select name="lote_id" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {lotes.filter((l) => l.estado === "activo").map((l) => (
                  <option key={l.id} value={l.id}>{l.nombre} ({l.aves_actuales.toLocaleString("es-AR")} aves)</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de faena</label>
              <input type="date" name="fecha_faena" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad faenada <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad_faenados" required min={1} placeholder="480"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destino</label>
              <select name="destino"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="consumo">Consumo interno</option>
                <option value="venta">Venta</option>
                <option value="industria">Industria</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso vivo total (kg)</label>
              <input type="number" name="peso_vivo_total_kg" step="0.1" min={0} placeholder="960"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso canal total (kg)</label>
              <input type="number" name="peso_canal_total_kg" step="0.1" min={0} placeholder="720"
                onChange={(e) => setKg(Number(e.target.value))}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Precio ($/kg canal)</label>
            <input type="number" name="precio_kg" step="0.01" min={0} placeholder="0.00"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <InlineDistribucionForm key={formKey} clientes={clientes} entornos={entornos}
            unidad="kg" totalUnidades={kg || undefined} />

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar faena"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function FaenaParrilleroRow({ f, lotes, entornoId, onFicha }: {
  f: ParrilleroFaena; lotes: ParrilleroLote[]; entornoId: string; onFicha: (f: ParrilleroFaena) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarFaenaParrillero, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Faena actualizada")

  const rend = f.peso_vivo_total_kg && f.peso_canal_total_kg
    ? (f.peso_canal_total_kg / f.peso_vivo_total_kg) * 100
    : null
  const monto = f.peso_canal_total_kg && f.precio_kg
    ? f.peso_canal_total_kg * f.precio_kg
    : null

  function handleDelete() {
    const fd = new FormData()
    fd.set("faena_id", f.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarFaenaParrillero(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(f.fecha_faena).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <button type="button" onClick={() => onFicha(f)} className="text-sm text-primary font-medium hover:underline">
          {f.lote_nombre ?? "—"}
        </button>
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-foreground">
        {f.cantidad_faenados.toLocaleString("es-AR")}
      </TableCell>
      <TableCell className="text-xs font-mono text-right text-muted-foreground hidden sm:table-cell">
        {f.peso_vivo_total_kg != null ? `${f.peso_vivo_total_kg.toLocaleString("es-AR", { maximumFractionDigits: 0 })} kg` : "—"}
      </TableCell>
      <TableCell className="text-xs font-mono text-right text-muted-foreground hidden sm:table-cell">
        {f.peso_canal_total_kg != null ? `${f.peso_canal_total_kg.toLocaleString("es-AR", { maximumFractionDigits: 0 })} kg` : "—"}
      </TableCell>
      <TableCell className="text-center hidden md:table-cell">
        {rend != null ? (
          <span className={`text-xs font-mono font-semibold ${rend >= 74 ? "text-success" : rend >= 70 ? "text-amber-600" : "text-red-600"}`}>
            {rend.toFixed(1)}%
          </span>
        ) : "—"}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {f.destino ? <span className="text-xs text-muted-foreground">{DESTINO_LABEL[f.destino] ?? f.destino}</span> : "—"}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success hidden lg:table-cell">
        {monto != null ? ARS.format(monto) : "—"}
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
                <DialogHeader><DialogTitle className="text-foreground">Editar faena — {f.lote_nombre ?? "—"}</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="faena_id" value={f.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha de faena</label>
                      <input type="date" name="fecha_faena" defaultValue={f.fecha_faena}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cantidad faenada</label>
                      <input type="number" name="cantidad_faenados" required min={1} defaultValue={f.cantidad_faenados}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Peso vivo total (kg)</label>
                      <input type="number" name="peso_vivo_total_kg" step="0.1" min={0} defaultValue={f.peso_vivo_total_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Peso canal total (kg)</label>
                      <input type="number" name="peso_canal_total_kg" step="0.1" min={0} defaultValue={f.peso_canal_total_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Destino</label>
                      <select name="destino" defaultValue={f.destino ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="consumo">Consumo interno</option>
                        <option value="venta">Venta</option>
                        <option value="industria">Industria</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Precio ($/kg canal)</label>
                      <input type="number" name="precio_kg" step="0.01" min={0} defaultValue={f.precio_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={f.observaciones ?? ""}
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

interface Props {
  faenas: ParrilleroFaena[]
  lotes: ParrilleroLote[]
  sanidad: ParrilleroSanidad[]
  entornoId: string
}

export function TabParrilleroFaenas({ faenas, lotes, sanidad, entornoId }: Props) {
  const [fichaLote, setFichaLote] = useState<ParrilleroLote | null>(null)

  function handleLoteClick(f: ParrilleroFaena) {
    const lote = lotes.find((l) => l.id === f.lote_id) ?? null
    setFichaLote(lote)
  }
  const totalKgVivo  = faenas.reduce((s, f) => s + (f.peso_vivo_total_kg ?? 0), 0)
  const totalKgCanal = faenas.reduce((s, f) => s + (f.peso_canal_total_kg ?? 0), 0)
  const rendPromedio = totalKgVivo > 0 ? (totalKgCanal / totalKgVivo) * 100 : 0

  return (
    <div className="space-y-4">
      {faenas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalKgVivo.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">kg vivo total</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalKgCanal.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">kg canal total</p>
          </div>
          <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-success">
              {rendPromedio > 0 ? `${rendPromedio.toFixed(1)}%` : "—"}
            </p>
            <p className="text-xs text-success mt-1">rendimiento prom.</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{faenas.length} faena{faenas.length !== 1 ? "s" : ""}</p>
        <NuevoFaenaDialog entornoId={entornoId} lotes={lotes} />
      </div>

      {faenas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🍗</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros de faena</h3>
          <p className="text-xs text-muted-foreground">Al registrar una faena el lote se marca como cerrado automáticamente.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Lote</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Kg vivo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Kg canal</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-center hidden md:table-cell">Rend.</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Monto</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {faenas.map((f) => (
                <FaenaParrilleroRow key={f.id} f={f} lotes={lotes} entornoId={entornoId} onFicha={handleLoteClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaLote && (
        <ParrilleroLoteFichaSheet
          lote={fichaLote}
          sanidad={sanidad}
          faenas={faenas}
          open={fichaLote !== null}
          onClose={() => setFichaLote(null)}
        />
      )}
    </div>
  )
}
