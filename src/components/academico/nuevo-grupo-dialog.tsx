"use client"

import { useState, useActionState } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearGrupoPasantia } from "@/lib/actions/academico"
import { AlumnoSelector } from "./alumno-selector"
import type { AlumnoConCurso } from "@/lib/queries/academico"

interface Props {
  cicloId: string
  entornos: { id: string; nombre: string; tipo: string }[]
  alumnos: AlumnoConCurso[]
}

export function NuevoGrupoDialog({ cicloId, entornos, alumnos }: Props) {
  const [open, setOpen] = useState(false)
  const [selectedAlumnos, setSelectedAlumnos] = useState<string[]>([])
  const router = useRouter()

  const [error, formAction, pending] = useActionState(async (
    prev: { error: string } | null,
    formData: FormData
  ) => {
    formData.set("alumno_ids", JSON.stringify(selectedAlumnos))
    const result = await crearGrupoPasantia(prev, formData)
    if (!result) {
      setOpen(false)
      setSelectedAlumnos([])
      router.refresh()
    }
    return result
  }, null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nuevo grupo
        </Button>
      } />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo grupo de pasantía</DialogTitle>
        </DialogHeader>

        <form action={formAction} className="space-y-4 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Nombre del grupo</Label>
            <Input name="nombre" required placeholder="Ej: Grupo A — Tambo" className="border-border" />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Entorno formativo</Label>
            <Select name="entorno_id">
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Seleccionar entorno..." />
              </SelectTrigger>
              <SelectContent>
                {entornos.map((e) => (
                  <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Semana inicio</Label>
              <Input name="semana_inicio" type="number" min={1} max={52} placeholder="1" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Semana fin</Label>
              <Input name="semana_fin" type="number" min={1} max={52} placeholder="12" className="border-border" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Alumnos del grupo</Label>
            <AlumnoSelector
              alumnos={alumnos}
              selected={selectedAlumnos}
              onChange={setSelectedAlumnos}
            />
          </div>

          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">
              Cancelar
            </Button>
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Crear grupo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
