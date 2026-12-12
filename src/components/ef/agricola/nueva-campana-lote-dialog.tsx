"use client"

import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearCampana } from "@/lib/actions/agricola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sprout } from "lucide-react"

export function NuevaCampanaLoteDialog({
  loteId, loteNombre, superficieHa, entornoId, cicloId,
}: {
  loteId: string
  loteNombre: string
  superficieHa: number | null
  entornoId: string
  cicloId: string
}) {
  const [result, action, pending] = useActionState(crearCampana, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Siembra registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-card border border-primary text-primary text-xs font-medium rounded-lg hover:bg-success-muted transition-colors">
          <Sprout className="w-3.5 h-3.5" /> Sembrar
        </button>
      } />
      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva siembra · {loteNombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="lote_id" value={loteId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Especie <span className="text-red-500">*</span></label>
              <input name="especie" required placeholder="Ej: Soja, Maíz, Trigo"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Variedad</label>
              <input name="variedad" placeholder="Ej: DM 53i54"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de siembra</label>
              <input type="date" name="fecha_siembra" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cosecha estimada</label>
              <input type="date" name="fecha_cosecha_estimada"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie sembrada (ha)</label>
              <input type="number" name="superficie_sembrada_ha" step="0.01" min={0}
                defaultValue={superficieHa ?? ""} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Densidad de siembra</label>
              <input name="densidad_siembra" placeholder="Ej: 300.000 pl/ha"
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
              {pending ? "Guardando…" : "Registrar siembra"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
