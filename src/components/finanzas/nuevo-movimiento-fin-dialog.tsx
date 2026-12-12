"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearMovimientoFinanciero } from "@/lib/actions/finanzas"
import type { Cuenta } from "@/lib/queries/finanzas"

interface Props {
  cuentas: Cuenta[]
  entornos: { id: string; nombre: string }[]
}

export function NuevoMovimientoFinDialog({ cuentas, entornos }: Props) {
  const [error, action, pending] = useActionState(crearMovimientoFinanciero, null)

  const ingresos = cuentas.filter((c) => c.tipo === "ingreso")
  const egresos = cuentas.filter((c) => c.tipo === "egreso")

  return (
    <Dialog>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nuevo movimiento
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo movimiento financiero</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Tipo</Label>
              <Select name="tipo" required>
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Tipo..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ingreso">Ingreso</SelectItem>
                  <SelectItem value="egreso">Egreso</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Concepto</Label>
            <Input name="concepto" required placeholder="Descripción del movimiento" className="border-border" />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Monto ($)</Label>
            <Input name="monto" type="number" min="0.01" step="0.01" required placeholder="0,00" className="border-border" />
          </div>

          {cuentas.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Cuenta / Rubro</Label>
              <Select name="cuenta_id">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Seleccionar cuenta..." />
                </SelectTrigger>
                <SelectContent>
                  {ingresos.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase">Ingresos</div>
                      {ingresos.map((c) => <SelectItem key={c.id} value={c.id} label={c.nombre}>{c.nombre}</SelectItem>)}
                    </>
                  )}
                  {egresos.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase">Egresos</div>
                      {egresos.map((c) => <SelectItem key={c.id} value={c.id} label={c.nombre}>{c.nombre}</SelectItem>)}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Comprobante N°</Label>
              <Input name="comprobante" placeholder="0001-00012345" className="border-border" />
            </div>
            {entornos.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Entorno (opt.)</Label>
                <Select name="entorno_id">
                  <SelectTrigger className="border-border">
                    <SelectValue placeholder="Ninguno" />
                  </SelectTrigger>
                  <SelectContent>
                    {entornos.map((e) => <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Registrar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
