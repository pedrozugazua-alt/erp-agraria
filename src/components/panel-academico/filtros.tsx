"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import type { Curso } from "@/lib/queries/academico"

interface FiltrosProps {
  cursos: Curso[]
  banda?: string
  anio?: string
  cursoId?: string
  faltas: number
}

const SELECT_CLASS =
  "text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function PanelFiltros({ cursos, banda, anio, cursoId, faltas }: FiltrosProps) {
  const router = useRouter()

  // Mantiene `faltas` al cambiar el alcance; resetea el resto.
  function push(params: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    p.set("faltas", String(faltas))
    for (const [k, v] of Object.entries(params)) {
      if (v) p.set(k, v)
    }
    conCarga(router).push(`/panel-academico?${p.toString()}`)
  }

  // Valor combinado del selector de alcance.
  const alcance = cursoId
    ? `curso:${cursoId}`
    : anio
      ? `anio:${anio}`
      : banda
        ? `banda:${banda}`
        : ""

  function onAlcance(e: React.ChangeEvent<HTMLSelectElement>) {
    const v = e.target.value
    if (!v) return push({})
    const [tipo, val] = v.split(":")
    if (tipo === "curso") push({ cursoId: val })
    else if (tipo === "anio") push({ anio: val })
    else if (tipo === "banda") push({ banda: val })
  }

  function onFaltas(e: React.ChangeEvent<HTMLSelectElement>) {
    const p = new URLSearchParams()
    if (cursoId) p.set("cursoId", cursoId)
    else if (anio) p.set("anio", anio)
    else if (banda) p.set("banda", banda)
    p.set("faltas", e.target.value)
    conCarga(router).push(`/panel-academico?${p.toString()}`)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={alcance} onChange={onAlcance} className={SELECT_CLASS} aria-label="Alcance">
        <option value="">Toda la escuela</option>
        <option value="banda:basico">Ciclo básico (1° a 3°)</option>
        <option value="banda:superior">Ciclo superior (4° a 6°)</option>
        <optgroup label="Por año">
          {[1, 2, 3, 4, 5, 6].map((a) => (
            <option key={a} value={`anio:${a}`}>{a}° año</option>
          ))}
        </optgroup>
        {cursos.length > 0 && (
          <optgroup label="Por curso">
            {cursos.map((c) => (
              <option key={c.id} value={`curso:${c.id}`}>
                {c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}
              </option>
            ))}
          </optgroup>
        )}
      </select>

      <select value={String(faltas)} onChange={onFaltas} className={SELECT_CLASS} aria-label="Umbral de inasistencia crítica">
        <option value="15">Faltas críticas &gt; 15%</option>
        <option value="20">Faltas críticas &gt; 20%</option>
        <option value="25">Faltas críticas &gt; 25%</option>
      </select>
    </div>
  )
}
