"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pencil, Trash2 } from "lucide-react"
import { editarCicloLectivo, eliminarCicloLectivo } from "@/lib/actions/academico"
import type { CicloLectivo } from "@/lib/queries/academico"
import { toast } from "sonner"

const soloFecha = (f: string | null) => (f ? f.slice(0, 10) : "")

export function CicloAcciones({ ciclo }: { ciclo: CicloLectivo }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [deleting, startDelete] = useTransition()

  const guardar = (formData: FormData) => {
    startTransition(async () => {
      const r = await editarCicloLectivo(null, formData)
      if (r?.error) { setError(r.error); return }
      setError(null)
      setOpen(false)
      toast.success("Ciclo actualizado")
    })
  }

  const borrar = () => {
    if (!confirm(`¿Borrar el ciclo ${ciclo.anio}? No se puede deshacer.`)) return
    startDelete(async () => {
      const r = await eliminarCicloLectivo(ciclo.id)
      if (r?.error) toast.error(r.error)
      else toast.success("Ciclo eliminado")
    })
  }

  return (
    <div className="flex items-center gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={
          <button className="p-1.5 rounded text-muted-foreground hover:bg-muted hover:text-primary" title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
        } />
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Editar ciclo lectivo</DialogTitle>
          </DialogHeader>
          <form action={guardar} className="space-y-4 mt-2">
            <input type="hidden" name="ciclo_id" value={ciclo.id} />
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Año lectivo</Label>
              <Input name="anio" type="number" defaultValue={ciclo.anio} min={2020} max={2100} required className="border-border" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Inicio</Label>
                <Input name="fecha_inicio" type="date" defaultValue={soloFecha(ciclo.fecha_inicio)} className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Fin</Label>
                <Input name="fecha_fin" type="date" defaultValue={soloFecha(ciclo.fecha_fin)} className="border-border" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="activo" defaultChecked={ciclo.activo} className="accent-primary" />
              Ciclo activo
            </label>
            <p className="text-label text-muted-foreground -mt-2">Al activar este ciclo, los demás quedan inactivos.</p>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">
                Cancelar
              </Button>
              <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
                {pending ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <button onClick={borrar} disabled={deleting}
        className="p-1.5 rounded text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50" title="Eliminar">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
