import Link from "next/link"
import { ArrowRight, GraduationCap, Users, AlertTriangle, BookOpen } from "lucide-react"
import { StatCard, StatGrid } from "@/components/ui/stat-card"
import { StatusChip } from "@/components/ui/status-chip"
import type { ResumenCursoCalif } from "@/lib/queries/calificaciones"
import { cn } from "@/lib/utils"

interface CursoMin { id: string; anio_cursada: number; division: string }
interface PeriodoMin { id: string; nombre: string }

const nombreCurso = (c: CursoMin) => (c.division === "Única" ? `${c.anio_cursada}°` : `${c.anio_cursada}° ${c.division}ª`)

function tonoPromedio(p: number | null) {
  if (p == null) return { texto: "text-muted-foreground", chip: "neutral" as const }
  if (p >= 7.5) return { texto: "text-success", chip: "exito" as const }
  if (p >= 7) return { texto: "text-foreground", chip: "info" as const }
  if (p >= 6.5) return { texto: "text-warning", chip: "atencion" as const }
  return { texto: "text-danger", chip: "riesgo" as const }
}

/** Panorama de todos los cursos para el período: se ve antes de elegir uno. */
export function CursosResumen({
  cursos,
  resumen,
  periodos,
  periodoId,
}: {
  cursos: CursoMin[]
  resumen: Map<string, ResumenCursoCalif>
  periodos: PeriodoMin[]
  periodoId: string | undefined
}) {
  const filas = cursos.map((c) => ({ c, r: resumen.get(c.id) }))
  const totNotas = filas.reduce((s, f) => s + (f.r?.notas ?? 0), 0)
  const totDesap = filas.reduce((s, f) => s + (f.r?.desaprobadas ?? 0), 0)
  const totCriticos = filas.reduce((s, f) => s + (f.r?.criticos ?? 0), 0)
  const totAlumnos = filas.reduce((s, f) => s + (f.r?.alumnos ?? 0), 0)
  const promInst = totNotas
    ? filas.reduce((s, f) => s + (f.r?.promedio ?? 0) * (f.r?.notas ?? 0), 0) / totNotas
    : null

  return (
    <div className="space-y-5">
      {periodos.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-0.5 w-fit">
          {periodos.map((p) => (
            <Link
              key={p.id}
              href={`/calificaciones?periodoId=${p.id}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                p.id === periodoId ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.nombre}
            </Link>
          ))}
        </div>
      )}

      <StatGrid>
        <StatCard label="Promedio institucional" value={promInst != null ? promInst.toFixed(2).replace(".", ",") : "—"} icon={GraduationCap} tono={promInst != null && promInst < 7 ? "atencion" : "exito"} sub="aprobación con 7" />
        <StatCard label="Notas cargadas" value={totNotas.toLocaleString("es-AR")} icon={BookOpen} sub={`${totAlumnos} alumnos`} />
        <StatCard label="Desaprobadas" value={totNotas ? `${Math.round((totDesap / totNotas) * 100)}%` : "—"} icon={AlertTriangle} tono="atencion" sub={`${totDesap} de ${totNotas}`} />
        <StatCard label="Con 5+ desaprobadas" value={totCriticos} icon={Users} tono="riesgo" sub="situación pedagógica crítica" />
      </StatGrid>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-foreground">Elegí un curso</h3>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))" }}>
          {filas.map(({ c, r }) => {
            const t = tonoPromedio(r?.promedio ?? null)
            const pctDesap = r && r.notas ? r.desaprobadas / r.notas : 0
            return (
              <Link
                key={c.id}
                href={`/calificaciones?cursoId=${c.id}${periodoId ? `&periodoId=${periodoId}` : ""}`}
                className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-2xl font-bold leading-none text-foreground">{nombreCurso(c)}</p>
                    <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="size-3" /> {r?.alumnos ?? 0} alumnos · {r?.materias ?? 0} materias
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-mono text-2xl font-semibold leading-none tabular-nums", t.texto)}>
                      {r?.promedio != null ? r.promedio.toFixed(1).replace(".", ",") : "—"}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">promedio</p>
                  </div>
                </div>

                {r && r.notas > 0 ? (
                  <>
                    <div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-success" style={{ width: `${(1 - pctDesap) * 100}%` }} />
                        <div className="h-full bg-danger/80" style={{ width: `${pctDesap * 100}%` }} />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>{Math.round((1 - pctDesap) * 100)}% aprobadas</span>
                        <span>{r.desaprobadas} desaprob.</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      {r.criticos > 0 ? (
                        <StatusChip tono="riesgo" size="sm" dot>{r.criticos} con 5+ desaprob.</StatusChip>
                      ) : (
                        <StatusChip tono="exito" size="sm" dot>Sin casos críticos</StatusChip>
                      )}
                      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between">
                    <StatusChip size="sm">Sin notas cargadas</StatusChip>
                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" />
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
