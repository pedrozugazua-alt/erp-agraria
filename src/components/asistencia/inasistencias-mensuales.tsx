import { StatusChip } from "@/components/ui/status-chip"
import { ExcelButton } from "@/components/export/excel-button"
import type { InasistenciaMensual } from "@/lib/queries/inasistencias-mensuales"
import { AlumnoLink } from "@/components/academico/alumno-link"

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
// 1er cuatrimestre según la planilla institucional: marzo a junio; julio abre el 2°.
const C1 = [3, 4, 5, 6]

/** Semáforo de la planilla: REGULAR ≤14 · ALERTA 15–24 · CRÍTICO ≥25 faltas en el cuatrimestre. */
function semaforo(faltas: number) {
  if (faltas >= 25) return { tono: "riesgo" as const, label: "Crítico" }
  if (faltas >= 15) return { tono: "atencion" as const, label: "Alerta" }
  return { tono: "exito" as const, label: "Regular" }
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","))

export function InasistenciasMensuales({
  alumnos,
  registros,
  cursoLabel,
}: {
  alumnos: { id: string; nombre: string; apellido: string }[]
  registros: InasistenciaMensual[]
  cursoLabel: string
}) {
  if (!registros.length) {
    return (
      <div className="rounded-lg border border-border bg-card py-12 text-center">
        <p className="text-sm text-muted-foreground">Sin inasistencias mensuales cargadas para este curso.</p>
      </div>
    )
  }

  const meses = [...new Set(registros.map((r) => r.mes))].sort((a, b) => a - b)
  const map = new Map(registros.map((r) => [`${r.alumno_id}|${r.mes}`, r]))
  const filas = alumnos.map((a) => {
    const porMes = meses.map((m) => map.get(`${a.id}|${m}`) ?? null)
    const c1 = C1.reduce((s, m) => s + (map.get(`${a.id}|${m}`)?.faltas ?? 0), 0)
    const diasC1 = C1.reduce((s, m) => s + (map.get(`${a.id}|${m}`)?.dias_habiles ?? 0), 0)
    const total = porMes.reduce((s, r) => s + (r?.faltas ?? 0), 0)
    const dias = porMes.reduce((s, r) => s + (r?.dias_habiles ?? 0), 0)
    return { a, porMes, c1, pctC1: diasC1 ? c1 / diasC1 : null, total, pct: dias ? total / dias : null, tiene: porMes.some(Boolean) }
  })
  const conDatos = filas.filter((f) => f.tiene)
  const criticos = conDatos.filter((f) => f.c1 >= 25).length
  const alerta = conDatos.filter((f) => f.c1 >= 15 && f.c1 < 25).length
  const prom = conDatos.length ? conDatos.reduce((s, f) => s + (f.pct ?? 0), 0) / conDatos.length : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {[
          { label: "con registro", value: conDatos.length },
          { label: "ausentismo prom.", value: `${Math.round(prom * 100)}%` },
          { label: "en alerta (15–24)", value: alerta },
          { label: "críticos (25+)", value: criticos },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg border border-border bg-card px-4 py-2">
            <span className="font-mono text-xl font-semibold text-foreground">{value}</span>
            <span className="ml-2 text-xs text-muted-foreground">{label}</span>
          </div>
        ))}
        <div className="ml-auto">
          <ExcelButton
            filename={`inasistencias-${cursoLabel.replace(/\W+/g, "")}`}
            headers={["Alumno/a", ...meses.map((m) => MESES[m - 1]), "1er cuatrim.", "% aus. 1er C", "Total", "% aus."]}
            rows={filas.map((f) => [
              `${f.a.apellido}, ${f.a.nombre}`,
              ...f.porMes.map((r) => r?.faltas ?? null),
              f.c1, f.pctC1 != null ? Math.round(f.pctC1 * 100) : null,
              f.total, f.pct != null ? Math.round(f.pct * 100) : null,
            ])}
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-background text-xs text-muted-foreground">
              <th className="border-b border-border px-4 py-2.5 text-left font-medium">Alumno/a</th>
              {meses.map((m) => (
                <th key={m} className="border-b border-border px-2 py-2.5 text-center font-medium">{MESES[m - 1]}</th>
              ))}
              <th className="border-b border-border px-3 py-2.5 text-center font-medium">1er C</th>
              <th className="border-b border-border px-3 py-2.5 text-center font-medium">% aus.</th>
              <th className="border-b border-border px-3 py-2.5 text-center font-medium">Semáforo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filas.map((f) => {
              const s = semaforo(f.c1)
              return (
                <tr key={f.a.id} className="hover:bg-background">
                  <td className="whitespace-nowrap px-4 py-2 text-xs font-medium text-foreground"><AlumnoLink id={f.a.id} apellido={f.a.apellido} nombre={f.a.nombre} /></td>
                  {f.porMes.map((r, i) => (
                    <td key={i} className="px-2 py-2 text-center font-mono text-xs tabular-nums text-muted-foreground">
                      {r ? fmt(r.faltas) : "·"}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-center font-mono text-xs font-semibold tabular-nums">{f.tiene ? fmt(f.c1) : "—"}</td>
                  <td className="px-3 py-2 text-center font-mono text-xs tabular-nums text-muted-foreground">
                    {f.pctC1 != null ? `${Math.round(f.pctC1 * 100)}%` : "—"}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {f.tiene ? <StatusChip tono={s.tono} size="sm" dot>{s.label}</StatusChip> : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-muted-foreground">
        Fuente: planilla de concurrencia (faltas por mes). Semáforo sobre el 1er cuatrimestre (mar–jun): regular ≤14 · alerta 15–24 · crítico ≥25.
      </p>
    </div>
  )
}
