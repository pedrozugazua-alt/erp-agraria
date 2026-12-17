"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { StatusChip } from "@/components/ui/status-chip"
import { ExcelButton } from "@/components/export/excel-button"
import type { InasistenciaMensual } from "@/lib/queries/inasistencias-mensuales"
import { AlumnoLink } from "@/components/academico/alumno-link"
import { guardarInasistenciaMensual } from "@/lib/actions/inasistencias-mensuales"
import { cn } from "@/lib/utils"

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
// Ciclo de marzo a diciembre. 1er cuatrimestre según la planilla institucional: marzo a junio; julio abre el 2°.
const MESES_CICLO = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const C1 = [3, 4, 5, 6]
const C2 = [7, 8, 9, 10, 11, 12]

/** Semáforo de la planilla: REGULAR ≤14 · ALERTA 15–24 · CRÍTICO ≥25 faltas en el cuatrimestre. */
function semaforo(faltas: number) {
  if (faltas >= 25) return { tono: "riesgo" as const, label: "Crítico" }
  if (faltas >= 15) return { tono: "atencion" as const, label: "Alerta" }
  return { tono: "exito" as const, label: "Regular" }
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","))

/** Celda de un mes: muestra la planilla o, si no hay, lo del registro diario (en gris). */
function CeldaMes({ valor, diario, disabled, fila, col, onSave }: {
  valor: number | null; diario: number | null; disabled: boolean; fila: number; col: number; onSave: (n: number | null) => void
}) {
  const [draft, setDraft] = useState(valor != null ? fmt(valor) : "")
  const [error, setError] = useState(false)
  if (disabled) {
    return valor != null ? <span className="font-mono text-xs tabular-nums">{fmt(valor)}</span>
      : diario != null ? <span className="font-mono text-xs italic tabular-nums text-muted-foreground" title="Del registro diario">{diario}</span>
      : <span className="text-xs text-muted-foreground">·</span>
  }
  const commit = () => {
    const t = draft.trim().replace(",", ".")
    if (t === "") { setError(false); if (valor != null) onSave(null); return }
    const n = Number(t)
    if (!Number.isFinite(n) || n < 0 || n > 31) { setError(true); return }
    setError(false)
    if (n !== valor) onSave(n)
  }
  return (
    <input inputMode="decimal" value={draft} data-fila={fila} data-col={col}
      placeholder={diario != null ? String(diario) : "·"}
      title={valor == null && diario != null ? `Del registro diario: ${diario}. Escribí para cargar el total del mes.` : undefined}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault(); commit()
          const sig = document.querySelector<HTMLInputElement>(`input[data-fila="${fila + (e.key === "ArrowUp" ? -1 : 1)}"][data-col="${col}"]`)
          sig?.focus()
        }
      }}
      className={cn("h-8 w-11 rounded border bg-card text-center font-mono text-xs tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:italic placeholder:text-muted-foreground/70",
        error ? "border-danger" : valor != null ? "border-input" : "border-transparent hover:border-input")} />
  )
}

