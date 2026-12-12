"use client"

import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarLaborAgricola } from "@/lib/actions/agricola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Tractor } from "lucide-react"

const TIPOS_LABOR = [
  { value: "labranza",                 label: "Labranza" },
  { value: "siembra",                  label: "Siembra" },
  { value: "fertilizacion",            label: "Fertilización" },
  { value: "aplicacion_fitosanitaria", label: "Aplicación fitosanitaria" },
  { value: "cosecha",                  label: "Cosecha" },
  { value: "riego",                    label: "Riego" },
  { value: "implantacion_pasturas",    label: "Implantación de pasturas" },
  { value: "otro",                     label: "Otro" },
]

export function NuevaLaborLoteDialog({
  loteId, loteNombre, entornoId, cicloId,
}: {
  loteId: string
  loteNombre: string
  entornoId: string
  cicloId: string | null
}) {
  const [result, action, pending] = useActionState(registrarLaborAgricola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Labor registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          <Tractor className="w-3.5 h-3.5" /> Registrar labor
        </button>
      } />
      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar labor · {loteNombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {cicloId && <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />}
          <input type="hidden" name="lote_id" value={loteId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
              <select name="tipo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {TIPOS_LABOR.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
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
            <input name="descripcion" required placeholder="Ej: Aplicación herbicida pre-emergente"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Maquinaria</label>
            <input name="maquinaria" placeholder="Ej: Tractor, pulverizadora"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Insumo</label>
              <input name="insumo" placeholder="Ej: Glifosato"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad</label>
              <input name="cantidad_insumo" placeholder="3"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Unidad</label>
              <input name="unidad_insumo" placeholder="L/ha"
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
              {pending ? "Guardando…" : "Registrar labor"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
