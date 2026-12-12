"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus } from "lucide-react"
import { crearMateria } from "@/lib/actions/configuracion"
import { MateriaGlobalFields, type GlobalOpcion } from "@/components/configuracion/materia-global-fields"

export function NuevaMateriaDialog({ globales = [] }: { globales?: GlobalOpcion[] }) {
  const [error, action, pending] = useActionState(crearMateria, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nueva materia
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva materia</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Nombre</Label>
            <Input name="nombre" required placeholder="ej. Matemática" className="border-border" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Código (opt.)</Label>
            <Input name="codigo" placeholder="MAT" className="border-border" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Años en que se dicta</Label>
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <label key={n} className="flex items-center gap-1 text-sm border border-border rounded px-2 py-1 cursor-pointer hover:bg-muted">
                  <input type="checkbox" name="anios" value={n} className="accent-primary" />
                  {n}°
                </label>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground">Marcá uno o varios (ej: Proyecto Socio Comunitario en 1° y 2°).</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Campo de formación (opt.)</Label>
            <select name="campo"
              className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Sin clasificar —</option>
              <option value="fct">FCT — Formación Científico-Tecnológica</option>
              <option value="fte">FTE — Formación Técnico-Específica</option>
              <option value="pp">PP — Prácticas Profesionalizantes</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Diseño curricular</Label>
            <select name="diseno" defaultValue=""
              className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Sin especificar —</option>
              <option value="vigente">Vigente (nuevo · 1° y 2°)</option>
              <option value="anterior">Anterior (3° a 7°)</option>
              <option value="comun">Común a ambos</option>
            </select>
          </div>
          <MateriaGlobalFields globales={globales} />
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
