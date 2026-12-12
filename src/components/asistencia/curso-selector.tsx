"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import type { Curso } from "@/lib/queries/academico"

interface Props {
  cursos: Curso[]
  currentCursoId: string | undefined
  semana: string
  tab: string
}

export function CursoSelector({ cursos, currentCursoId, semana, tab }: Props) {
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams()
    if (semana) params.set("semana", semana)
    if (e.target.value) params.set("cursoId", e.target.value)
    if (tab && tab !== "registro") params.set("tab", tab)
    conCarga(router).push(`/asistencia?${params.toString()}`)
  }

  return (
    <select
      value={currentCursoId ?? ""}
      onChange={handleChange}
      className="text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
    >
      <option value="">— Seleccionar curso —</option>
      {cursos.map((c) => (
        <option key={c.id} value={c.id}>
          {c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}
        </option>
      ))}
    </select>
  )
}
