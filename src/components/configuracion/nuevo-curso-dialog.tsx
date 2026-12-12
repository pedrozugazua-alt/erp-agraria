"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearCurso } from "@/lib/actions/academico"

interface Props {
  cicloLectivoId: string
}

export function NuevoCursoDialog({ cicloLectivoId }: Props) {
  const [error, action, pending] = useActionState(crearCurso, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nuevo curso
        </Button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo curso</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloLectivoId} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Año de cursada</Label>
              <Select name="anio_cursada" required>
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Año..." />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}°</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">División</Label>
              <Input name="division" required placeholder="A" className="border-border" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Turno (opt.)</Label>
            <Select name="turno">
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Sin turno" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manana">Mañana</SelectItem>
                <SelectItem value="tarde">Tarde</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Creando..." : "Crear curso"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
