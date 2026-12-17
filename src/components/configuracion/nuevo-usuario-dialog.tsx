"use client"

import { useActionState, useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { UserPlus } from "lucide-react"
import { crearUsuarioConRol } from "@/lib/actions/configuracion"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { ROL_LABELS, ROLES_ASIGNABLES } from "@/lib/nav"

export function NuevoUsuarioDialog({ soloDocente = false, sinBoton = false, onCerrar }: { soloDocente?: boolean; sinBoton?: boolean; onCerrar?: () => void } = {}) {
  const [result, action, pending] = useActionState(crearUsuarioConRol, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Usuario creado correctamente")
  // Abierto desde el menú "Agregar usuario": se abre solo y avisa al cerrarse
  useEffect(() => { if (sinBoton) setOpen(true) }, [sinBoton, setOpen])
  const abierto = useRef(false)
  useEffect(() => { if (open) abierto.current = true; else if (abierto.current) onCerrar?.() }, [open, onCerrar])
  const [showPassword, setShowPassword] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!sinBoton && <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <UserPlus className="w-4 h-4" /> Crear usuario
        </Button>
      } />}
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Crear nuevo usuario</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          Crea una cuenta nueva y le asigna un rol en esta escuela.
        </p>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Nombre <span className="text-red-500">*</span></Label>
              <Input name="nombre" required placeholder="María" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Apellido <span className="text-red-500">*</span></Label>
              <Input name="apellido" required placeholder="González" className="border-border" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">DNI</Label>
              <Input name="dni" placeholder="ej. 30123456" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Teléfono</Label>
              <Input name="telefono" placeholder="ej. 2291 555 0123" className="border-border" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Email <span className="text-red-500">*</span></Label>
            <Input name="email" type="email" required placeholder="usuario@escuela.edu.ar" className="border-border" />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Contraseña inicial <span className="text-red-500">*</span></Label>
            <div className="relative">
              <Input
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="Mín. 6 caracteres"
                className="border-border pr-16"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
              >
                {showPassword ? "Ocultar" : "Ver"}
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground">El usuario puede cambiarla después de iniciar sesión.</p>
          </div>

          {soloDocente ? <input type="hidden" name="rol" value="docente" /> : <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Rol <span className="text-red-500">*</span></Label>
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
          </div>}

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Creando..." : "Crear usuario"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
