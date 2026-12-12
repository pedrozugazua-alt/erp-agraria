"use client"

import { useActionState, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { KeyRound, Copy, Check } from "lucide-react"
import { resetearPassword } from "@/lib/actions/configuracion"
import type { UsuarioConRol } from "@/lib/queries/configuracion"

function generarPass() {
  return `Eaby-${Math.random().toString(36).slice(2, 7)}`
}

export function ResetPasswordDialog({ usuario }: { usuario: UsuarioConRol }) {
  const [open, setOpen] = useState(false)
  const [result, action, pending] = useActionState(resetearPassword, null)
  const [sugerida] = useState(generarPass)
  const [copiado, setCopiado] = useState(false)

  function copiar(texto: string) {
    navigator.clipboard?.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1500)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" title="Resetear contraseña"
          className="text-xs text-muted-foreground hover:text-primary transition-colors">
          <KeyRound className="w-3.5 h-3.5" />
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Resetear contraseña</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">{usuario.apellido}, {usuario.nombre}</p>

        {result?.ok ? (
          <div className="space-y-3 mt-2">
            <p className="text-sm text-success bg-muted border border-border rounded px-3 py-2">
              ✓ Contraseña actualizada. Pasásela a la persona:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-sm font-mono bg-card border border-border rounded px-3 py-2 select-all">
                {result.password}
              </code>
              <Button type="button" variant="outline" size="sm" className="border-border"
                onClick={() => copiar(result.password!)}>
                {copiado ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="outline" className="border-border" onClick={() => setOpen(false)}>Cerrar</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="space-y-4 mt-2">
            <input type="hidden" name="user_id" value={usuario.id} />
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Nueva contraseña</Label>
              <Input name="password" defaultValue={sugerida} minLength={6} required className="border-border font-mono" />
              <p className="text-[10px] text-muted-foreground">Mínimo 6 caracteres. Te sugerimos una; podés cambiarla.</p>
            </div>
            {result?.error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" className="border-border" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
                {pending ? "Guardando..." : "Guardar contraseña"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
