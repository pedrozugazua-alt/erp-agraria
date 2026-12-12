"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sprout, Check } from "lucide-react"
import { asignarEntornosUsuario } from "@/lib/actions/asignaciones-entornos"

interface Entorno { id: string; nombre: string; tipo: string }

export function AsignarEntornosDialog({
  usuario, entornos, asignados,
}: {
  usuario: { id: string; nombre: string; apellido: string }
  entornos: Entorno[]
  asignados: string[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<Set<string>>(new Set(asignados))
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle(id: string) {
    setSel((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  function guardar() {
    setError(null)
    start(async () => {
      const res = await asignarEntornosUsuario(usuario.id, [...sel])
      if (res?.error) { setError(res.error); return }
      router.refresh()
      setOpen(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setSel(new Set(asignados)) }}>
      <DialogTrigger render={
        <button type="button"
          className="text-xs text-muted-foreground hover:text-primary hover:bg-success-muted px-2 py-1 rounded transition-colors flex items-center gap-1">
          <Sprout className="w-3 h-3" />
          {asignados.length > 0 ? `${asignados.length} entorno${asignados.length !== 1 ? "s" : ""}` : "Entornos"}
        </button>
      } />
      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Entornos de {usuario.nombre} {usuario.apellido}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            Marcá los entornos que puede ver y cargar. Si no marcás ninguno, ve todos.
          </p>
        </DialogHeader>

        <div className="space-y-1.5 mt-2 max-h-[50vh] overflow-y-auto">
          {entornos.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No hay entornos en la escuela.</p>
          ) : entornos.map((e) => {
            const activo = sel.has(e.id)
            return (
              <button key={e.id} type="button" onClick={() => toggle(e.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors ${
                  activo ? "border-primary bg-success-muted" : "border-border hover:bg-card"}`}>
                <span className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${activo ? "bg-primary" : "border border-border bg-card"}`}>
                  {activo && <Check className="w-3.5 h-3.5 text-white" />}
                </span>
                <span className="text-sm text-foreground">{e.nombre}</span>
              </button>
            )
          })}
        </div>

        {error && <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200 mt-2">{error}</p>}

        <div className="flex justify-end gap-2 pt-3">
          <button type="button" onClick={() => setOpen(false)}
            className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground">Cancelar</button>
          <button type="button" onClick={guardar} disabled={pending}
            className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
