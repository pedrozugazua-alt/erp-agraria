"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pencil } from "lucide-react"
import { editarUsuario } from "@/lib/actions/configuracion"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { ROL_LABELS, ROLES_ASIGNABLES } from "@/lib/nav"
import type { UsuarioConRol } from "@/lib/queries/configuracion"

interface Props {
  usuario: UsuarioConRol
}

export function EditarUsuarioDialog({ usuario }: Props) {
  const [result, action, pending] = useActionState(editarUsuario, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Usuario actualizado correctamente")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button
          type="button"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          title="Editar usuario"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar usuario</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          {usuario.apellido}, {usuario.nombre}
          {usuario.email && <span className="text-muted-foreground"> · {usuario.email}</span>}
        </p>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="user_id" value={usuario.id} />
          <input type="hidden" name="user_rol_id" value={usuario.user_rol_id} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Nombre <span className="text-red-500">*</span></Label>
              <Input
                name="nombre"
                required
                defaultValue={usuario.nombre}
                className="border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Apellido <span className="text-red-500">*</span></Label>
              <Input
                name="apellido"
                required
                defaultValue={usuario.apellido}
                className="border-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">DNI</Label>
              <Input
                name="dni"
                defaultValue={usuario.dni ?? ""}
                placeholder="ej. 30123456"
                className="border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Teléfono</Label>
              <Input
                name="telefono"
                defaultValue={usuario.telefono ?? ""}
                placeholder="ej. 2291 555 0123"
                className="border-border"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Rol <span className="text-red-500">*</span></Label>
            <Select name="rol" required defaultValue={usuario.rol}>
              <SelectTrigger className="border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES_ASIGNABLES.map((r) => (
                  <SelectItem key={r} value={r}>{ROL_LABELS[r]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
