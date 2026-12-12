"use client"

import { useActionState } from "react"
import { editarEntorno } from "@/lib/actions/entornos"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

interface Props {
  id: string
  nombre: string
  descripcion?: string | null
  hectareas?: number | null
  tipo?: string
}

const TIPOS: { value: string; label: string }[] = [
  { value: "agricultura",         label: "Agricultura" },
  { value: "porcinos",            label: "Porcinos" },
  { value: "tambo",               label: "Tambo" },
  { value: "avicola_parrillero",  label: "Avícola — Parrilleros" },
  { value: "avicola_postura",     label: "Avícola — Postura (ponedoras)" },
  { value: "avicola",             label: "Avícola (genérico)" },
  { value: "apicola",             label: "Apícola" },
  { value: "huerta",              label: "Huerta" },
]

export function EditarEntornoDialog({ id, nombre, descripcion, hectareas, tipo }: Props) {
  const [result, action, pending] = useActionState(editarEntorno, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Entorno actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary transition-colors">
          Editar
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar entorno</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="id" value={id} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required defaultValue={nombre}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {tipo && (
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo de entorno</label>
              <select name="tipo" defaultValue={tipo}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {TIPOS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <p className="text-[10px] text-muted-foreground">Cambiar el tipo modifica los tabs disponibles. Tené cuidado con datos existentes.</p>
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <input name="descripcion" defaultValue={descripcion ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Hectáreas</label>
            <input type="number" name="hectareas" min="0" step="0.01"
              defaultValue={hectareas ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
