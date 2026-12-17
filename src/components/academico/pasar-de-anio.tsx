"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { pasarDeAnio, type DecisionPromocion } from "@/lib/actions/alumno-movimientos"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { cn } from "@/lib/utils"
import { AlumnoLink } from "@/components/academico/alumno-link"

const MARCA_A_DECISION: Record<string, DecisionPromocion> = { promovido: "pasa", repite: "repite", egresado: "egresa", no_sigue: "no_sigue" }

export function PasarDeAnio({ cursoId, anio, division, alumnos }: {
  cursoId: string; anio: number; division: string
  alumnos: { id: string; nombre: string; apellido: string; marca: string | null }[]
}) {
  const ultimo = anio >= 7
  const opciones: { id: DecisionPromocion; label: string }[] = [
    ...(ultimo ? [{ id: "egresa" as const, label: "Egresa" }] : [{ id: "pasa" as const, label: `Pasa a ${anio + 1}°` }]),
    { id: "repite", label: `Repite ${anio}°` },
    { id: "no_sigue", label: "No sigue" },
  ]
  const yaHecho = alumnos.some((a) => a.marca && MARCA_A_DECISION[a.marca])
  const [dec, setDec] = useState<Record<string, DecisionPromocion>>(() => Object.fromEntries(alumnos.map((a) => [a.id, MARCA_A_DECISION[a.marca ?? ""] ?? (ultimo ? "egresa" : "pasa")])))
  const [pending, start] = useTransition()
  const router = useRouter()
  const cuenta = (d: DecisionPromocion) => alumnos.filter((a) => dec[a.id] === d).length

  const guardar = () => {
    const resumen = opciones.map((o) => `${o.label}: ${cuenta(o.id)}`).join(" · ")
    if (!confirm(`${anio}° ${division} → ${resumen}\n\n¿Confirmás?`)) return
    start(async () => {
      const r = await pasarDeAnio({ cursoOrigenId: cursoId, decisiones: alumnos.map((a) => ({ alumnoId: a.id, decision: dec[a.id] })) })
      if (r?.error) { toast.error(r.error); return }
      toast.success(`Listo: ${r?.inscriptos ?? 0} inscriptos en el ciclo siguiente`)
      router.refresh()
    })
  }

  if (!alumnos.length) return <p className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">No hay alumnos activos en este curso.</p>
  return (
    <div className="space-y-3">
      {yaHecho && <p className="rounded-xl bg-success-muted px-4 py-2.5 text-sm text-success">Este curso ya se pasó de año. Podés corregir y volver a guardar: se reemplaza lo anterior.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Marcar a todos:</span>
        {opciones.map((o) => (
          <button key={o.id} type="button" onClick={() => setDec(Object.fromEntries(alumnos.map((a) => [a.id, o.id])))} className="h-8 rounded-full border border-border bg-card px-3 text-xs font-semibold hover:border-primary/50">{o.label}</button>
        ))}
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {alumnos.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-sm font-semibold text-foreground"><AlumnoLink id={a.id} apellido={a.apellido} nombre={a.nombre} /></span>
            <div role="group" aria-label={`Qué pasa con ${a.apellido}`} className="flex rounded-[10px] bg-muted p-[3px]">
              {opciones.map((o) => (
                <button key={o.id} type="button" aria-pressed={dec[a.id] === o.id} onClick={() => setDec((p) => ({ ...p, [a.id]: o.id }))}
                  className={cn("h-8 rounded-lg px-3 text-xs", dec[a.id] === o.id
                    ? cn("bg-card font-bold shadow-sm", o.id === "repite" ? "text-warning" : o.id === "no_sigue" ? "text-danger" : "text-success")
                    : "text-muted-foreground hover:text-foreground")}>
                  {o.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{opciones.map((o) => `${o.label}: ${cuenta(o.id)}`).join(" · ")}</p>
        <button type="button" disabled={pending} onClick={guardar} className={BOTON_PRINCIPAL}>{pending ? "Guardando…" : "Guardar"}</button>
      </div>
    </div>
  )
}
