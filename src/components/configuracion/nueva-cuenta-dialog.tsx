"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearCuenta } from "@/lib/actions/finanzas"

export function NuevaCuentaDialog() {
  const [error, action, pending] = useActionState(crearCuenta, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nueva cuenta
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva cuenta contable</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Nombre</Label>
            <Input name="nombre" required placeholder="ej. Venta de lechones" className="border-border" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Tipo</Label>
            <Select name="tipo" required>
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Ingreso o egreso..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ingreso">Ingreso</SelectItem>
                <SelectItem value="egreso">Egreso</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Crear"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
