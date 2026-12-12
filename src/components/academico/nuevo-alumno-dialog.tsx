"use client"

import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearAlumno } from "@/lib/actions/academico"
import type { Curso, CicloLectivo } from "@/lib/queries/academico"

interface Props {
  ciclo: CicloLectivo | null
  cursos: Curso[]
}

export function NuevoAlumnoDialog({ ciclo, cursos }: Props) {
  const [result, action, pending] = useActionState(crearAlumno, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Alumno agregado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" /> Nuevo alumno
        </Button>
      } />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo alumno</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          {ciclo && <input type="hidden" name="ciclo_lectivo_id" value={ciclo.id} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Apellido</Label>
              <Input name="apellido" required className="border-border" placeholder="García" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Nombre</Label>
              <Input name="nombre" required className="border-border" placeholder="Juan" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">DNI</Label>
              <Input name="dni" className="border-border" placeholder="12.345.678" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Legajo</Label>
              <Input name="legajo" className="border-border" placeholder="2024-001" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Fecha de nacimiento</Label>
            <Input name="fecha_nacimiento" type="date" className="border-border" />
          </div>

          {/* Tutor */}
          <div className="border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Tutor / responsable</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Nombre del tutor</Label>
                <Input name="tutor_nombre" className="border-border" placeholder="García, María" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Vínculo</Label>
                <select name="tutor_vinculo"
                  className="w-full h-9 rounded-md border border-border bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                  <option value="">—</option>
                  <option value="madre">Madre</option>
                  <option value="padre">Padre</option>
                  <option value="tutor/a">Tutor/a</option>
                  <option value="abuelo/a">Abuelo/a</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Teléfono</Label>
                <Input name="tutor_telefono" type="tel" className="border-border" placeholder="2664-123456" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Email</Label>
                <Input name="tutor_email" type="email" className="border-border" placeholder="tutor@ejemplo.com" />
              </div>
            </div>
          </div>

          {ciclo && cursos.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Curso ({ciclo.anio})</Label>
              <Select name="curso_id">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Seleccionar curso..." />
                </SelectTrigger>
                <SelectContent>
                  {cursos.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      label={`${c.anio_cursada}° ${c.division}${c.turno ? ` — ${c.turno}` : ""}`}
                    >
                      {c.anio_cursada}° {c.division}
                      {c.turno ? ` — ${c.turno}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Ingreso</Label>
              <select name="tipo_ingreso" defaultValue="inicial"
                className="w-full rounded-lg border border-border bg-card px-2 py-2 text-foreground">
                <option value="inicial">Matrícula inicial (arrancó el año)</option>
                <option value="pase">Ingresó durante el año (pase)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Escuela de origen (si es pase)</Label>
              <Input name="escuela_origen" className="border-border" placeholder="Opcional" />
            </div>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Agregar alumno"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
