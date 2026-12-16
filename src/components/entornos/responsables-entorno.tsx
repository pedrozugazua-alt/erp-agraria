"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { X } from "lucide-react"
import { quitarResponsableEntorno } from "@/lib/actions/configuracion"
import { AsignarResponsableDialog } from "./asignar-responsable-dialog"

/** Responsables de un entorno (pueden ser varios): se agregan con + y se sacan con ×. */
export function ResponsablesEntorno({ entornoId, responsables, usuarios }: {
  entornoId: string
  responsables: { id: string; nombre: string }[]
  usuarios: { id: string; nombre: string; apellido: string }[]
}) {
  const [pending, start] = useTransition()
  const router = useRouter()
  if (!responsables.length) return <span className="block max-w-[200px]"><AsignarResponsableDialog entornoId={entornoId} usuarios={usuarios} /></span>
  return (
    <span className="flex flex-wrap items-center gap-1">
      {responsables.map((r) => (
        <span key={r.id} className="inline-flex max-w-[180px] items-center gap-0.5 rounded-full bg-muted py-0.5 pl-2 pr-0.5 text-xs text-foreground">
          <span className="truncate">{r.nombre}</span>
          <button type="button" disabled={pending} aria-label={`Quitar a ${r.nombre} como responsable`} title="Quitar como responsable"
            onClick={() => {
              if (!confirm(`¿Quitar a ${r.nombre} como responsable de este entorno?`)) return
              start(async () => { const x = await quitarResponsableEntorno(r.id, entornoId); if (x.error) toast.error(x.error); else { toast.success("Responsable quitado"); router.refresh() } })
            }}
            className="rounded-full p-0.5 text-muted-foreground hover:bg-danger-muted hover:text-danger"><X className="size-3" /></button>
        </span>
      ))}
      <AsignarResponsableDialog entornoId={entornoId} usuarios={usuarios} compacto />
    </span>
  )
}
