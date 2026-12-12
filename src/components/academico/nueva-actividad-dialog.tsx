"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearActividad } from "@/lib/actions/academico"
import { useFormDialog } from "@/hooks/use-form-dialog"

const TIPOS = ["práctica", "evaluación", "salida", "tarea"]

interface Props {
  cicloId?: string
  entornos: { id: string; nombre: string }[]
  materias: { id: string; nombre: string }[]
}

export function NuevaActividadDialog({ cicloId, entornos, materias }: Props) {
  const [result, action, pending] = useActionState(crearActividad, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Actividad creada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nueva actividad
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva actividad</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          {cicloId && <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />}

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Título</Label>
            <Input name="titulo" required placeholder="Ej: Práctica de ordeña" className="border-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Tipo</Label>
              <Select name="tipo">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Tipo..." />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t} value={t} label={t} className="capitalize">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Entorno</Label>
              <Select name="entorno_id">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Entorno..." />
                </SelectTrigger>
                <SelectContent>
                  {entornos.map((e) => (
                    <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {materias.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Materia <span className="text-muted-foreground font-normal">(opcional)</span></Label>
              <Select name="materia_id">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Materia relacionada..." />
                </SelectTrigger>
                <SelectContent>
                  {materias.map((m) => (
                    <SelectItem key={m.id} value={m.id} label={m.nombre}>{m.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Fecha</Label>
              <Input
                name="fecha"
                type="date"
                required
                defaultValue={new Date().toISOString().split("T")[0]}
                className="border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Fecha fin <span className="text-muted-foreground font-normal">(opt.)</span></Label>
              <Input name="fecha_fin" type="date" className="border-border" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Descripción</Label>
            <Textarea name="descripcion" rows={2} className="border-border resize-none" placeholder="Descripción opcional..." />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Guardar actividad"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
