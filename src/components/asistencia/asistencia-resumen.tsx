import Link from "next/link"
import { ArrowRight, Users, CalendarX, AlertTriangle, Siren } from "lucide-react"
import { StatCard, StatGrid } from "@/components/ui/stat-card"
import { StatusChip } from "@/components/ui/status-chip"
import type { ResumenAsistenciaCurso } from "@/lib/queries/inasistencias-mensuales"
import { cn } from "@/lib/utils"

interface CursoMin { id: string; anio_cursada: number; division: string }
const nombreCurso = (c: CursoMin) => (c.division === "Única" ? `${c.anio_cursada}°` : `${c.anio_cursada}° ${c.division}ª`)
const MESES = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
const pctTxt = (p: number | null) => (p == null ? "—" : `${Math.round(p * 100)}%`)
const tono = (p: number | null) => (p == null ? "text-muted-foreground" : p >= 0.2 ? "text-danger" : p >= 0.12 ? "text-warning" : "text-success")

/** Panorama de concurrencia por curso: se ve antes de elegir uno. */
export function AsistenciaResumen({ cursos, resumen }: { cursos: CursoMin[]; resumen: Record<string, ResumenAsistenciaCurso> }) {
  const filas = cursos.map((c) => ({ c, r: resumen[c.id] }))
  const alumnos = filas.reduce((s, f) => s + (f.r?.alumnos ?? 0), 0)
  const alerta = filas.reduce((s, f) => s + (f.r?.alerta ?? 0), 0)
  const critico = filas.reduce((s, f) => s + (f.r?.critico ?? 0), 0)
  const conPct = filas.filter((f) => f.r?.pct != null)
  const pctInst = conPct.length ? conPct.reduce((s, f) => s + f.r!.pct! * f.r!.alumnos, 0) / Math.max(1, conPct.reduce((s, f) => s + f.r!.alumnos, 0)) : null

  return (
    <div className="space-y-5">
      <StatGrid>
        <StatCard label="Alumnos" value={alumnos} icon={Users} />
        <StatCard label="Ausentismo institucional" value={pctTxt(pctInst)} icon={CalendarX} tono={pctInst != null && pctInst >= 0.15 ? "atencion" : "exito"} sub="faltas sobre días hábiles" />
        <StatCard label="En alerta" value={alerta} icon={AlertTriangle} tono="atencion" sub="15 a 24 faltas (1er C)" />
        <StatCard label="Críticos" value={critico} icon={Siren} tono="riesgo" sub="25 faltas o más (1er C)" />
      </StatGrid>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-foreground">Elegí un curso</h3>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
          {filas.map(({ c, r }) => {
            const meses = Object.keys(r?.porMes ?? {}).map(Number).sort((a, b) => a - b)
            const max = Math.max(0.3, ...meses.map((m) => r!.porMes[m]))
            return (
              <Link
                key={c.id}
                href={`/asistencia?cursoId=${c.id}${meses.length ? "&tab=mensual" : ""}`}
                className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-2xl font-bold leading-none text-foreground">{nombreCurso(c)}</p>
                    <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3" /> {r?.alumnos ?? 0} alumnos</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-mono text-2xl font-semibold leading-none tabular-nums", tono(r?.pct ?? null))}>{pctTxt(r?.pct ?? null)}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">ausentismo</p>
                  </div>
                </div>

                {meses.length > 0 ? (
                  <div className="flex h-12 items-end gap-1.5">
                    {meses.map((m) => {
                      const p = r!.porMes[m]
                      return (
                        <div key={m} className="flex flex-1 flex-col items-center gap-0.5" title={`${pctTxt(p)}`}>
                          <div
                            className={cn("w-full rounded-sm", p >= 0.2 ? "bg-danger/70" : p >= 0.12 ? "bg-warning/70" : "bg-success/60")}
                            style={{ height: `${Math.max(6, (p / max) * 36)}px` }}
                          />
                          <span className="text-[9px] text-muted-foreground">{MESES[m - 1]}</span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Sin registros todavía</p>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    {(r?.critico ?? 0) > 0 && <StatusChip tono="riesgo" size="sm" dot>{r!.critico} críticos</StatusChip>}
                    {(r?.alerta ?? 0) > 0 && <StatusChip tono="atencion" size="sm" dot>{r!.alerta} alerta</StatusChip>}
                    {!r?.critico && !r?.alerta && meses.length > 0 && <StatusChip tono="exito" size="sm" dot>Regular</StatusChip>}
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
