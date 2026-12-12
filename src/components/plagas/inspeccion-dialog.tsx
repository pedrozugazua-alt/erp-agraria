"use client"

// Diálogo para cargar una inspección (visita) a una trampa, desde su ficha.

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { ClipboardCheck } from "lucide-react"
import { registrarInspeccion } from "@/lib/actions/plagas"

const INPUT = "w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"

export function RegistrarInspeccionDialog({ trampaId }: { trampaId: string }) {
  const [result, action, pending] = useActionState(registrarInspeccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Inspección registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary inline-flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4" /> Registrar inspección
        </button>
      } />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Nueva inspección</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="trampa_id" value={trampaId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]} className={INPUT} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">¿Comieron el veneno?</label>
              <select name="comio_veneno" defaultValue="no" className={INPUT}>
                <option value="no">No</option>
                <option value="parcial">Parcial</option>
                <option value="si">Sí</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Consumido (g/dosis)</label>
              <input type="number" name="cantidad_consumida" min={0} step="0.01" defaultValue={0} className={INPUT} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Repuesto (g/dosis)</label>
              <input type="number" name="cantidad_repuesta" min={0} step="0.01" defaultValue={0} className={INPUT} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tipo de veneno repuesto</label>
            <input name="tipo_veneno_repuesto" placeholder="Opcional" className={INPUT} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional" className={INPUT} />
          </div>

          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar inspección"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
