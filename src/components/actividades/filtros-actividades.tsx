"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter, useSearchParams } from "next/navigation"

const TIPOS = [
  { value: "práctica",   label: "Práctica",   cls: "bg-success-muted text-success" },
  { value: "evaluación", label: "Evaluación", cls: "bg-warning-muted text-warning" },
  { value: "salida",     label: "Salida",     cls: "bg-info-muted text-info" },
  { value: "tarea",      label: "Tarea",      cls: "bg-muted text-foreground" },
]

interface Entorno { id: string; nombre: string }
interface Materia { id: string; nombre: string }
interface Creador { id: string; nombre: string; apellido: string }

interface Props {
  entornos: Entorno[]
  materias: Materia[]
  creadores: Creador[]
  view: string
  mes: string
}

export function FiltrosActividades({ entornos, materias, creadores, view, mes }: Props) {
  const router = useRouter()
  const sp = useSearchParams()

  const currentTipo = sp.get("tipo") ?? ""
  const currentEntorno = sp.get("entornoId") ?? ""
  const currentMateria = sp.get("materiaId") ?? ""
  const currentCreador = sp.get("creadoPor") ?? ""

  const navigate = (key: string, value: string) => {
    const params = new URLSearchParams(sp.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    conCarga(router).push(`/actividades?${params.toString()}`)
  }

  const toggleTipo = (tipo: string) => {
    navigate("tipo", currentTipo === tipo ? "" : tipo)
  }

  const hasFilters = currentTipo || currentEntorno || currentMateria || currentCreador

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Tipo chips */}
      {TIPOS.map((t) => {
        const active = currentTipo === t.value
        return (
          <button
            key={t.value}
            onClick={() => toggleTipo(t.value)}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              active
                ? `border-transparent ${t.cls}`
                : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        )
      })}

      {/* Entorno */}
      {entornos.length > 0 && (
        <select
          value={currentEntorno}
          onChange={(e) => navigate("entornoId", e.target.value)}
          className="text-xs rounded-full border border-border bg-card px-3 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-ring/30"
        >
          <option value="">Todos los entornos</option>
          {entornos.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre}</option>
          ))}
        </select>
      )}

      {/* Materia */}
      {materias.length > 0 && (
        <select
          value={currentMateria}
          onChange={(e) => navigate("materiaId", e.target.value)}
          className="text-xs rounded-full border border-border bg-card px-3 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-ring/30"
        >
          <option value="">Todas las materias</option>
          {materias.map((m) => (
            <option key={m.id} value={m.id}>{m.nombre}</option>
          ))}
        </select>
      )}

      {/* Creador */}
      {creadores.length > 1 && (
        <select
          value={currentCreador}
          onChange={(e) => navigate("creadoPor", e.target.value)}
          className="text-xs rounded-full border border-border bg-card px-3 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-ring/30"
        >
          <option value="">Todos los docentes</option>
          {creadores.map((c) => (
            <option key={c.id} value={c.id}>{c.apellido}, {c.nombre}</option>
          ))}
        </select>
      )}

      {/* Limpiar */}
      {hasFilters && (
        <button
          onClick={() => {
            const params = new URLSearchParams()
            params.set("view", view)
            if (view === "calendario") params.set("mes", mes)
            conCarga(router).push(`/actividades?${params.toString()}`)
          }}
          className="text-xs text-muted-foreground hover:text-danger transition-colors"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  )
}
