"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { guardarNota } from "@/lib/actions/calificaciones"
import type { Materia } from "@/lib/queries/academico"
import { AlumnoLink } from "@/components/academico/alumno-link"

const CAMPO_LABEL: Record<string, string> = { fct: "FCT", fte: "FTE", pp: "PP" }
const CAMPO_STYLE: Record<string, string> = {
  fct: "bg-info-muted text-info",
  fte: "bg-success-muted text-success",
  pp:  "bg-warning-muted text-warning",
}

export function notaStyle(nota: number | null | undefined): string {
  if (nota == null) return "bg-muted text-muted-foreground"
  if (nota >= 7)  return "bg-success-muted font-semibold text-success"
  if (nota >= 5)  return "bg-warning-muted text-warning font-semibold"
  return "bg-danger-muted text-danger font-semibold"
}

export const fmt = (v: number | null) => (v == null ? "" : Number.isInteger(v) ? v.toString() : v.toFixed(2).replace(/\.?0+$/, "").replace(".", ","))

/** Mueve el foco a la celda de la fila de arriba/abajo, misma columna. */
function moverVertical(el: HTMLInputElement, delta: number) {
  const fila = Number(el.dataset.fila), col = el.dataset.col
  const destino = document.querySelector<HTMLInputElement>(`input[data-nota][data-fila="${fila + delta}"][data-col="${col}"]`)
  destino?.focus()
}

/**
 * Celda de nota siempre editable (planilla): se recorre con Tab (siguiente
 * materia), Enter o ↓ (alumno de abajo), ↑ (arriba). Al entrar se selecciona
 * el valor, así se tipea encima. Guarda al salir de la celda si cambió.
 */
export function NotaCell({ value, onSave, disabled, fila, col, previa, previaLabel }: {
  value: number | null
  onSave: (nota: number | null) => void
  disabled: boolean
  fila: number
  col: number
  /** Nota del cuatrimestre anterior, para tenerla a la vista al cargar. */
  previa?: number | null
  previaLabel?: string
}) {
  const [draft, setDraft] = useState(fmt(value))
  const [error, setError] = useState(false)

  const conPrevia = (el: React.ReactNode) => previa === undefined ? el : (
    <span className="inline-flex flex-col items-center gap-0.5">
      {el}
      <span className={`text-[10px] leading-none tabular ${previa != null && previa < 7 ? "font-bold text-danger" : "text-muted-foreground"}`} title={previaLabel}>
        {previaLabel ?? "ant."} {previa != null ? fmt(previa) : "—"}
      </span>
    </span>
  )

  if (disabled) {
    return conPrevia(
      <span className={`inline-flex h-8 w-12 items-center justify-center rounded text-xs ${notaStyle(value)}`}>
        {value != null ? fmt(value) : "·"}
      </span>
    )
  }

  const commit = () => {
    const t = draft.trim()
    if (t === fmt(value)) { setError(false); return }
    if (t === "") { setError(false); onSave(null); return }
    const n = parseFloat(t.replace(",", "."))
    if (isNaN(n) || n < 1 || n > 10) { setError(true); return }
    const r = Math.round(n * 4) / 4
    setError(false)
    setDraft(fmt(r))
    onSave(r)
  }

  const actual = draft.trim() === "" ? null : parseFloat(draft.replace(",", "."))
  return conPrevia(
    <input
      data-nota
      data-fila={fila}
      data-col={col}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label="Nota"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); commit(); moverVertical(e.currentTarget, e.shiftKey ? -1 : 1) }
        else if (e.key === "ArrowUp") { e.preventDefault(); commit(); moverVertical(e.currentTarget, -1) }
        else if (e.key === "Escape") { setDraft(fmt(value)); setError(false); e.currentTarget.blur() }
      }}
      placeholder="·"
      className={`h-8 w-12 rounded border text-center text-xs outline-none transition-colors focus:border-primary focus:bg-card focus:ring-2 focus:ring-primary/30 ${error ? "border-danger bg-danger-muted text-danger" : `border-transparent ${notaStyle(Number.isFinite(actual) ? actual : null)}`}`}
    />
  )
}

interface Props {
  alumnos: { id: string; nombre: string; apellido: string }[]
  materias: Materia[]
  calificacionesIniciales: { alumno_id: string; materia_id: string; nota: number | null }[]
  cursoId: string
  cicloId: string
  periodoId: string
  puedeEditar: boolean
  /** Notas del cuatrimestre anterior (alumno__materia), se muestran chiquitas debajo. */
  previas?: Record<string, number | null>
  previaLabel?: string
}

