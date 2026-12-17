"use client"

import { useState, useTransition } from "react"
import type { PlanillaData } from "@/lib/queries/notas-avance"
import { VALORACIONES, type Valoracion } from "@/lib/notas-avance-config"
import { guardarNotaAvance } from "@/lib/actions/notas-avance"
import { AlumnoLink } from "@/components/academico/alumno-link"

const CELL: Record<Valoracion, { abbr: string; cls: string }> = {
  sostenida:   { abbr: "TEA", cls: "bg-success-muted text-success" },
  en_proceso:  { abbr: "TEP", cls: "bg-warning-muted text-warning" },
  discontinua: { abbr: "TED", cls: "bg-danger-muted text-danger" },
}

// Orden de ciclo al hacer click: vacío → TEA → TEP → TED → vacío
const CICLO: (Valoracion | null)[] = [null, "sostenida", "en_proceso", "discontinua"]
function siguiente(v: Valoracion | null): Valoracion | null {
  const i = CICLO.indexOf(v ?? null)
  return CICLO[(i + 1) % CICLO.length]
}

interface Props {
  alumnos: { id: string; nombre: string; apellido: string }[]
  data: PlanillaData
  /** edición habilitada (permiso + ventana abierta). */
  editable?: boolean
  cursoId?: string
  cicloId?: string
  instancia?: string
}

export function PlanillaGrid({ alumnos, data, editable = false, cursoId, cicloId, instancia }: Props) {
  const { materias, intCount, recCount, adeCount } = data
  // Estado local editable de las celdas (materia_id + alumno_id → valoración)
  const [celdas, setCeldas] = useState<Record<string, Valoracion | null>>(() => ({ ...data.celdas }))
  const [saving, startSave] = useTransition()

  const puedeEditar = editable && cursoId && cicloId && instancia

  function setCelda(alumnoId: string, materiaId: string) {
    if (!puedeEditar) return
    const key = `${alumnoId}_${materiaId}`
    const actual = celdas[key] ?? null
    const proxima = siguiente(actual)
    setCeldas((prev) => ({ ...prev, [key]: proxima })) // optimista
    startSave(async () => {
      const r = await guardarNotaAvance({
        cursoId: cursoId!, cicloId: cicloId!, materiaId, alumnoId, instancia: instancia!,
        valoracion: proxima, observaciones: null,
      })
      if (r?.error) setCeldas((prev) => ({ ...prev, [key]: actual })) // revertir
    })
  }

  if (alumnos.length === 0) {
    return <div className="py-12 text-center bg-card rounded-lg border border-border"><p className="text-sm text-muted-foreground">No hay alumnos en este curso.</p></div>
  }
  if (materias.length === 0) {
    return <div className="py-12 text-center bg-card rounded-lg border border-border"><p className="text-sm text-muted-foreground">No hay notas de avance cargadas para esta instancia.</p></div>
  }

  return (
    <div className="space-y-3">
      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {VALORACIONES.map((v) => (
          <span key={v.id} className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded" style={{ background: v.dot }} /> {CELL[v.id].abbr} · {v.short.toLowerCase()}
          </span>
        ))}
        <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-muted border border-border" /> sin dato</span>
        {puedeEditar && <span className="text-primary">· Tocá una celda para cambiar la valoración{saving ? " (guardando…)" : ""}</span>}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="text-xs border-collapse">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 min-w-[190px] border-r border-b border-border bg-muted px-3 py-2 text-left font-medium text-muted-foreground">
                Alumno/a
              </th>
              {materias.map((m) => (
                <th key={m.id} className="border-b border-border p-0 align-bottom">
                  <div className="h-28 w-7 mx-auto flex items-end justify-center">
                    <span
                      className="text-foreground whitespace-nowrap font-medium"
                      style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                      title={m.nombre}
                    >
                      {m.nombre.length > 22 ? m.nombre.slice(0, 21) + "…" : m.nombre}
                    </span>
                  </div>
                </th>
              ))}
              <th className="border-b border-l border-border bg-info-muted px-2 py-2 text-info font-medium align-bottom" title="Materias que intensifica / adeuda / recursa">Int</th>
              <th className="border-b border-border bg-warning-muted px-2 py-2 text-warning font-medium align-bottom">Ade</th>
              <th className="border-b border-border bg-danger-muted px-2 py-2 text-danger font-medium align-bottom">Rec</th>
            </tr>
          </thead>
          <tbody>
            {alumnos.map((a, i) => (
              <tr key={a.id} className={i % 2 ? "bg-muted/40" : "bg-card"}>
                <td className="sticky left-0 z-10 border-r border-b border-border bg-card px-3 py-1.5 font-medium whitespace-nowrap text-foreground">
                  <AlumnoLink id={a.id} apellido={a.apellido} nombre={a.nombre} />
                </td>
                {materias.map((m) => {
                  const v = celdas[`${a.id}_${m.id}`] ?? null
                  const c = v ? CELL[v] : null
                  return (
                    <td
                      key={m.id}
                      onClick={() => setCelda(a.id, m.id)}
                      className={`text-center border-b border-border px-0.5 py-1.5 ${c ? c.cls : "text-muted-foreground/40"} ${puedeEditar ? "cursor-pointer hover:ring-1 hover:ring-inset hover:ring-ring/40" : ""}`}
                      title={puedeEditar ? "Tocar para cambiar" : undefined}
                    >
                      {c ? <span className="font-semibold">{c.abbr}</span> : "·"}
                    </td>
                  )
                })}
                <td className="text-center border-b border-l border-border px-2 py-1.5 text-info tabular">{intCount[a.id] || ""}</td>
                <td className="text-center border-b border-border px-2 py-1.5 text-warning tabular">{adeCount[a.id] || ""}</td>
                <td className="text-center border-b border-border px-2 py-1.5 text-danger tabular">{recCount[a.id] || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-label text-muted-foreground">
        Int = materias que intensifica · Ade = materias adeudadas/previas · Rec = recursa. Pasá el mouse por el encabezado para ver el nombre completo de la materia.
      </p>
    </div>
  )
}
