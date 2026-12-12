"use client"

import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearPeriodo } from "@/lib/actions/calificaciones"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Plus } from "lucide-react"

export function NuevoPeriodoDialog({ cicloId }: { cicloId: string }) {
  const [result, action, pending] = useActionState(crearPeriodo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Período creado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          <Plus className="w-3.5 h-3.5" /> Nuevo período
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo período de evaluación</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required placeholder="ej. 1° Trimestre"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Número (orden)</label>
              <input name="numero" type="number" min="1" max="10" defaultValue="1" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha inicio</label>
              <input name="fecha_inicio" type="date"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha fin</label>
              <input name="fecha_fin" type="date"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Creando…" : "Crear período"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