export function CalificacionesGrid({
  alumnos, materias, calificacionesIniciales, cursoId, cicloId, periodoId, puedeEditar, previas, previaLabel,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [notas, setNotas] = useState<Record<string, number | null>>(() => {
    const map: Record<string, number | null> = {}
    for (const c of calificacionesIniciales) {
      map[`${c.alumno_id}__${c.materia_id}`] = c.nota
    }
    return map
  })

  const handleSave = (alumnoId: string, materiaId: string, nota: number | null) => {
    const key = `${alumnoId}__${materiaId}`
    setNotas((prev) => ({ ...prev, [key]: nota }))
    startTransition(async () => {
      const r = await guardarNota(cursoId, cicloId, alumnoId, materiaId, periodoId, nota)
      if (r?.error) toast.error(r.error)
    })
  }

  if (alumnos.length === 0) {
    return (
      <div className="py-12 text-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">No hay alumnos inscriptos en este curso.</p>
      </div>
    )
  }

  if (materias.length === 0) {
    return (
      <div className="py-12 text-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">No hay materias registradas para este año.</p>
        <p className="text-xs text-muted-foreground mt-1">Cargalas en Configuración → Materias.</p>
      </div>
    )
  }

  // Per-alumno stats for the row header
  const getStats = (alumnoId: string) => {
    const alumnoNotas = materias.map((m) => notas[`${alumnoId}__${m.id}`] ?? null).filter((n) => n != null) as number[]
    const aprobadas = alumnoNotas.filter((n) => n >= 7).length
    const desaprobadas = alumnoNotas.filter((n) => n < 7).length
    const prom = alumnoNotas.length > 0 ? alumnoNotas.reduce((s, n) => s + n, 0) / alumnoNotas.length : null
    return { aprobadas, desaprobadas, prom }
  }

  return (
    <div className="space-y-2">
      {/* Altura reservada: el indicador solo cambia opacidad, no desplaza la tabla. */}
      <div className="h-5 flex items-center">
        <span className={`text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded transition-opacity ${isPending ? "opacity-100" : "opacity-0"}`}>
          Guardando…
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-background">
              <th className="sticky left-0 z-20 min-w-[200px] border-r border-b border-border bg-muted px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Alumno/a
              </th>
              {materias.map((m) => (
                <th key={m.id} className="text-center text-xs font-medium px-1 py-2 border-b border-border min-w-[80px] max-w-[100px]">
                  {m.campo && CAMPO_LABEL[m.campo] && (
                    <span className={`block text-[9px] px-1 py-0.5 rounded mb-0.5 font-semibold mx-auto w-fit ${CAMPO_STYLE[m.campo]}`}>
                      {CAMPO_LABEL[m.campo]}
                    </span>
                  )}
                  <span className="text-muted-foreground leading-tight block px-1" title={m.nombre}>
                    {m.nombre.length > 14 ? m.nombre.slice(0, 13) + "…" : m.nombre}
                  </span>
                </th>
              ))}
              <th className="text-center text-xs text-muted-foreground font-medium px-3 py-2.5 border-b border-border min-w-[64px]">
                Prom.
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {alumnos.map((alumno, fila) => {
              const { aprobadas, desaprobadas, prom } = getStats(alumno.id)
              return (
                <tr key={alumno.id} className="hover:bg-background">
                  <td className="sticky left-0 z-10 border-r border-border bg-card px-4 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground whitespace-nowrap">
                        <AlumnoLink id={alumno.id} apellido={alumno.apellido} nombre={alumno.nombre} />
                      </span>
                      <div className="flex gap-1 shrink-0">
                        {desaprobadas > 0 && (
                          <span className="text-[10px] bg-danger-muted text-danger px-1.5 py-0.5 rounded font-mono">{desaprobadas}✗</span>
                        )}
                        {aprobadas > 0 && (
                          <span className="text-[10px] bg-success-muted text-success px-1.5 py-0.5 rounded font-mono">{aprobadas}✓</span>
                        )}
                      </div>
                    </div>
                  </td>
                  {materias.map((m, col) => (
                    <td key={m.id} className="px-1 py-1.5 text-center">
                      <NotaCell
                        fila={fila}
                        col={col}
                        previa={previas ? previas[`${alumno.id}__${m.id}`] ?? null : undefined}
                        previaLabel={previaLabel}
                        value={notas[`${alumno.id}__${m.id}`] ?? null}
                        onSave={(nota) => handleSave(alumno.id, m.id, nota)}
                        disabled={!puedeEditar}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-center">
                    {prom != null ? (
                      <span className={`text-xs font-mono font-semibold px-2 py-1 rounded ${notaStyle(prom)}`}>
                        {prom.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {puedeEditar && (
        <p className="text-label text-muted-foreground">
          Tab: siguiente materia · Enter o ↓: alumno de abajo · ↑: arriba · Se guarda al salir de la celda · Vacío = quitar la nota
        </p>
      )}
    </div>
  )
}
