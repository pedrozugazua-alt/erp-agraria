"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { crearCicloLectivo } from "@/lib/actions/academico"

export function CicloSinDatos() {
  const [error, action, pending] = useActionState(crearCicloLectivo, null)
  const anioActual = new Date().getFullYear()

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center max-w-sm mx-auto">
      <div className="text-5xl mb-4">📅</div>
      <h3 className="text-base font-semibold text-foreground mb-1">Sin ciclo lectivo activo</h3>
      <p className="text-sm text-muted-foreground mb-6">
        Creá el ciclo lectivo para empezar a gestionar alumnos, cursos y pasantías.
      </p>
      <form action={action} className="w-full space-y-3 text-left">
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
        <Button type="submit" disabled={pending} className="w-full bg-primary hover:bg-primary text-white">
          {pending ? "Creando..." : "Crear ciclo lectivo"}
        </Button>
      </form>
    </div>
  )
}
