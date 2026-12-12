"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import type { Curso, Materia } from "@/lib/queries/academico"
import { INSTANCIAS_AVANCE } from "@/lib/notas-avance-config"

const SELECT_CLASS =
  "text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function NotasAvanceSelectors({
  cursos,
  materias,
  cursoId,
  materiaId,
  instancia,
}: {
  cursos: Curso[]
  materias: Materia[]
  cursoId?: string
  materiaId?: string
  instancia?: string
}) {
  const router = useRouter()

  function push(params: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) p.set(k, v)
    const qs = p.toString()
    conCarga(router).push(qs ? `/notas-avance?${qs}` : "/notas-avance")
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={cursoId ?? ""}
        onChange={(e) => push({ cursoId: e.target.value || undefined })}
        className={SELECT_CLASS}
        aria-label="Curso"
      >
        <option value="">— Curso —</option>
        {cursos.map((c) => (
          <option key={c.id} value={c.id}>
            {c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}
          </option>
        ))}
      </select>

      <select
        value={materiaId ?? ""}
        onChange={(e) => push({ cursoId, materiaId: e.target.value || undefined, instancia })}
        disabled={!cursoId}
        className={`${SELECT_CLASS} disabled:opacity-50`}
        aria-label="Materia"
      >
        <option value="">— Materia —</option>
        {materias.map((m) => (
          <option key={m.id} value={m.id}>{m.nombre}</option>
        ))}
      </select>

      <select
        value={instancia ?? ""}
        onChange={(e) => push({ cursoId, materiaId, instancia: e.target.value || undefined })}
        disabled={!materiaId}
        className={`${SELECT_CLASS} disabled:opacity-50`}
        aria-label="Instancia"
      >
        <option value="">— Instancia —</option>
        {INSTANCIAS_AVANCE.map((i) => (
          <option key={i.id} value={i.id}>{i.label}</option>
        ))}
      </select>
    </div>
  )
}

export function PlanillaSelectors({
  cursos,
  cursoId,
  instancia,
}: {
  cursos: Curso[]
  cursoId?: string
  instancia?: string
}) {
  const router = useRouter()
  function push(params: Record<string, string | undefined>) {
    const p = new URLSearchParams({ vista: "planilla" })
    for (const [k, v] of Object.entries(params)) if (v) p.set(k, v)
    conCarga(router).push(`/notas-avance?${p.toString()}`)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={cursoId ?? ""} onChange={(e) => push({ cursoId: e.target.value || undefined, instancia })} className={SELECT_CLASS} aria-label="Curso">
        <option value="">— Curso —</option>
        {cursos.map((c) => (
          <option key={c.id} value={c.id}>{c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}</option>
        ))}
      </select>
      <select value={instancia ?? ""} onChange={(e) => push({ cursoId, instancia: e.target.value || undefined })} disabled={!cursoId} className={`${SELECT_CLASS} disabled:opacity-50`} aria-label="Instancia">
        {INSTANCIAS_AVANCE.map((i) => (
          <option key={i.id} value={i.id}>{i.label}</option>
        ))}
      </select>
    </div>
  )
}
