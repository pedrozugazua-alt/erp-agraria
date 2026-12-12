"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowDown, ArrowUp, GripVertical, ListOrdered } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { guardarOrdenMaterias } from "@/lib/actions/orden-materias"
import { cn } from "@/lib/utils"

/**
 * Ordenar las materias de un año como en la planilla de la escuela. En la compu
 * se arrastran; en el celular, con las flechas. Vale para todas las divisiones.
 */
export function OrdenMateriasDialog({ anio, materias }: { anio: number; materias: { id: string; nombre: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [lista, setLista] = useState(materias)
  const [arrastrando, setArrastrando] = useState<number | null>(null)
  const [pending, start] = useTransition()

  const mover = (de: number, a: number) => {
    if (a < 0 || a >= lista.length || de === a) return
    setLista((p) => { const n = [...p]; const [x] = n.splice(de, 1); n.splice(a, 0, x); return n })
  }
  const guardar = () => start(async () => {
    const r = await guardarOrdenMaterias(anio, lista.map((m) => m.id))
    if (r.error) { toast.error(r.error); return }
    toast.success(`Orden de ${anio}° año guardado`)
    setOpen(false)
    router.refresh()
  })

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setLista(materias) }}>
      <DialogTrigger render={<button type="button" className={BOTON_SECUNDARIO}><ListOrdered className="size-4" /> Ordenar materias</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>Orden de las materias · {anio}° año</DialogTitle></DialogHeader>
        <p className="-mt-1 text-sm text-muted-foreground">Arrastralas (o usá las flechas) hasta que queden como en tu planilla. Vale para todas las divisiones de {anio}°.</p>
        <ol className="flex flex-col gap-1.5">
          {lista.map((m, i) => (
            <li key={m.id}
              draggable
              onDragStart={() => setArrastrando(i)}
              onDragOver={(e) => { e.preventDefault(); if (arrastrando != null && arrastrando !== i) { mover(arrastrando, i); setArrastrando(i) } }}
              onDragEnd={() => setArrastrando(null)}
              className={cn("flex items-center gap-2 rounded-xl border bg-card px-2 py-1.5 transition-colors",
                arrastrando === i ? "border-primary bg-primary/5 shadow-md" : "border-border")}>
              <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />
              <span className="w-6 text-right text-xs font-bold text-muted-foreground tabular">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{m.nombre}</span>
              <button type="button" onClick={() => mover(i, i - 1)} disabled={i === 0} aria-label={`Subir ${m.nombre}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25"><ArrowUp className="size-4" /></button>
              <button type="button" onClick={() => mover(i, i + 1)} disabled={i === lista.length - 1} aria-label={`Bajar ${m.nombre}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-25"><ArrowDown className="size-4" /></button>
            </li>
          ))}
        </ol>
        <button type="button" disabled={pending} onClick={guardar} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>{pending ? "Guardando…" : "Guardar orden"}</button>
      </DialogContent>
    </Dialog>
  )
}
