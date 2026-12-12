"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Home, Search } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { guardarResidentes } from "@/lib/actions/alumnos"
import { cn } from "@/lib/utils"

interface Props {
  cursos: { id: string; label: string; alumnos: { id: string; nombre: string; apellido: string; residente: boolean }[] }[]
}

export function ResidentesDialog({ cursos }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [pending, startTransition] = useTransition()
  const inicial = useMemo(
    () => new Set(cursos.flatMap((c) => c.alumnos.filter((a) => a.residente).map((a) => a.id))),
    [cursos],
  )
  const [sel, setSel] = useState<Set<string>>(inicial)

  const toggle = (id: string) => setSel((prev) => {
    const n = new Set(prev)
    if (n.has(id)) n.delete(id); else n.add(id)
    return n
  })

  const cambios = cursos.flatMap((c) => c.alumnos)
    .filter((a) => sel.has(a.id) !== inicial.has(a.id))
    .map((a) => ({ id: a.id, residente: sel.has(a.id) }))

  const guardar = () => startTransition(async () => {
    const r = await guardarResidentes(cambios)
    if (r?.error) { toast.error(r.error); return }
    toast.success(`Residentes actualizados (${cambios.length} cambio${cambios.length !== 1 ? "s" : ""})`)
    setOpen(false)
    router.refresh()
  })

  const query = q.toLowerCase().trim()

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setSel(new Set(inicial)) }}>
      <DialogTrigger render={
        <Button variant="outline" size="sm" className="gap-1.5">
          <Home className="size-4" /> Marcar residentes
        </Button>
      } />
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Residentes</DialogTitle>
          <p className="text-xs text-muted-foreground">Tildá los alumnos que se quedan en la residencia. Cuentan para el comedor de la noche.</p>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alumno…"
            className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <div className="max-h-[55dvh] space-y-3 overflow-y-auto pr-1">
          {cursos.map((c) => {
            const alumnos = c.alumnos.filter((a) => !query || `${a.apellido} ${a.nombre}`.toLowerCase().includes(query))
            if (!alumnos.length) return null
            const nSel = c.alumnos.filter((a) => sel.has(a.id)).length
            return (
              <div key={c.id}>
                <p className="sticky top-0 z-10 flex justify-between bg-popover py-1 text-xs font-semibold text-foreground">
                  {c.label} <span className="font-normal text-info">{nSel} residente{nSel !== 1 ? "s" : ""}</span>
                </p>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {alumnos.map((a) => {
                    const on = sel.has(a.id)
                    return (
                      <button key={a.id} type="button" onClick={() => toggle(a.id)}
                        className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                          on ? "border-info bg-info-muted text-foreground" : "border-border hover:bg-muted")}>
                        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded border", on ? "border-info bg-info text-white" : "border-border")}>
                          {on && <Home className="size-3" />}
                        </span>
                        <span className="truncate"><b className="font-medium">{a.apellido}</b>, {a.nombre}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">{sel.size} residentes · {cambios.length} cambio{cambios.length !== 1 ? "s" : ""}</span>
          <Button onClick={guardar} disabled={pending || !cambios.length}>{pending ? "Guardando…" : "Guardar"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
