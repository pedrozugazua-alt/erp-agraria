"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { eliminarCosechaAgricola, editarCosechaAgricola } from "@/lib/actions/agricola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AgricolaCampanaFichaSheet } from "@/components/ef/agricola/campana-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { AgricolaCosecha, AgricolaCampana, AgricolaLabor } from "@/lib/queries/agricola"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const DESTINO_LABEL: Record<string, string> = {
  acopio:  "Acopio",
  venta:   "Venta",
  consumo: "Consumo",
  semilla: "Semilla",
}

interface Props {
  cosechas: AgricolaCosecha[]
  campanas: AgricolaCampana[]
  labores: AgricolaLabor[]
  entornoId: string
}

function CosechaAgricolaRow({ c, campanas, entornoId, onFicha }: {
  c: AgricolaCosecha; campanas: AgricolaCampana[]; entornoId: string; onFicha: (c: AgricolaCosecha) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarCosechaAgricola, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Cosecha actualizada")

  const qq = c.kg_cosechados / 100
  const rendQqHa = c.superficie_sembrada_ha
    ? (c.kg_cosechados / c.superficie_sembrada_ha / 100).toFixed(1)
    : null
  const monto = c.precio_ton ? (c.kg_cosechados / 1000) * c.precio_ton : null

  function handleDelete() {
    const fd = new FormData()
    fd.set("cosecha_id", c.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarCosechaAgricola(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(c.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <button type="button" onClick={() => onFicha(c)}
          className="text-sm font-medium text-primary hover:underline text-left">
          {c.especie}
          {c.variedad && <span className="text-xs text-muted-foreground ml-1">{c.variedad}</span>}
        </button>
        {c.lote_nombre && <p className="text-xs text-muted-foreground">{c.lote_nombre}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {qq.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
      </TableCell>
      <TableCell className="text-sm font-mono text-right hidden sm:table-cell">
        {rendQqHa
          ? <span className="text-primary font-semibold">{rendQqHa} qq/ha</span>
          : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {c.humedad_pct != null ? <span className="font-mono">{c.humedad_pct}%</span> : "—"}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {c.destino ? DESTINO_LABEL[c.destino] ?? c.destino : "—"}
        {c.observaciones && <p className="text-muted-foreground">{c.observaciones}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success hidden lg:table-cell">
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
                      <input type="number" name="kg_cosechados" required step="0.1" min={0} defaultValue={c.kg_cosechados}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Humedad (%)</label>
                      <input type="number" name="humedad_pct" step="0.1" min={0} max={100} defaultValue={c.humedad_pct ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Destino</label>
                      <select name="destino" defaultValue={c.destino ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="acopio">Acopio</option>
                        <option value="venta">Venta</option>
                        <option value="consumo">Consumo</option>
                        <option value="semilla">Semilla</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Precio ($/ton)</label>
                    <input type="number" name="precio_ton" step="0.01" min={0} defaultValue={c.precio_ton ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

export function TabAgricolaCosechas({ cosechas, campanas, labores, entornoId }: Props) {
  const [fichaCampana, setFichaCampana] = useState<AgricolaCampana | null>(null)
  const totalKg   = cosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const totalTon  = totalKg / 1000
  const totalQq   = totalKg / 100

  // rendimiento promedio ponderado (solo campañas con superficie)
  const { sumKg, sumHa } = cosechas.reduce(
    (acc, c) => c.superficie_sembrada_ha
      ? { sumKg: acc.sumKg + c.kg_cosechados, sumHa: acc.sumHa + c.superficie_sembrada_ha }
      : acc,
    { sumKg: 0, sumHa: 0 }
  )
  const rendPromedio = sumHa > 0 ? sumKg / sumHa / 100 : null

  // Monto total
  const totalMonto = cosechas.reduce((s, c) => {
    if (c.precio_ton) return s + (c.kg_cosechados / 1000) * c.precio_ton
    return s
  }, 0)

  // Top especies por qq
  const porEspecie = new Map<string, number>()
  for (const c of cosechas) {
    porEspecie.set(c.especie, (porEspecie.get(c.especie) ?? 0) + c.kg_cosechados)
  }
  const topEspecies = [...porEspecie.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)

  return (
    <div className="space-y-6">
      {cosechas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalTon.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">toneladas</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">
              {totalQq.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">quintales</p>
          </div>
          {rendPromedio != null ? (
            <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
              <p className="text-3xl font-mono font-semibold text-success">
                {rendPromedio.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
              </p>
              <p className="text-xs text-success mt-1">qq/ha promedio</p>
            </div>
          ) : (
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-3xl font-mono font-semibold text-foreground">{cosechas.length}</p>
              <p className="text-xs text-muted-foreground mt-1">cosechas</p>
            </div>
          )}
          {totalMonto > 0 ? (
            <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-mono font-semibold text-success">{ARS.format(totalMonto)}</p>
              <p className="text-xs text-success mt-1">monto total</p>
            </div>
          ) : topEspecies.length > 0 ? (
            <div className="bg-success-muted rounded-xl border border-border p-4">
              <p className="text-[10px] text-success font-medium uppercase tracking-wide mb-1.5">Top especies</p>
              {topEspecies.map(([esp, kg]) => (
                <div key={esp} className="flex justify-between text-xs">
                  <span className="text-foreground">{esp}</span>
                  <span className="font-mono text-success font-semibold">
                    {(kg / 100).toLocaleString("es-AR", { maximumFractionDigits: 0 })} qq
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      <p className="text-sm text-muted-foreground">{cosechas.length} cosecha{cosechas.length !== 1 ? "s" : ""}</p>

      {cosechas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin cosechas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las cosechas desde la tarjeta de cada campaña activa.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Especie</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Qq</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Rend.</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Humedad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Monto</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cosechas.map((c) => (
                <CosechaAgricolaRow key={c.id} c={c} campanas={campanas} entornoId={entornoId}
                  onFicha={(c) => { const ca = campanas.find((ca) => ca.id === c.campana_id) ?? null; setFichaCampana(ca) }} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaCampana && (
        <AgricolaCampanaFichaSheet
          campana={fichaCampana}
          cosechas={cosechas}
          labores={labores}
          open={fichaCampana !== null}
          onClose={() => setFichaCampana(null)}
        />
      )}
    </div>
  )
}
