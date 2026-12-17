"use client"

import { useTransition, useState } from "react"
import { registrarAsistencia, marcarTodosPresente } from "@/lib/actions/asistencia"
import type { EstadoAsistencia } from "@/lib/queries/asistencia"
import { AlumnoLink } from "@/components/academico/alumno-link"

const ESTADOS: EstadoAsistencia[] = ["presente", "ausente", "justificado", null]

function nextEstado(e: EstadoAsistencia): EstadoAsistencia {
  const idx = ESTADOS.indexOf(e)
  return ESTADOS[(idx + 1) % ESTADOS.length]
}

const CELL_STYLE: Record<string, string> = {
  presente:    "bg-success-muted text-success hover:bg-success/20",
  ausente:     "bg-danger-muted text-danger hover:bg-danger/20",
  justificado: "bg-warning-muted text-warning hover:bg-warning/20",
}
const CELL_LABEL: Record<string, string> = {
  presente: "P", ausente: "A", justificado: "J",
}

interface Dia {
  fecha: string
  label: string
  esHoy: boolean
}

interface Props {
  alumnos: { id: string; nombre: string; apellido: string }[]
  dias: Dia[]
  registrosIniciales: Record<string, EstadoAsistencia>
  cursoId: string
  cicloId: string
  puedeEditar: boolean
}

export function AsistenciaGrid({ alumnos, dias, registrosIniciales, cursoId, cicloId, puedeEditar }: Props) {
  const [isPending, startTransition] = useTransition()
  const [registros, setRegistros] = useState<Record<string, EstadoAsistencia>>(registrosIniciales)

  const handleCell = (alumnoId: string, fecha: string) => {
    if (!puedeEditar || isPending) return
    const key = `${alumnoId}__${fecha}`
    const next = nextEstado(registros[key] ?? null)
    setRegistros((prev) => ({ ...prev, [key]: next }))
    startTransition(async () => {
      await registrarAsistencia(cursoId, cicloId, alumnoId, fecha, next)
    })
  }

  const handleMarcarTodos = (fecha: string) => {
    if (!puedeEditar || isPending) return
    const updates: Record<string, EstadoAsistencia> = {}
    for (const a of alumnos) updates[`${a.id}__${fecha}`] = "presente"
    setRegistros((prev) => ({ ...prev, ...updates }))
    startTransition(async () => {
      await marcarTodosPresente(cursoId, cicloId, fecha, alumnos.map((a) => a.id))
    })
  }

  if (alumnos.length === 0) {
    return (
      <div className="py-16 text-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">No hay alumnos inscriptos en este curso.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {isPending && (
        <p className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded inline-block">Guardando…</p>
      )}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-background">
              {/* Columna fija: sin esto, al desplazarse por las fechas se
                  pierde de vista de quién es la fila. */}
              <th className="sticky left-0 z-20 min-w-[200px] border-r border-b border-border bg-muted px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                Alumno/a
              </th>
              {dias.map((d) => (
                <th key={d.fecha}
                  className={`text-center text-xs font-medium px-2 py-2 border-b border-border min-w-[76px] ${d.esHoy ? "text-primary bg-success-muted/30" : "text-muted-foreground"}`}>
                  <div className="font-semibold">{d.label.split(" ")[0]}</div>
                  <div className="font-normal text-muted-foreground">{d.label.split(" ").slice(1).join(" ")}</div>
                  {puedeEditar && (
                    <button
                      onClick={() => handleMarcarTodos(d.fecha)}
                      disabled={isPending}
                      title="Marcar todos presente"
                      className="mt-1 text-[9px] font-semibold text-primary hover:underline disabled:opacity-40 block w-full"
                    >
                      todos P
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {alumnos.map((alumno) => {
              const semPresente   = dias.filter((d) => registros[`${alumno.id}__${d.fecha}`] === "presente").length
              const semAusente    = dias.filter((d) => {
                const e = registros[`${alumno.id}__${d.fecha}`]
                return e === "ausente" || e === "justificado"
              }).length

              return (
                <tr key={alumno.id} className="group hover:bg-muted">
                  <td className="sticky left-0 z-10 border-r border-border bg-card px-4 py-2 group-hover:bg-muted">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        <AlumnoLink id={alumno.id} apellido={alumno.apellido} nombre={alumno.nombre} />
                      </span>
                      <div className="flex gap-1 shrink-0">
                        {semPresente > 0 && (
                          <span className="rounded bg-success-muted px-1.5 py-0.5 text-[10px] text-success tabular">
                            {semPresente}P
                          </span>
                        )}
                        {semAusente > 0 && (
                          <span className="rounded bg-danger-muted px-1.5 py-0.5 text-[10px] text-danger tabular">
                            {semAusente}A
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  {dias.map((d) => {
                    const key = `${alumno.id}__${d.fecha}`
                    const estado = registros[key] ?? null
                    return (
                      <td key={d.fecha} className={`px-2 py-2 text-center ${d.esHoy ? "bg-success-muted/10" : ""}`}>
                        {puedeEditar ? (
                          <button
                            onClick={() => handleCell(alumno.id, d.fecha)}
                            disabled={isPending}
                            className={`w-10 h-8 rounded text-xs font-bold transition-colors disabled:cursor-wait ${
                              estado
                                ? CELL_STYLE[estado]
                                : "bg-muted text-muted-foreground hover:bg-muted-foreground/15"
                            }`}
                          >
                            {estado ? CELL_LABEL[estado] : "·"}
                          </button>
                        ) : (
                          <span className={`inline-flex items-center justify-center w-10 h-8 rounded text-xs font-bold ${
                            estado ? CELL_STYLE[estado] : "bg-muted text-muted-foreground"
                          }`}>
                            {estado ? CELL_LABEL[estado] : "·"}
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {puedeEditar && (
        <p className="text-label text-muted-foreground">
          Clic en la celda para alternar: <strong className="text-success">P</strong> presente →
          <strong className="text-danger mx-1">A</strong> ausente →
          <strong className="text-warning mr-1">J</strong> justificado → sin registro
        </p>
      )}
    </div>
  )
}
