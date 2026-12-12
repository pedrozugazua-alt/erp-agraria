"use client"

import { useState, useActionState } from "react"
import { crearColmena, editarColmena, eliminarColmena } from "@/lib/actions/apicola"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ApicolaColmenaFichaSheet } from "@/components/ef/apicola/colmena-ficha-sheet"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Pencil } from "lucide-react"
import type { ApicolaColmena, ApicolaRevision, ApicolaCosecha, ApicolaSanidad } from "@/lib/queries/apicola"
import { fechaLocal } from "@/lib/utils"

const TIPO_LABEL: Record<string, string> = {
  langstroth:      "Langstroth",
  dadant:          "Dadant",
  colmena_rustica: "Rústica",
  otro:            "Otro",
}

function NuevaColmenaDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearColmena, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nueva colmena
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar colmena</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Código <span className="text-red-500">*</span></label>
              <input name="codigo" required placeholder="Ej: C-01, Colmena 5"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <select name="tipo" defaultValue="langstroth"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="langstroth">Langstroth</option>
                <option value="dadant">Dadant</option>
                <option value="colmena_rustica">Rústica</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Ubicación</label>
              <input name="ubicacion" placeholder="Ej: Sector norte, Bajo del sauce"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha instalación</label>
              <input type="date" name="fecha_instalacion"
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

function EditarColmenaDialog({ colmena, entornoId }: { colmena: ApicolaColmena; entornoId: string }) {
  const [result, action, pending] = useActionState(editarColmena, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Colmena actualizada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-warning hover:bg-warning-muted px-2 py-1 rounded transition-colors" title="Editar">
          <Pencil className="w-3 h-3" /><span className="text-label">Editar</span>
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar colmena</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="colmena_id" value={colmena.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Código <span className="text-red-500">*</span></label>
              <input name="codigo" required defaultValue={colmena.codigo}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <select name="tipo" defaultValue={colmena.tipo}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="langstroth">Langstroth</option>
                <option value="dadant">Dadant</option>
                <option value="colmena_rustica">Rústica</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Ubicación</label>
              <input name="ubicacion" defaultValue={colmena.ubicacion ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha instalación</label>
              <input type="date" name="fecha_instalacion" defaultValue={colmena.fecha_instalacion ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={colmena.observaciones ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  colmenas: ApicolaColmena[]
  revisiones: ApicolaRevision[]
  cosechas: ApicolaCosecha[]
  sanidad: ApicolaSanidad[]
  entornoId: string
}

export function TabApicolaColmenas({ colmenas, revisiones, cosechas, sanidad, entornoId }: Props) {
  const [fichaColmena, setFichaColmena] = useState<ApicolaColmena | null>(null)
  const activas = colmenas.filter((c) => c.activa).length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {colmenas.length} colmena{colmenas.length !== 1 ? "s" : ""}
          {activas > 0 && <span className="ml-2 text-primary font-medium">{activas} activa{activas !== 1 ? "s" : ""}</span>}
        </p>
        <NuevaColmenaDialog entornoId={entornoId} />
      </div>

      {colmenas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐝</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin colmenas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las colmenas del apiario para hacer el seguimiento.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {colmenas.map((c) => {
            const nRevisiones = revisiones.filter((r) => r.colmena_id === c.id).length
            const kgMiel = cosechas.filter((k) => k.colmena_id === c.id).reduce((s, k) => s + k.kg_cosechados, 0)
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => setFichaColmena(c)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setFichaColmena(c) }}
                className={`bg-card rounded-xl border p-4 text-left hover:shadow-sm transition-all cursor-pointer ${c.activa ? "border-border hover:border-[#d97706]" : "border-border opacity-70"}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="font-semibold text-foreground">{c.codigo}</p>
                    <p className="text-xs text-muted-foreground">{TIPO_LABEL[c.tipo] ?? c.tipo}</p>
                  </div>
                  <span className={`text-label px-2 py-0.5 rounded font-medium shrink-0 ${c.activa ? "bg-success-muted text-success" : "bg-muted text-muted-foreground"}`}>
                    {c.activa ? "Activa" : "Inactiva"}
                  </span>
                </div>
                {c.ubicacion && <p className="text-xs text-muted-foreground">📍 {c.ubicacion}</p>}
                {c.fecha_instalacion && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Instalada: {fechaLocal(c.fecha_instalacion).toLocaleDateString("es-AR")}
                  </p>
                )}
                {(nRevisiones > 0 || kgMiel > 0) && (
                  <div className="flex gap-3 mt-1.5">
                    {nRevisiones > 0 && <span className="text-label text-muted-foreground">{nRevisiones} revisión{nRevisiones !== 1 ? "es" : ""}</span>}
                    {kgMiel > 0 && <span className="text-label text-warning font-medium">{kgMiel.toFixed(1)} kg miel</span>}
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-border flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} role="presentation">
                  <EditarColmenaDialog colmena={c} entornoId={entornoId} />
                  <DeleteEntityButton action={eliminarColmena} fields={{ colmena_id: c.id, entorno_id: entornoId }} />
                </div>
              </div>
            )
          })}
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
