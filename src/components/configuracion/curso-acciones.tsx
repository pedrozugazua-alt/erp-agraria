"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pencil, Trash2 } from "lucide-react"
import { editarCurso, eliminarCurso } from "@/lib/actions/academico"
import type { Curso } from "@/lib/queries/academico"
import { toast } from "sonner"

export function CursoAcciones({ curso }: { curso: Curso }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [deleting, startDelete] = useTransition()

  const guardar = (formData: FormData) => {
    startTransition(async () => {
      const r = await editarCurso(null, formData)
      if (r?.error) { setError(r.error); return }
      setError(null)
      setOpen(false)
      toast.success("Curso actualizado")
    })
  }

  const borrar = () => {
    if (!confirm(`¿Borrar el curso ${curso.anio_cursada}° ${curso.division}? No se puede deshacer.`)) return
    startDelete(async () => {
      const r = await eliminarCurso(curso.id)
      if (r?.error) toast.error(r.error)
      else toast.success("Curso eliminado")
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
            <DialogTitle className="text-foreground">Editar curso</DialogTitle>
          </DialogHeader>
          <form action={guardar} className="space-y-4 mt-2">
            <input type="hidden" name="curso_id" value={curso.id} />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Año de cursada</Label>
                <select name="anio_cursada" defaultValue={String(curso.anio_cursada)} required
                  className="w-full text-sm rounded border border-border bg-card px-3 py-2 focus:outline-none focus:ring-2 focus:ring-ring/30">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}°</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">División</Label>
                <Input name="division" required defaultValue={curso.division} className="border-border" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Turno (opt.)</Label>
              <select name="turno" defaultValue={curso.turno ?? ""}
                className="w-full text-sm rounded border border-border bg-card px-3 py-2 focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">Sin turno</option>
                <option value="manana">Mañana</option>
                <option value="tarde">Tarde</option>
              </select>
            </div>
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