export function InasistenciasMensuales({ alumnos, registros, diarios = {}, cursoLabel, cursoId, cicloId, anio, puedeEditar = false }: {
  alumnos: { id: string; nombre: string; apellido: string }[]
  registros: InasistenciaMensual[]
  /** "alumno|mes" → faltas del registro diario (para meses sin planilla). */
  diarios?: Record<string, { faltas: number; dias: number }>
  cursoLabel: string
  cursoId: string
  cicloId: string
  anio: number
  puedeEditar?: boolean
}) {
  const [vals, setVals] = useState<Record<string, number | null>>(() => Object.fromEntries(registros.map((r) => [`${r.alumno_id}|${r.mes}`, r.faltas])))
  const dias = Object.fromEntries(registros.map((r) => [`${r.alumno_id}|${r.mes}`, r.dias_habiles]))
  const [pending, start] = useTransition()

  const guardar = (alumnoId: string, mes: number, faltas: number | null) => {
    setVals((p) => ({ ...p, [`${alumnoId}|${mes}`]: faltas }))
    start(async () => {
      const r = await guardarInasistenciaMensual({ cursoId, cicloId, anio, alumnoId, mes, faltas })
      if (r.error) toast.error(r.error)
    })
  }

  // Valor efectivo de un mes: planilla si hay; si no, el diario
  const efectivo = (id: string, m: number) => vals[`${id}|${m}`] ?? diarios[`${id}|${m}`]?.faltas ?? null
  const jornadas = (id: string, m: number) => (vals[`${id}|${m}`] != null ? dias[`${id}|${m}`] ?? null : diarios[`${id}|${m}`]?.dias ?? null)
  const filas = alumnos.map((a) => {
    const suma = (ms: number[]) => ms.reduce((s, m) => s + (efectivo(a.id, m) ?? 0), 0)
    const totalDias = MESES_CICLO.reduce((s, m) => s + (jornadas(a.id, m) ?? 0), 0)
    const c1 = suma(C1), c2 = suma(C2), total = c1 + c2
    return { a, c1, c2, total, pct: totalDias ? total / totalDias : null, tiene: MESES_CICLO.some((m) => efectivo(a.id, m) != null) }
  })
  const conDatos = filas.filter((f) => f.tiene)
  const peor = (f: (typeof filas)[number]) => Math.max(f.c1, f.c2)
  const criticos = conDatos.filter((f) => peor(f) >= 25).length
  const alerta = conDatos.filter((f) => peor(f) >= 15 && peor(f) < 25).length
  const conPct = conDatos.filter((f) => f.pct != null)
  const prom = conPct.length ? conPct.reduce((s, f) => s + f.pct!, 0) / conPct.length : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {[
          { label: "con registro", value: conDatos.length },
          { label: "ausentismo prom.", value: prom != null ? `${Math.round(prom * 100)}%` : "—" },
          { label: "en alerta (15–24)", value: alerta },
          { label: "críticos (25+)", value: criticos },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg border border-border bg-card px-4 py-2">
            <span className="font-mono text-xl font-semibold text-foreground">{value}</span>
            <span className="ml-2 text-xs text-muted-foreground">{label}</span>
          </div>
        ))}
        <span className={cn("rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground transition-opacity", pending ? "opacity-100" : "opacity-0")}>Guardando…</span>
        <div className="ml-auto">
          <ExcelButton
            filename={`inasistencias-${cursoLabel.replace(/\W+/g, "")}`}
            headers={["Alumno/a", ...MESES_CICLO.map((m) => MESES[m - 1]), "1er C", "2do C", "Total", "% aus."]}
            rows={filas.map((f) => [
              `${f.a.apellido}, ${f.a.nombre}`,
              ...MESES_CICLO.map((m) => efectivo(f.a.id, m)),
              f.c1, f.c2, f.total, f.pct != null ? Math.round(f.pct * 100) : null,
            ])}
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-background text-xs text-muted-foreground">
              <th className="sticky left-0 z-10 border-b border-border bg-background px-4 py-2.5 text-left font-medium">Alumno/a</th>
              {MESES_CICLO.map((m) => (
                <th key={m} className={cn("border-b border-border px-1 py-2.5 text-center font-medium", m === 7 && "border-l")}>{MESES[m - 1]}</th>
              ))}
              <th className="border-b border-l border-border px-2 py-2.5 text-center font-medium">1er C</th>
              <th className="border-b border-border px-2 py-2.5 text-center font-medium">2do C</th>
              <th className="border-b border-border px-2 py-2.5 text-center font-medium">Total</th>
              <th className="border-b border-border px-2 py-2.5 text-center font-medium">% aus.</th>
              <th className="border-b border-border px-3 py-2.5 text-center font-medium">Semáforo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filas.map((f, fila) => {
              const s = semaforo(peor(f))
              return (
                <tr key={f.a.id} className="hover:bg-background">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-card px-4 py-1.5 text-xs font-medium text-foreground"><AlumnoLink id={f.a.id} apellido={f.a.apellido} nombre={f.a.nombre} /></td>
                  {MESES_CICLO.map((m, col) => (
                    <td key={m} className={cn("px-1 py-1 text-center", m === 7 && "border-l border-border")}>
                      <CeldaMes valor={vals[`${f.a.id}|${m}`] ?? null} diario={diarios[`${f.a.id}|${m}`]?.faltas ?? null}
                        disabled={!puedeEditar} fila={fila} col={col} onSave={(n) => guardar(f.a.id, m, n)} />
                    </td>
                  ))}
                  <td className="border-l border-border px-2 py-1.5 text-center font-mono text-xs font-semibold tabular-nums">{f.tiene ? fmt(f.c1) : "—"}</td>
                  <td className="px-2 py-1.5 text-center font-mono text-xs font-semibold tabular-nums">{f.tiene ? fmt(f.c2) : "—"}</td>
                  <td className="px-2 py-1.5 text-center font-mono text-xs tabular-nums">{f.tiene ? fmt(f.total) : "—"}</td>
                  <td className="px-2 py-1.5 text-center font-mono text-xs tabular-nums text-muted-foreground">{f.pct != null ? `${Math.round(f.pct * 100)}%` : "—"}</td>
                  <td className="px-3 py-1.5 text-center">
                    {f.tiene ? <StatusChip tono={s.tono} size="sm" dot>{s.label}</StatusChip> : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-muted-foreground">
        Faltas por mes. {puedeEditar && "Tocá un mes y escribí el total (Tab: al costado · Enter: abajo). "}
        En <i>gris</i>: lo que dice el registro diario cuando el mes no tiene total cargado; si escribís un número, manda ese; si lo borrás, vuelve el diario.
        Semáforo sobre el peor cuatrimestre (1er C mar–jun · 2do C jul–dic): regular ≤14 · alerta 15–24 · crítico ≥25.
      </p>
    </div>
  )
}
