import Link from "next/link"
import { ArrowRight, Users } from "lucide-react"
import { StatusChip } from "@/components/ui/status-chip"
import { INSTANCIAS_AVANCE, VALORACIONES } from "@/lib/notas-avance-config"
import type { ResumenAvanceCurso } from "@/lib/queries/notas-avance"
import { cn } from "@/lib/utils"

interface CursoMin { id: string; anio_cursada: number; division: string }
const nombreCurso = (c: CursoMin) => (c.division === "Única" ? `${c.anio_cursada}°` : `${c.anio_cursada}° ${c.division}ª`)
const SIGLA: Record<string, string> = { sostenida: "TEA", en_proceso: "TEP", discontinua: "TED" }

function Barra({ d }: { d?: { sostenida: number; en_proceso: number; discontinua: number } }) {
  const total = d ? d.sostenida + d.en_proceso + d.discontinua : 0
  if (!d || !total) return <div className="h-2 rounded-full bg-muted" />
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-muted">
      {VALORACIONES.map((v) => (
        <div key={v.id} style={{ width: `${(d[v.id] / total) * 100}%`, background: v.dot }} />
      ))}
    </div>
  )
}

/** Sin curso elegido: una tarjeta por curso con la distribución TEA/TEP/TED. */
export function AvanceResumenCursos({
  cursos,
  resumen,
  hrefCurso,
}: {
  cursos: CursoMin[]
  resumen: Record<string, ResumenAvanceCurso>
  hrefCurso: (cursoId: string) => string
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Elegí un curso</h3>
        <div className="flex gap-3 text-[11px] text-muted-foreground">
          {VALORACIONES.map((v) => (
            <span key={v.id} className="flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: v.dot }} /> {SIGLA[v.id]} {v.short.toLowerCase()}
            </span>
          ))}
        </div>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
        {cursos.map((c) => {
          const r = resumen[c.id]
          const materiasConCarga = r ? Object.keys(r.porMateria).length : 0
          return (
            <Link
              key={c.id}
              href={hrefCurso(c.id)}
              className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-2xl font-bold leading-none text-foreground">{nombreCurso(c)}</p>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3" /> {r?.alumnos ?? 0} alumnos · {materiasConCarga} materias con carga
                  </p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              <div className="space-y-2">
                {INSTANCIAS_AVANCE.map((i) => {
                  const d = r?.porInstancia[i.id]
                  const tot = d ? d.sostenida + d.en_proceso + d.discontinua : 0
                  return (
                    <div key={i.id}>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="font-medium text-foreground">{i.label}</span>
                        <span className="text-muted-foreground">
                          {tot ? `${Math.round((d!.sostenida / tot) * 100)}% TEA · ${d!.discontinua} TED` : "sin cargar"}
                        </span>
                      </div>
                      <Barra d={d} />
                    </div>
                  )
                })}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/** Curso elegido pero sin materia: botones por materia con su avance de carga. */
export function AvanceResumenMaterias({
  materias,
  resumen,
  hrefMateria,
}: {
  materias: { id: string; nombre: string }[]
  resumen: ResumenAvanceCurso | undefined
  hrefMateria: (materiaId: string, instancia: string) => string
}) {
  const alumnos = resumen?.alumnos ?? 0
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-foreground">Elegí la materia y la instancia</h3>
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
        {materias.map((m) => (
          <div key={m.id} className="rounded-xl border border-border bg-card p-3">
            <p className="truncate text-sm font-semibold text-foreground" title={m.nombre}>{m.nombre}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {INSTANCIAS_AVANCE.map((i) => {
                const n = resumen?.porMateria[m.id]?.[i.id] ?? 0
                const completo = alumnos > 0 && n >= alumnos
                return (
                  <Link
                    key={i.id}
                    href={hrefMateria(m.id, i.id)}
                    className={cn(
                      "flex flex-col rounded-lg border px-2.5 py-2 transition-colors hover:border-primary/50 hover:bg-muted/50",
                      completo ? "border-success/30" : "border-border"
                    )}
                  >
                    <span className="text-[11px] text-muted-foreground">{i.label}</span>
                    <span className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">{n}/{alumnos}</span>
                      {completo ? (
                        <StatusChip tono="exito" size="sm">ok</StatusChip>
                      ) : n === 0 ? (
                        <StatusChip size="sm">vacía</StatusChip>
                      ) : (
                        <StatusChip tono="atencion" size="sm">parcial</StatusChip>
                      )}
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
