"use client"

import { useActionState, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus, Copy, Check } from "lucide-react"
import { asignarResponsableEntorno } from "@/lib/actions/configuracion"

interface Usuario { id: string; nombre: string; apellido: string }

const ROLES = [
  { value: "jefe_area", label: "Jefe/a de Área" },
  { value: "maestro_seccion", label: "Maestro/a de Sección" },
  { value: "auxiliar_campo", label: "Auxiliar de Campo" },
  { value: "docente", label: "Docente" },
] as const

function generarPass() {
  return `Eaby-${Math.random().toString(36).slice(2, 7)}`
}

export function AsignarResponsableDialog({ entornoId, usuarios, compacto = false }: { entornoId: string; usuarios: Usuario[]; compacto?: boolean }) {
  const [open, setOpen] = useState(false)
  const [modo, setModo] = useState<"existente" | "nueva">(usuarios.length > 0 ? "existente" : "nueva")
  const [result, action, pending] = useActionState(asignarResponsableEntorno, null)
  const [sugerida] = useState(generarPass)
  const [copiado, setCopiado] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={compacto ? (
        <button type="button" title="Agregar otro responsable" aria-label="Agregar otro responsable"
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-primary/50 text-primary hover:bg-primary/10">
          <Plus className="size-3.5" />
        </button>
      ) : (
        <button type="button"
          className="flex items-center gap-2 text-[12px] text-muted-foreground hover:text-foreground rounded-lg border border-dashed border-primary/40 px-2.5 py-1.5 transition-colors w-full">
          <span className="w-[26px] h-[26px] rounded-full border border-dashed border-primary/40 flex items-center justify-center shrink-0">
            <Plus className="w-3.5 h-3.5" />
          </span>
          Asignar responsable
        </button>
      )} />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Asignar responsable</DialogTitle>
        </DialogHeader>

        {result?.ok ? (
          <div className="space-y-3 mt-1">
            <p className="text-sm text-success bg-muted border border-border rounded px-3 py-2">
              ✓ Responsable asignado.{result.password ? " Credencial de acceso:" : ""}
            </p>
            {result.password && (
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm font-mono bg-card border border-border rounded px-3 py-2 select-all">{result.password}</code>
                <Button type="button" variant="outline" size="sm" className="border-border"
                  onClick={() => { navigator.clipboard?.writeText(result.password!); setCopiado(true); setTimeout(() => setCopiado(false), 1500) }}>
                  {copiado ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            )}
            <div className="flex justify-end">
              <Button type="button" variant="outline" className="border-border" onClick={() => setOpen(false)}>Cerrar</Button>
            </div>
          </div>
        ) : (
          <form action={action} className="space-y-4 mt-1">
            <input type="hidden" name="entorno_id" value={entornoId} />
            <input type="hidden" name="modo" value={modo} />

            {/* Toggle existente / nueva */}
            <div className="flex rounded-lg border border-border overflow-hidden text-xs">
              <button type="button" onClick={() => setModo("existente")} disabled={usuarios.length === 0}
                className={`flex-1 py-2 transition-colors ${modo === "existente" ? "bg-foreground text-white font-medium" : "text-muted-foreground hover:bg-card disabled:opacity-40"}`}>
                Persona existente
              </button>
              <button type="button" onClick={() => setModo("nueva")}
                className={`flex-1 py-2 transition-colors ${modo === "nueva" ? "bg-foreground text-white font-medium" : "text-muted-foreground hover:bg-card"}`}>
                Nueva persona
              </button>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Rol <span className="text-red-500">*</span></Label>
              <select name="rol" required defaultValue="auxiliar_campo"
                className="w-full rounded border border-border bg-card px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>

            {modo === "existente" ? (
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Persona <span className="text-red-500">*</span></Label>
                <select name="user_id" required
                  className="w-full rounded border border-border bg-card px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                  <option value="">— Elegí una persona —</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.apellido}, {u.nombre}</option>)}
                </select>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-foreground">Nombre <span className="text-red-500">*</span></Label>
                    <Input name="nombre" required className="border-border" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-foreground">Apellido <span className="text-red-500">*</span></Label>
                    <Input name="apellido" required className="border-border" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Email (para login) <span className="text-red-500">*</span></Label>
                  <Input name="email" type="email" required placeholder="nombre@escuela.local" className="border-border" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Contraseña</Label>
                  <Input name="password" defaultValue={sugerida} minLength={6} className="border-border font-mono" />
                  <p className="text-[10px] text-muted-foreground">Te sugerimos una; al guardar te la mostramos para pasársela.</p>
                </div>
              </div>
            )}

            {result?.error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" className="border-border" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
                {pending ? "Asignando..." : "Asignar"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
