"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus } from "lucide-react"
import { crearCicloLectivo } from "@/lib/actions/academico"

export function NuevoCicloDialog() {
  const [error, action, pending] = useActionState(crearCicloLectivo, null)
  const anioActual = new Date().getFullYear()

  return (
    <Dialog>
      <DialogTrigger render={
        <Button variant="outline" className="gap-2 border-border text-foreground hover:bg-background">
          <Plus className="w-4 h-4" /> Nuevo ciclo
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo ciclo lectivo</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          Al crear un nuevo ciclo, el anterior quedará como inactivo.
        </p>
        <form action={action} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Año lectivo</Label>
            <Input
              name="anio"
              type="number"
              defaultValue={anioActual}
              min={2020}
              max={2100}
              required
              className="border-border"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Inicio</Label>
              <Input name="fecha_inicio" type="date" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Fin</Label>
              <Input name="fecha_fin" type="date" className="border-border" />
            </div>
          </div>
          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Creando..." : "Crear ciclo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
