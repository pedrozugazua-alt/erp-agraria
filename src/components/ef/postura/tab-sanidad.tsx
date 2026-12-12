"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarPosturaSanidad, eliminarPosturaSanidad, editarPosturaSanidad } from "@/lib/actions/postura"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PosturaAnimalFichaSheet } from "@/components/ef/postura/animal-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { PosturaSanidad, PosturaAnimal } from "@/lib/queries/postura"
import { fechaLocal } from "@/lib/utils"

const TIPO_STYLE: Record<string, string> = {
  vacunacion:  "bg-success-muted text-success",
  tratamiento: "bg-danger-muted text-danger",
  diagnostico: "bg-warning-muted text-muted-foreground",
  otro:        "bg-muted text-muted-foreground",
}
const TIPOS = ["vacunacion", "tratamiento", "diagnostico", "otro"] as const

function NuevoEventoDialog({ entornoId, cicloId, animales }: {
  entornoId: string
  cicloId: string
  animales: PosturaAnimal[]
}) {
  const [result, action, pending] = useActionState(registrarPosturaSanidad, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Sanidad registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar evento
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
            <label className="text-xs text-muted-foreground">Ave (dejar vacío para todo el plantel)</label>
            <select name="animal_id"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Todo el plantel —</option>
              {animales.filter((a) => a.activo).map((a) => (
                <option key={a.id} value={a.id}>{a.caravana}{a.nombre ? ` (${a.nombre})` : ""}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción <span className="text-red-500">*</span></label>
            <input name="descripcion" required placeholder="Ej: Vacuna Newcastle 1° dosis"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Producto</label>
              <input name="producto" placeholder="Ej: Lasota, Gumboro"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Dosis</label>
              <input name="dosis" placeholder="Ej: 1 gota/ave"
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
  sanidad: PosturaSanidad[]
  animales: PosturaAnimal[]
  entornoId: string
  cicloId: string
}

function SanidadPosturaRow({ s, animales, entornoId, onFicha }: {
  s: PosturaSanidad; animales: PosturaAnimal[]; entornoId: string; onFicha: (s: PosturaSanidad) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarPosturaSanidad, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Sanidad actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("sanidad_id", s.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarPosturaSanidad(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(s.fecha).toLocaleDateString("es-AR")}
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
        {s.producto ? `${s.producto}${s.dosis ? ` — ${s.dosis}` : ""}` : "—"}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        {s.animal_caravana ? (
          <button type="button" onClick={() => onFicha(s)} className="text-xs font-mono text-primary hover:underline">
            {s.animal_caravana}
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">Todo el plantel</span>
        )}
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
                    <label className="text-xs text-muted-foreground">Ave</label>
                    <select name="animal_id" defaultValue={s.animal_id ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                      <option value="">— Todo el plantel —</option>
                      {s.animal_id && !animales.some((a) => a.id === s.animal_id) && (
                        <option value={s.animal_id}>{s.animal_caravana ?? "(actual)"}</option>
                      )}
                      {animales.map((a) => <option key={a.id} value={a.id}>{a.caravana}{a.nombre ? ` (${a.nombre})` : ""}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Descripción</label>
                    <input name="descripcion" required defaultValue={s.descripcion}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

export function TabPosturaSanidad({ sanidad, animales, entornoId, cicloId }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PosturaAnimal | null>(null)

  function handleAnimalClick(s: PosturaSanidad) {
    if (!s.animal_id) return
    const animal = animales.find((a) => a.id === s.animal_id) ?? null
    setFichaAnimal(animal)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{sanidad.length} evento{sanidad.length !== 1 ? "s" : ""}</p>
        <NuevoEventoDialog entornoId={entornoId} cicloId={cicloId} animales={animales} />
      </div>

      {sanidad.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">💉</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros sanitarios</h3>
          <p className="text-xs text-muted-foreground">Registrá vacunaciones y tratamientos del plantel.</p>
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
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Ave</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sanidad.map((s) => (
                <SanidadPosturaRow key={s.id} s={s} animales={animales} entornoId={entornoId} onFicha={handleAnimalClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaAnimal && (
        <PosturaAnimalFichaSheet
          animal={fichaAnimal}
          sanidad={sanidad}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
