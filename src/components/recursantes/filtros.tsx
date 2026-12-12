"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Search } from "lucide-react"
import type { Curso } from "@/lib/queries/academico"

const SELECT_CLASS =
  "text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function RecursantesFiltros({
  cursos,
  cursoId,
  busqueda,
}: {
  cursos: Curso[]
  cursoId?: string
  busqueda?: string
}) {
  const router = useRouter()
  const [q, setQ] = useState(busqueda ?? "")

  function build(params: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) p.set(k, v)
    const qs = p.toString()
    return qs ? `/recursantes?${qs}` : "/recursantes"
  }

  function onCurso(e: React.ChangeEvent<HTMLSelectElement>) {
    conCarga(router).push(build({ cursoId: e.target.value || undefined, busqueda: q || undefined }))
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    conCarga(router).push(build({ cursoId: cursoId || undefined, busqueda: q || undefined }))
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={cursoId ?? ""} onChange={onCurso} className={SELECT_CLASS} aria-label="Curso">
        <option value="">Todos los cursos</option>
        {cursos.map((c) => (
          <option key={c.id} value={c.id}>
            {c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}
          </option>
        ))}
      </select>

      <form onSubmit={onSubmit} className="relative">
        <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por apellido, nombre o DNI…"
          className="text-sm rounded-lg border border-border bg-card pl-8 pr-3 py-1.5 text-foreground w-64 focus:outline-none focus:ring-2 focus:ring-ring/30"
        />
      </form>
    </div>
  )
}
