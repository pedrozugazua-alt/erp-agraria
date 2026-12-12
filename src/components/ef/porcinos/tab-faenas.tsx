"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarFaena, eliminarFaenaPorcino, editarFaenaPorcino } from "@/lib/actions/porcinos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PorcinoAnimalFichaSheet } from "@/components/ef/porcinos/animal-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { PorcinoFaena, PorcinoAnimal, PorcinoReproduccion, PorcinoSanidad } from "@/lib/queries/porcinos"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const DESTINO_STYLE: Record<string, string> = {
  venta:            "bg-success-muted text-success",
  consumo_interno:  "bg-warning-muted text-muted-foreground",
  industria:        "bg-info-muted text-info",
}

interface Props {
  faenas: PorcinoFaena[]
  animales: PorcinoAnimal[]
  reproduccion: PorcinoReproduccion[]
  sanidad: PorcinoSanidad[]
  entornoId: string
  cicloId: string
}

function NuevaFaenaDialog({ entornoId, cicloId, animales }: { entornoId: string; cicloId: string; animales: PorcinoAnimal[] }) {
  const [result, action, pending] = useActionState(registrarFaena, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Faena registrada")
  const candidatos = animales.filter((a) => a.activo && ["engorde", "capón", "madre", "padre"].includes(a.categoria))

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
        <p className="text-xs text-muted-foreground -mt-1">El animal será dado de baja automáticamente.</p>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Animal <span className="text-red-500">*</span></label>
              <select name="animal_id" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {candidatos.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.caravana} — {a.categoria}{a.nombre ? ` (${a.nombre})` : ""}
                    {a.ultimo_peso ? ` — ${a.ultimo_peso}kg` : ""}
                  </option>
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
              <label className="text-xs text-muted-foreground">Peso vivo (kg)</label>
              <input type="number" name="peso_vivo_kg" step="0.1" min={0} placeholder="0.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso canal (kg)</label>
              <input type="number" name="peso_canal_kg" step="0.1" min={0} placeholder="0.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destino</label>
              <select name="destino"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="venta">Venta</option>
                <option value="consumo_interno">Consumo interno</option>
                <option value="industria">Industria / embutidos</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Precio canal ($/kg)</label>
              <input type="number" name="precio_kg" step="0.01" min={0} placeholder="0.00"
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
              {pending ? "Guardando…" : "Registrar faena"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function FaenaPorcinoRow({ f, animales, reproduccion, sanidad, entornoId, onFicha }: {
  f: PorcinoFaena; animales: PorcinoAnimal[]; reproduccion: PorcinoReproduccion[]
  sanidad: PorcinoSanidad[]; entornoId: string; onFicha: (f: PorcinoFaena) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarFaenaPorcino, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Faena actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("faena_id", f.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarFaenaPorcino(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {new Date(f.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <button type="button" onClick={() => onFicha(f)}
          className="text-sm font-mono font-semibold text-primary hover:underline">
          {f.animal_caravana ?? "—"}
        </button>
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-muted-foreground hidden sm:table-cell">
        {f.peso_vivo_kg != null ? `${f.peso_vivo_kg} kg` : "—"}
      </TableCell>
      <TableCell className="text-sm font-mono text-right font-semibold text-foreground">
        {f.peso_canal_kg != null ? `${f.peso_canal_kg} kg` : "—"}
        {f.peso_vivo_kg && f.peso_canal_kg && (
          <p className="text-[10px] text-muted-foreground font-normal">{Math.round((f.peso_canal_kg / f.peso_vivo_kg) * 100)}% rend.</p>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {f.destino ? (
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${DESTINO_STYLE[f.destino] ?? "bg-muted text-muted-foreground"}`}>
            {f.destino === "consumo_interno" ? "Consumo" : f.destino.charAt(0).toUpperCase() + f.destino.slice(1)}
          </span>
        ) : "—"}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success font-semibold hidden md:table-cell">
        {f.monto_total != null ? ARS.format(f.monto_total) : "—"}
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
                <DialogHeader><DialogTitle className="text-foreground">Editar faena — {f.animal_caravana ?? "—"}</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="faena_id" value={f.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={f.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Destino</label>
                      <select name="destino" defaultValue={f.destino ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        <option value="venta">Venta</option>
                        <option value="consumo_interno">Consumo interno</option>
                        <option value="industria">Industria / embutidos</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Peso vivo (kg)</label>
                      <input type="number" name="peso_vivo_kg" step="0.1" min={0} defaultValue={f.peso_vivo_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Peso canal (kg)</label>
                      <input type="number" name="peso_canal_kg" step="0.1" min={0} defaultValue={f.peso_canal_kg ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Precio canal ($/kg)</label>
                    <input type="number" name="precio_kg" step="0.01" min={0} defaultValue={f.precio_kg ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

export function TabFaenas({ faenas, animales, reproduccion, sanidad, entornoId, cicloId }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PorcinoAnimal | null>(null)

  function handleAnimalClick(f: PorcinoFaena) {
    if (!f.animal_id) return
    const animal = animales.find((a) => a.id === f.animal_id) ?? null
    setFichaAnimal(animal)
  }
  const totalKgVivo = faenas.reduce((s, f) => s + (f.peso_vivo_kg ?? 0), 0)
  const totalKgCanal = faenas.reduce((s, f) => s + (f.peso_canal_kg ?? 0), 0)
  const totalMonto = faenas.reduce((s, f) => s + (f.monto_total ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span>{faenas.length} faena{faenas.length !== 1 ? "s" : ""}</span>
          {totalKgVivo > 0 && <span>Vivo: <span className="font-semibold text-foreground">{totalKgVivo.toLocaleString("es-AR")} kg</span></span>}
          {totalKgCanal > 0 && <span>Canal: <span className="font-semibold text-foreground">{totalKgCanal.toLocaleString("es-AR")} kg</span></span>}
          {totalMonto > 0 && <span>Total: <span className="font-semibold text-success">{ARS.format(totalMonto)}</span></span>}
        </div>
        <NuevaFaenaDialog entornoId={entornoId} cicloId={cicloId} animales={animales} />
      </div>

      {faenas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🔪</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin faenas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las faenas del ciclo con sus pesos y destino.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Animal</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Peso vivo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Peso canal</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Monto</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {faenas.map((f) => (
                <FaenaPorcinoRow key={f.id} f={f} animales={animales} reproduccion={reproduccion} sanidad={sanidad} entornoId={entornoId} onFicha={handleAnimalClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {fichaAnimal && (
        <PorcinoAnimalFichaSheet
          animal={fichaAnimal}
          reproduccion={reproduccion}
          sanidad={sanidad}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
