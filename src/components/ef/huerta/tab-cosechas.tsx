"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { eliminarCosechaHuerta, editarCosechaHuerta } from "@/lib/actions/huerta"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { HuertaCultivoFichaSheet } from "@/components/ef/huerta/cultivo-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { HuertaCosecha, HuertaCultivo, HuertaLabor } from "@/lib/queries/huerta"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const CALIDAD_STYLE: Record<string, string> = {
  primera:  "bg-success-muted text-success",
  segunda:  "bg-warning-muted text-warning",
  descarte: "bg-danger-muted text-danger",
}
const DESTINO_LABEL: Record<string, string> = {
  consumo:  "Consumo",
  venta:    "Venta",
  comedor:  "Comedor",
  donacion: "Donación",
}

interface Props {
  cosechas: HuertaCosecha[]
  cultivos: HuertaCultivo[]
  labores: HuertaLabor[]
  entornoId: string
}

function CosechaHuertaRow({ c, cultivos, entornoId, onFicha }: {
  c: HuertaCosecha; cultivos: HuertaCultivo[]; entornoId: string; onFicha: (c: HuertaCosecha) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarCosechaHuerta, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Cosecha actualizada")

  const monto = c.precio_kg ? c.kg_cosechados * c.precio_kg : null

  function handleDelete() {
    const fd = new FormData()
    fd.set("cosecha_id", c.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarCosechaHuerta(fd); router.refresh() })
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
        {c.cantero_nombre && <p className="text-xs text-muted-foreground">{c.cantero_nombre}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {c.kg_cosechados.toLocaleString("es-AR", { maximumFractionDigits: 3 })} kg
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        {c.calidad ? (
          <span className={`text-label px-2 py-0.5 rounded font-medium capitalize ${CALIDAD_STYLE[c.calidad] ?? "bg-muted text-muted-foreground"}`}>
            {c.calidad === "primera" ? "1ª" : c.calidad === "segunda" ? "2ª" : "Desc."}
          </span>
        ) : "—"}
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
                      <input type="number" name="kg_cosechados" required step="0.001" min={0} defaultValue={c.kg_cosechados}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Calidad</label>
                      <select name="calidad" defaultValue={c.calidad ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="primera">1ª</option>
                        <option value="segunda">2ª</option>
                        <option value="descarte">Descarte</option>
                      </select>
                    </div>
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
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Precio ($/kg)</label>
                    <input type="number" name="precio_kg" step="0.01" min={0} defaultValue={c.precio_kg ?? ""}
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

export function TabHuertaCosechas({ cosechas, cultivos, labores, entornoId }: Props) {
  const [fichaCultivo, setFichaCultivo] = useState<HuertaCultivo | null>(null)
  const totalKg  = cosechas.reduce((s, c) => s + c.kg_cosechados, 0)
  const totalMonto = cosechas.reduce((s, c) => {
    if (c.precio_kg) return s + c.kg_cosechados * c.precio_kg
    return s
  }, 0)

  // Top especies
  const porEspecie = new Map<string, number>()
  for (const c of cosechas) {
    const key = c.especie
    porEspecie.set(key, (porEspecie.get(key) ?? 0) + c.kg_cosechados)
  }
  const topEspecies = [...porEspecie.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  return (
    <div className="space-y-6">
      {cosechas.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-3xl font-mono font-semibold text-foreground">
                {totalKg.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
              </p>
              <p className="text-xs text-muted-foreground mt-1">kg cosechados</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-3xl font-mono font-semibold text-foreground">{cosechas.length}</p>
              <p className="text-xs text-muted-foreground mt-1">cosechas</p>
            </div>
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
                    <span className="font-mono text-success font-semibold">{kg.toLocaleString("es-AR", { maximumFractionDigits: 1 })} kg</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </>
      )}

      <p className="text-sm text-muted-foreground">{cosechas.length} cosecha{cosechas.length !== 1 ? "s" : ""}</p>

      {cosechas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🥬</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin cosechas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las cosechas desde la tarjeta de cada cultivo activo.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Especie</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Kg</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Calidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Monto</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cosechas.map((c) => (
                <CosechaHuertaRow key={c.id} c={c} cultivos={cultivos} entornoId={entornoId} onFicha={(c) => { const cv = cultivos.find((cv) => cv.id === c.cultivo_id) ?? null; setFichaCultivo(cv) }} />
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
