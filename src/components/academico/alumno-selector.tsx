"use client"

import { useState, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, X } from "lucide-react"
import type { AlumnoConCurso } from "@/lib/queries/academico"

interface Props {
  alumnos: AlumnoConCurso[]
  selected: string[]
  onChange: (ids: string[]) => void
  maxHeight?: string
}

function cursoLabel(a: AlumnoConCurso): string {
  const ins = a.inscripciones?.[0]
  if (!ins?.cursos) return "Sin curso"
  const { anio_cursada, division } = ins.cursos
  return `${anio_cursada}° ${division}`
}

export function AlumnoSelector({ alumnos, selected, onChange, maxHeight = "280px" }: Props) {
  const [busqueda, setBusqueda] = useState("")

  const filtrados = useMemo(() => {
    if (!busqueda.trim()) return alumnos
    const q = busqueda.toLowerCase()
    return alumnos.filter(
      (a) =>
        a.apellido.toLowerCase().includes(q) ||
        a.nombre.toLowerCase().includes(q) ||
        (a.dni ?? "").includes(q)
    )
  }, [alumnos, busqueda])

  // Agrupar por curso
  const porCurso = useMemo(() => {
    const map: Record<string, AlumnoConCurso[]> = {}
    for (const a of filtrados) {
      const key = cursoLabel(a)
      if (!map[key]) map[key] = []
      map[key].push(a)
    }
    return map
  }, [filtrados])

  function toggle(id: string) {
    onChange(
      selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]
    )
  }

  function toggleCurso(ids: string[]) {
    const allSelected = ids.every((id) => selected.includes(id))
    if (allSelected) {
      onChange(selected.filter((s) => !ids.includes(s)))
    } else {
      onChange([...new Set([...selected, ...ids])])
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">
          Alumnos seleccionados: <span className="text-primary font-semibold">{selected.length}</span>
        </span>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <X className="w-3 h-3" /> Limpiar
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar alumno..."
          className="pl-8 h-8 text-sm border-border"
        />
      </div>

      <div
        className="border border-border rounded-lg overflow-y-auto bg-card"
        style={{ maxHeight }}
      >
        {Object.entries(porCurso).sort().map(([curso, lista]) => {
          const ids = lista.map((a) => a.id)
          const selCount = ids.filter((id) => selected.includes(id)).length
          const allSel = selCount === ids.length

          return (
            <div key={curso}>
              <button
                type="button"
                onClick={() => toggleCurso(ids)}
                className="w-full flex items-center justify-between px-3 py-2 bg-background border-b border-border hover:bg-muted transition-colors"
              >
                <span className="text-xs font-semibold text-primary">{curso}</span>
                <span className="text-[10px] text-muted-foreground">
                  {selCount}/{ids.length}
                  {allSel ? " ✓" : ""}
                </span>
              </button>
              {lista.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggle(a.id)}
                  className={`w-full flex items-center gap-2 px-4 py-1.5 text-left border-b border-border last:border-0 transition-colors ${
                    selected.includes(a.id)
                      ? "bg-success-muted"
                      : "hover:bg-background"
                  }`}
                >
                  <div
                    className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                      selected.includes(a.id)
                        ? "bg-primary border-primary"
                        : "border-[#c0b8ac]"
                    }`}
                  >
                    {selected.includes(a.id) && (
                      <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                        <path d="M1 4L3 6L7 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    )}
                  </div>
                  <span className="text-sm text-foreground truncate">
                    {a.apellido}, {a.nombre}
                  </span>
                  {a.dni && (
                    <span className="text-label text-muted-foreground font-mono ml-auto shrink-0">{a.dni}</span>
                  )}
                </button>
              ))}
            </div>
          )
        })}

        {filtrados.length === 0 && (
          <div className="py-6 text-center text-sm text-muted-foreground">Sin resultados</div>
        )}
      </div>
    </div>
  )
}

export function AlumnosSeleccionadosBadges({
  alumnos,
  ids,
}: {
  alumnos: AlumnoConCurso[]
  ids: string[]
}) {
  const sel = alumnos.filter((a) => ids.includes(a.id))
  if (!sel.length) return null
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {sel.slice(0, 6).map((a) => (
        <Badge key={a.id} className="bg-success-muted text-success border-0 text-xs font-normal">
          {a.apellido}, {a.nombre}
        </Badge>
      ))}
      {sel.length > 6 && (
        <Badge className="bg-muted text-muted-foreground border-0 text-xs font-normal">
          +{sel.length - 6} más
        </Badge>
      )}
    </div>
  )
}
