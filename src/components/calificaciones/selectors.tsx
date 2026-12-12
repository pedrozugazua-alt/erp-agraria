"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { crearPeriodosDefault } from "@/lib/actions/calificaciones"
import type { Curso } from "@/lib/queries/academico"
import type { PeriodoEvaluacion } from "@/lib/queries/calificaciones"

export function CursoSelector({
  cursos,
  currentCursoId,
  tab,
}: {
  cursos: Curso[]
  currentCursoId: string | undefined
  tab: string
}) {
  const router = useRouter()
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const p = new URLSearchParams()
    if (e.target.value) p.set("cursoId", e.target.value)
    if (tab && tab !== "grilla") p.set("tab", tab)
    conCarga(router).push(`/calificaciones?${p.toString()}`)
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

export function PeriodoSelector({
  periodos,
  currentPeriodoId,
  cursoId,
}: {
  periodos: PeriodoEvaluacion[]
  currentPeriodoId: string | undefined
  cursoId: string
}) {
  const router = useRouter()
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const p = new URLSearchParams()
    p.set("cursoId", cursoId)
    if (e.target.value) p.set("periodoId", e.target.value)
    conCarga(router).push(`/calificaciones?${p.toString()}`)
  }
  return (
    <select
      value={currentPeriodoId ?? ""}
      onChange={handleChange}
      className="text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
    >
      <option value="">— Período —</option>
      {periodos.map((p) => (
        <option key={p.id} value={p.id}>{p.nombre}</option>
      ))}
    </select>
  )
}

export function CrearPeriodosDefaultButton({
  cicloId,
  cicloAnio,
}: {
  cicloId: string
  cicloAnio: number
}) {
  const [isPending, startTransition] = useTransition()
  return (
    <button
      onClick={() => startTransition(async () => { await crearPeriodosDefault(cicloId, cicloAnio) })}
      disabled={isPending}
      className="text-xs text-primary hover:underline disabled:opacity-50 font-medium"
    >
      {isPending ? "Creando…" : "Crear trimestres por defecto"}
    </button>
  )
}
