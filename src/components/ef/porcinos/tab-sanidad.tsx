"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarSanidad, eliminarSanidadPorcino, editarSanidadPorcino } from "@/lib/actions/porcinos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PorcinoAnimalFichaSheet } from "@/components/ef/porcinos/animal-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { PorcinoSanidad, PorcinoAnimal, PorcinoPiquete, PorcinoReproduccion, PorcinoPesada } from "@/lib/queries/porcinos"

const TIPO_STYLE: Record<string, string> = {
  vacunacion:      "bg-success-muted text-success",
  desparasitacion: "bg-info-muted text-info",
  tratamiento:     "bg-danger-muted text-danger",
  diagnostico:     "bg-warning-muted text-muted-foreground",
  otro:            "bg-muted text-muted-foreground",
}

const TIPOS = ["vacunacion", "desparasitacion", "tratamiento", "diagnostico", "otro"] as const

interface Props {
  sanidad: PorcinoSanidad[]
  animales: PorcinoAnimal[]
  piquetes: PorcinoPiquete[]
  reproduccion: PorcinoReproduccion[]
  entornoId: string
  cicloId: string
  sanidadEntorno?: PorcinoSanidad[]
  reproduccionEntorno?: PorcinoReproduccion[]
  pesadas?: PorcinoPesada[]
}

function NuevoRegistroDialog({
  entornoId, cicloId, animales, piquetes,
}: {
  entornoId: string
  cicloId: string
  animales: PorcinoAnimal[]
  piquetes: PorcinoPiquete[]
}) {
  const [result, action, pending] = useActionState(registrarSanidad, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Sanidad registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar acción
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro sanitario</DialogTitle>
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
                {TIPOS.map((t) => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción <span className="text-red-500">*</span></label>
            <input name="descripcion" required placeholder="Ej: Vacuna contra PPC — Dosis 1"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Animal (individual)</label>
              <select name="animal_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Grupal / piquete —</option>
                {animales.filter((a) => a.activo).map((a) => (
                  <option key={a.id} value={a.id}>{a.caravana}{a.nombre ? ` — ${a.nombre}` : ""}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Piquete</label>
              <select name="piquete_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {piquetes.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Producto veterinario</label>
              <input name="producto_veterinario" placeholder="Ej: Ivomec, Suifort"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Dosis</label>
              <input name="dosis" placeholder="Ej: 2 ml/animal"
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

function SanidadPorcinoRow({ s, animales, piquetes, entornoId, onFicha }: {
  s: PorcinoSanidad; animales: PorcinoAnimal[]; piquetes: PorcinoPiquete[]
  entornoId: string; onFicha: (id: string | null) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarSanidadPorcino, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Sanidad actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("sanidad_id", s.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarSanidadPorcino(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {new Date(s.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize ${TIPO_STYLE[s.tipo] ?? "bg-muted text-muted-foreground"}`}>
          {s.tipo}
        </span>
      </TableCell>
      <TableCell className="text-sm text-foreground">
        {s.descripcion}
        {s.observaciones && <p className="text-xs text-muted-foreground">{s.observaciones}</p>}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {s.producto_veterinario ? `${s.producto_veterinario}${s.dosis ? ` — ${s.dosis}` : ""}` : "—"}
      </TableCell>
      <TableCell className="text-xs font-mono hidden sm:table-cell">
        {s.animal_caravana ? (
          <button type="button" onClick={() => onFicha(s.animal_id)} className="text-primary hover:underline font-semibold">
            {s.animal_caravana}
          </button>
        ) : s.piquete_nombre ? (
          <span className="text-muted-foreground">{s.piquete_nombre}</span>
        ) : (
          <span className="text-muted-foreground">Grupal</span>
        )}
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
              <DialogContent className="sm:max-w-lg bg-card border-border">
                <DialogHeader><DialogTitle className="text-foreground">Editar registro sanitario</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="sanidad_id" value={s.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Tipo</label>
                      <select name="tipo" required defaultValue={s.tipo}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        {TIPOS.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={s.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Descripción</label>
                    <input name="descripcion" required defaultValue={s.descripcion}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Animal</label>
                      <select name="animal_id" defaultValue={s.animal_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Grupal —</option>
                        {animales.filter((a) => a.activo).map((a) => <option key={a.id} value={a.id}>{a.caravana}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Piquete</label>
                      <select name="piquete_id" defaultValue={s.piquete_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin especificar —</option>
                        {piquetes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Producto</label>
                      <input name="producto_veterinario" defaultValue={s.producto_veterinario ?? ""}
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

export function TabSanidad({ sanidad, animales, piquetes, reproduccion, entornoId, cicloId,
  sanidadEntorno, reproduccionEntorno, pesadas = [] }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PorcinoAnimal | null>(null)

  function handleAnimalClick(animalId: string | null) {
    if (!animalId) return
    const animal = animales.find((a) => a.id === animalId)
    if (animal) setFichaAnimal(animal)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{sanidad.length} registro{sanidad.length !== 1 ? "s" : ""}</p>
        <NuevoRegistroDialog entornoId={entornoId} cicloId={cicloId} animales={animales} piquetes={piquetes} />
      </div>

      {sanidad.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">💉</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros sanitarios</h3>
          <p className="text-xs text-muted-foreground">Registrá vacunaciones, desparasitaciones y tratamientos.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Descripción</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Producto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Animal/Piquete</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sanidad.map((s) => (
                <SanidadPorcinoRow key={s.id} s={s} animales={animales} piquetes={piquetes} entornoId={entornoId} onFicha={handleAnimalClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaAnimal && (
        <PorcinoAnimalFichaSheet
          animal={fichaAnimal}
          reproduccion={reproduccionEntorno ?? reproduccion}
          sanidad={sanidadEntorno ?? sanidad}
          pesadas={pesadas.filter((p) => p.animal_id === fichaAnimal.id)}
          piquetes={piquetes}
          todosAnimales={animales}
          entornoId={entornoId}
          cicloId={cicloId}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
