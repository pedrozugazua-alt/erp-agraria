"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { guardarNota, guardarNotaIntensificacion } from "@/lib/actions/calificaciones"
import { NotaCell, notaStyle, fmt } from "./calificaciones-grid"
import { cn } from "@/lib/utils"

type Instancia = "diciembre" | "febrero"
const INSTANCIAS: { id: Instancia; label: string }[] = [
  { id: "diciembre", label: "Intensif. dic." },
  { id: "febrero", label: "Intensif. feb." },
]

/**
 * Planilla de UNA materia: los cuatrimestres uno al lado del otro (así se ve la
 * nota anterior al cargar la nueva), el promedio y, para quien no llega a 7, la
 * nota de intensificación de diciembre y febrero. Todo editable con teclado:
 * Tab al costado, Enter o ↓ abajo.
 */
export function MateriaPlanilla({ alumnos, periodos, notasIniciales, intensifIniciales, cursoId, cicloId, materiaId, puedeEditar }: {
  alumnos: { id: string; nombre: string; apellido: string }[]
  /** editable: el cuatrimestre está abierto para este usuario. */
  periodos: { id: string; nombre: string; editable: boolean }[]
  notasIniciales: Record<string, number | null>   // alumno__periodo
  intensifIniciales: Record<string, number | null> // alumno__instancia
  cursoId: string
  cicloId: string
  materiaId: string
  puedeEditar: boolean
}) {
  const [notas, setNotas] = useState(notasIniciales)
  const [intensif, setIntensif] = useState(intensifIniciales)
  const [pending, start] = useTransition()

  const guardarCuatri = (alumnoId: string, periodoId: string, nota: number | null) => {
    setNotas((p) => ({ ...p, [`${alumnoId}__${periodoId}`]: nota }))
    start(async () => {
      const r = await guardarNota(cursoId, cicloId, alumnoId, materiaId, periodoId, nota)
      if (r?.error) toast.error(r.error)
    })
  }
  const guardarIntensif = (alumnoId: string, instancia: Instancia, nota: number | null) => {
    setIntensif((p) => ({ ...p, [`${alumnoId}__${instancia}`]: nota }))
    start(async () => {
      const r = await guardarNotaIntensificacion({ cicloId, cursoId, alumnoId, materiaId, instancia, nota })
      if (r?.error) toast.error(r.error)
    })
  }

  if (alumnos.length === 0) return <p className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">No hay alumnos inscriptos en este curso.</p>

  return (
    <div className="space-y-2">
      <div className="flex h-5 items-center">
        <span className={cn("rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground transition-opacity", pending ? "opacity-100" : "opacity-0")}>Guardando…</span>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <th className="sticky left-0 z-20 min-w-[200px] border-b border-r border-border bg-muted px-4 py-2.5 text-left">Alumno/a</th>
              {periodos.map((p) => <th key={p.id} className="min-w-[80px] border-b border-border px-2 py-2.5 text-center">{p.nombre}{!p.editable && <span className="block text-[9px] font-semibold normal-case tracking-normal">cerrado</span>}</th>)}
              <th className="min-w-[72px] border-b border-border px-2 py-2.5 text-center">Promedio</th>
              {INSTANCIAS.map((i) => <th key={i.id} className="min-w-[84px] border-b border-border px-2 py-2.5 text-center">{i.label}</th>)}
              <th className="min-w-[120px] border-b border-border px-3 py-2.5 text-left">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {alumnos.map((a, fila) => {
              const cuatris = periodos.map((p) => notas[`${a.id}__${p.id}`] ?? null)
              const conNota = cuatris.filter((n): n is number => n != null)
              const prom = conNota.length ? conNota.reduce((s, n) => s + n, 0) / conNota.length : null
              const dic = intensif[`${a.id}__diciembre`] ?? null
              const feb = intensif[`${a.id}__febrero`] ?? null
              const intensifica = prom != null && prom < 7
              const estado = prom == null ? { t: "Sin notas", c: "text-muted-foreground" }
                : !intensifica ? { t: "Aprobada", c: "text-success" }
                : dic != null && dic >= 7 ? { t: "Aprobó en diciembre", c: "text-success" }
                : feb != null && feb >= 7 ? { t: "Aprobó en febrero", c: "text-success" }
                : { t: dic != null || feb != null ? "Sigue intensificando" : "Intensifica", c: "font-bold text-danger" }
              return (
                <tr key={a.id} className="hover:bg-muted/30">
                  <td className="sticky left-0 z-10 whitespace-nowrap border-r border-border bg-card px-4 py-2 text-xs font-semibold text-foreground">{a.apellido}, {a.nombre}</td>
                  {periodos.map((p, col) => (
                    <td key={p.id} className="px-2 py-1.5 text-center">
                      <NotaCell value={notas[`${a.id}__${p.id}`] ?? null} disabled={!p.editable} fila={fila} col={col}
                        onSave={(n) => guardarCuatri(a.id, p.id, n)} />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-center">
                    {prom != null ? <span className={cn("rounded px-2 py-1 text-xs font-bold tabular", notaStyle(prom))}>{fmt(Math.round(prom * 100) / 100)}</span> : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  {INSTANCIAS.map((inst, k) => {
                    const v = intensif[`${a.id}__${inst.id}`] ?? null
                    return (
                      <td key={inst.id} className="px-2 py-1.5 text-center">
                        {intensifica || v != null
                          ? <NotaCell value={v} disabled={!puedeEditar} fila={fila} col={periodos.length + k} onSave={(n) => guardarIntensif(a.id, inst.id, n)} />
                          : <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                    )
                  })}
                  <td className={cn("whitespace-nowrap px-3 py-1.5 text-xs", estado.c)}>{estado.t}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-muted-foreground">
        Tab: al costado · Enter o ↓: alumno de abajo · Se guarda al salir de la celda · La intensificación aparece para quien tiene promedio menor a 7 · Con 7 o más en la intensificación, aprueba.
      </p>
    </div>
  )
}
