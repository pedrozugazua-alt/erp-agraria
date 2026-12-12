"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearTareaProgramada } from "@/lib/actions/tareas"
import { useFormDialog } from "@/hooks/use-form-dialog"

const TIPOS = [
  { value: "reproduccion", label: "Reproducción" },
  { value: "sanidad", label: "Sanidad" },
  { value: "alimentacion", label: "Alimentación" },
  { value: "cultivo", label: "Cultivo" },
  { value: "recambio", label: "Recambio animal" },
  { value: "otro", label: "Otro" },
]

const PRIORIDADES = [
  { value: "baja", label: "Baja" },
  { value: "normal", label: "Normal" },
  { value: "alta", label: "Alta" },
]

interface Props {
  entornoId: string
  cicloId?: string | null
}

export function NuevaTareaDialog({ entornoId, cicloId }: Props) {
  const [result, action, pending] = useActionState(crearTareaProgramada, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Tarea programada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button variant="outline" size="sm" className="gap-1.5 border-border text-primary hover:bg-muted">
          <Plus className="w-3.5 h-3.5" /> Nueva tarea
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Programar tarea</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {cicloId && <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />}

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Título</Label>
            <Input name="titulo" required placeholder="Ej: Vacunación antiaftosa" className="border-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Tipo</Label>
              <Select name="tipo" defaultValue="otro">
                <SelectTrigger className="border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.value} value={t.value} label={t.label}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Prioridad</Label>
              <Select name="prioridad" defaultValue="normal">
                <SelectTrigger className="border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORIDADES.map((p) => (
                    <SelectItem key={p.value} value={p.value} label={p.label}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Fecha prevista</Label>
            <Input
              name="fecha_prevista"
              type="date"
              required
              defaultValue={new Date().toISOString().split("T")[0]}
              className="border-border"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Descripción <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Textarea name="descripcion" rows={2} className="border-border resize-none" placeholder="Detalle de la tarea..." />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Guardar tarea"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
