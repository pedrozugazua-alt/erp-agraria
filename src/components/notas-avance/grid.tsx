"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { guardarNotaAvance } from "@/lib/actions/notas-avance"
import { VALORACIONES, type Valoracion } from "@/lib/notas-avance-config"
import { AlumnoLink } from "@/components/academico/alumno-link"

interface AlumnoMin { id: string; nombre: string; apellido: string }
interface NotaInicial { alumno_id: string; valoracion: Valoracion | null; observaciones: string | null }
interface EstadoNota { valoracion: Valoracion | null; observaciones: string }

interface Props {
  alumnos: AlumnoMin[]
  notasIniciales: NotaInicial[]
  cursoId: string
  cicloId: string
  materiaId: string
  instancia: string
  puedeEditar: boolean
}

export function NotasAvanceGrid({
  alumnos, notasIniciales, cursoId, cicloId, materiaId, instancia, puedeEditar,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [notas, setNotas] = useState<Record<string, EstadoNota>>(() => {
    const map: Record<string, EstadoNota> = {}
    for (const n of notasIniciales) {
      map[n.alumno_id] = { valoracion: n.valoracion, observaciones: n.observaciones ?? "" }
    }
    return map
  })

  function get(alumnoId: string): EstadoNota {
    return notas[alumnoId] ?? { valoracion: null, observaciones: "" }
  }

  function save(alumnoId: string, next: EstadoNota) {
    startTransition(async () => {
      const res = await guardarNotaAvance({
        cursoId, cicloId, materiaId, alumnoId, instancia,
        valoracion: next.valoracion,
        observaciones: next.observaciones,
      })
      if (res?.error) {
        toast.error(
          res.error.includes("notas_avance")
            ? "Falta crear la tabla. Corré supabase/notas-avance.sql en Supabase."
            : `No se pudo guardar: ${res.error}`,
        )
      }
    })
  }

  function setValoracion(alumnoId: string, v: Valoracion) {
    const cur = get(alumnoId)
    const next = { ...cur, valoracion: cur.valoracion === v ? null : v }
    setNotas((p) => ({ ...p, [alumnoId]: next }))
    save(alumnoId, next)
  }

  function setObs(alumnoId: string, value: string) {
    setNotas((p) => ({ ...p, [alumnoId]: { ...get(alumnoId), observaciones: value } }))
  }

  if (alumnos.length === 0) {
    return (
      <div className="py-12 text-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">No hay alumnos inscriptos en este curso.</p>
      </div>
    )
  }

  // Resumen de la planilla
  const conteo = { sostenida: 0, en_proceso: 0, discontinua: 0, sin: 0 }
  for (const a of alumnos) {
    const v = get(a.id).valoracion
    if (v) conteo[v]++
    else conteo.sin++
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {VALORACIONES.map((v) => (
          <span key={v.id} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: v.dot }} />
            {v.short}: <b className="font-mono text-foreground">{conteo[v.id]}</b>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          Sin cargar: <b className="font-mono">{conteo.sin}</b>
        </span>
        {isPending && <span className="text-xs text-primary bg-muted px-2 py-0.5 rounded">Guardando…</span>}
      </div>

      <div className="bg-card rounded-lg border border-border divide-y divide-border">
        {alumnos.map((a, fila) => {
          const est = get(a.id)
          return (
            <div key={a.id} className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-3">
              <span className="text-sm font-medium text-foreground sm:w-56 shrink-0">
                <AlumnoLink id={a.id} apellido={a.apellido} nombre={a.nombre} />
              </span>

              <div
                role="group"
                aria-label={`Valoración de ${a.apellido}, ${a.nombre}`}
                data-fila-avance={fila}
                tabIndex={puedeEditar ? 0 : -1}
                onKeyDown={(e) => {
                  if (!puedeEditar) return
                  const k = e.key.toLowerCase()
                  const mover = (d: number) => document.querySelector<HTMLElement>(`[data-fila-avance="${fila + d}"]`)?.focus()
                  const atajo: Record<string, string> = { s: "sostenida", a: "sostenida", "1": "sostenida", p: "en_proceso", "2": "en_proceso", d: "discontinua", "3": "discontinua" }
                  if (atajo[k]) { e.preventDefault(); if (est.valoracion !== atajo[k]) setValoracion(a.id, atajo[k] as typeof est.valoracion & string); mover(1) }
                  else if (k === "backspace" || k === "delete") { e.preventDefault(); if (est.valoracion) setValoracion(a.id, est.valoracion) }
                  else if (k === "enter" || k === "arrowdown") { e.preventDefault(); mover(1) }
                  else if (k === "arrowup") { e.preventDefault(); mover(-1) }
                }}
                className="flex gap-1.5 shrink-0 rounded-lg p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                {VALORACIONES.map((v) => {
                  const activo = est.valoracion === v.id
                  return (
                    <button
                      key={v.id}
                      type="button"
                      tabIndex={-1}
                      disabled={!puedeEditar}
                      onClick={() => setValoracion(a.id, v.id)}
                      title={v.label}
                      className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${activo ? v.active : v.idle} ${!puedeEditar ? "opacity-60 cursor-default" : "cursor-pointer"}`}
                    >
                      {v.short}
                    </button>
                  )
                })}
              </div>

              <input
                value={est.observaciones}
                onChange={(e) => setObs(a.id, e.target.value)}
                onBlur={() => save(a.id, get(a.id))}
                disabled={!puedeEditar}
                placeholder="Observación (opcional)…"
                className="flex-1 text-sm rounded-lg border border-[#e5ede5] bg-muted px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:bg-card disabled:opacity-60"
              />
            </div>
          )
        })}
      </div>

      {puedeEditar && (
        <p className="text-label text-muted-foreground">
          Con teclado: Tab hasta el alumno · S = Sostenida (TEA) · P = En proceso (TEP) · D = Discontinua (TED) (pasa solo al siguiente) · Enter o ↓ baja, ↑ sube · Borrar quita · La observación se guarda al salir del campo.
        </p>
      )}
    </div>
  )
}
