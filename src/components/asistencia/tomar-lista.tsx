"use client"

import { conCarga } from "@/lib/navegacion"
import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCheck, ChevronLeft, ChevronRight, Home } from "lucide-react"
import { registrarAsistencia, marcarTodosPresente } from "@/lib/actions/asistencia"
import type { EstadoAsistencia } from "@/lib/queries/asistencia"
import { cn } from "@/lib/utils"
import { AlumnoLink } from "@/components/academico/alumno-link"

type Estado = Exclude<EstadoAsistencia, null>

const BOTONES: { e: Estado; label: string; tecla: string; on: string }[] = [
  { e: "presente", label: "P", tecla: "p", on: "bg-success text-white border-success" },
  { e: "ausente", label: "A", tecla: "a", on: "bg-danger text-white border-danger" },
  { e: "justificado", label: "J", tecla: "j", on: "bg-warning text-white border-warning" },
]

interface Props {
  cursoId: string
  cursoLabel: string
  cicloId: string
  fecha: string
  hoy: string
  alumnos: { id: string; nombre: string; apellido: string; residente: boolean }[]
  registros: Record<string, Estado>
  cursos: { id: string; label: string }[]
}

export function TomarLista({ cursoId, cursoLabel, cicloId, fecha, hoy, alumnos, registros: iniciales, cursos }: Props) {
  const router = useRouter()
  const [reg, setReg] = useState<Record<string, Estado>>(iniciales)
  const [foco, setFoco] = useState(0)
  const [, startTransition] = useTransition()
  const filas = useRef<(HTMLDivElement | null)[]>([])

  const marcar = (alumnoId: string, e: Estado) => {
    const previo = reg[alumnoId]
    const next: EstadoAsistencia = previo === e ? null : e // tocar de nuevo desmarca
    setReg((r) => {
      const n = { ...r }
      if (next) n[alumnoId] = next; else delete n[alumnoId]
      return n
    })
    startTransition(async () => {
      const res = await registrarAsistencia(cursoId, cicloId, alumnoId, fecha, next)
      if (res?.error) {
        toast.error(`No se guardó: ${res.error}`)
        setReg((r) => {
          const n = { ...r }
          if (previo) n[alumnoId] = previo; else delete n[alumnoId]
          return n
        })
      }
    })
  }

  const sinMarcar = alumnos.filter((a) => !reg[a.id])
  const todosPresentes = () => {
    const ids = sinMarcar.map((a) => a.id)
    if (!ids.length) return
    setReg((r) => ({ ...r, ...Object.fromEntries(ids.map((id) => [id, "presente" as Estado])) }))
    startTransition(async () => {
      await marcarTodosPresente(cursoId, cicloId, fecha, ids)
      toast.success(`${ids.length} marcados presentes`)
    })
  }

  // Teclado (PC): ↑/↓ para moverse, P/A/J para marcar (y baja solo a la siguiente fila)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return
      const k = ev.key.toLowerCase()
      if (k === "arrowdown") { ev.preventDefault(); setFoco((f) => Math.min(alumnos.length - 1, f + 1)) }
      else if (k === "arrowup") { ev.preventDefault(); setFoco((f) => Math.max(0, f - 1)) }
      else {
        const b = BOTONES.find((x) => x.tecla === k)
        const a = alumnos[foco]
        if (b && a) {
          ev.preventDefault()
          if (reg[a.id] !== b.e) marcar(a.id, b.e)
          setFoco((f) => Math.min(alumnos.length - 1, f + 1))
        }
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  useEffect(() => {
    filas.current[foco]?.scrollIntoView({ block: "nearest" })
  }, [foco])

  const cuenta = (e: Estado) => alumnos.filter((a) => reg[a.id] === e).length
  const idx = cursos.findIndex((c) => c.id === cursoId)
  const irA = (q: Record<string, string>) => {
    const p = new URLSearchParams({ cursoId, fecha, ...q })
    conCarga(router).push(`/asistencia/lista?${p.toString()}`)
  }

  return (
    <div className="space-y-3 pb-28">
      {/* Curso + fecha */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/asistencia/lista?fecha=${fecha}`} className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Cursos
        </Link>
        <div className="flex items-center rounded-lg border border-border bg-card">
          <button type="button" disabled={idx <= 0} onClick={() => irA({ cursoId: cursos[idx - 1].id })}
            className="p-2 text-muted-foreground disabled:opacity-30" aria-label="Curso anterior"><ChevronLeft className="size-4" /></button>
          <span className="min-w-14 text-center text-sm font-semibold text-foreground">{cursoLabel}</span>
          <button type="button" disabled={idx < 0 || idx >= cursos.length - 1} onClick={() => irA({ cursoId: cursos[idx + 1].id })}
            className="p-2 text-muted-foreground disabled:opacity-30" aria-label="Curso siguiente"><ChevronRight className="size-4" /></button>
        </div>
        <input type="date" value={fecha} max={hoy}
          onChange={(e) => e.target.value && e.target.value <= hoy && irA({ fecha: e.target.value })}
          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground" />
        {fecha !== hoy && (
          <button type="button" onClick={() => irA({ fecha: hoy })} className="text-xs font-medium text-primary hover:underline">Hoy</button>
        )}
      </div>

      {sinMarcar.length > 0 && (
        <button type="button" onClick={todosPresentes}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-success bg-success-muted py-3 text-sm font-semibold text-success hover:bg-success/15">
          <CheckCheck className="size-5" />
          {sinMarcar.length === alumnos.length ? "Todos presentes" : `Marcar presentes a los ${sinMarcar.length} restantes`}
          <span className="font-normal opacity-75">· después tocá los ausentes</span>
        </button>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {alumnos.map((a, i) => {
          const e = reg[a.id]
          return (
            <div key={a.id} ref={(el) => { filas.current[i] = el }} onClick={() => setFoco(i)}
              className={cn("flex items-center gap-2 border-b border-border px-3 py-2 last:border-0",
                e === "ausente" && "bg-danger-muted/60", e === "justificado" && "bg-warning-muted/60",
                foco === i && "ring-2 ring-inset ring-primary/40")}>
              <span className="w-6 shrink-0 text-right font-mono text-label text-muted-foreground">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground"><AlumnoLink id={a.id} apellido={a.apellido} nombre={a.nombre} negrita /></p>
                {a.residente && <p className="flex items-center gap-1 text-label text-info"><Home className="size-3" /> Residente</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                {BOTONES.map((b) => (
                  <button key={b.e} type="button" onClick={(ev) => { ev.stopPropagation(); setFoco(i); marcar(a.id, b.e) }}
                    aria-pressed={e === b.e} title={`${b.e} (tecla ${b.tecla.toUpperCase()})`}
                    className={cn("size-11 rounded-lg border text-sm font-bold transition-colors",
                      e === b.e ? b.on : "border-border bg-background text-muted-foreground hover:bg-muted")}>
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <p className="hidden text-label text-muted-foreground sm:block">
        Teclado: ↑ ↓ para moverte · <b>P</b> presente · <b>A</b> ausente · <b>J</b> justificado (pasa solo al siguiente). Tocar el mismo botón lo desmarca.
      </p>

      {/* Resumen fijo abajo (por encima de la barra mobile) */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 md:bottom-4">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-4 py-2.5 shadow-lg backdrop-blur">
          <div className="flex gap-3 text-sm tabular">
            <span className="font-semibold text-success">{cuenta("presente")} P</span>
            <span className="font-semibold text-danger">{cuenta("ausente")} A</span>
            <span className="font-semibold text-warning">{cuenta("justificado")} J</span>
            {sinMarcar.length > 0 && <span className="text-muted-foreground">{sinMarcar.length} sin marcar</span>}
          </div>
          <Link href={`/asistencia/lista?fecha=${fecha}`}
            className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold", sinMarcar.length ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground")}>
            Listo
          </Link>
        </div>
      </div>
    </div>
  )
}
