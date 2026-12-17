"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { UserPlus } from "lucide-react"
import { asignarRolPorDni } from "@/lib/actions/configuracion"
import { ROL_LABELS, ROLES_ASIGNABLES } from "@/lib/nav"

export function AsignarRolDialog({ sinBoton = false, onCerrar }: { sinBoton?: boolean; onCerrar?: () => void } = {}) {
  const [error, action, pending] = useActionState(asignarRolPorDni, null)

  return (
    <Dialog defaultOpen={sinBoton} onOpenChange={(o) => { if (!o) onCerrar?.() }}>
      {!sinBoton && <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <UserPlus className="w-4 h-4" /> Asignar usuario
        </Button>
      } />}
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Asignar rol a usuario</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          El usuario debe tener una cuenta creada en el sistema.
        </p>
        <form action={action} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">DNI del usuario</Label>
            <Input name="dni" required placeholder="ej. 30123456" className="border-border" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Rol a asignar</Label>
            <Select name="rol" required>
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Seleccionar rol..." />
              </SelectTrigger>
              <SelectContent>
                {ROLES_ASIGNABLES.map((r) => (
                  <SelectItem key={r} value={r}>{ROL_LABELS[r]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Asignando..." : "Asignar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
