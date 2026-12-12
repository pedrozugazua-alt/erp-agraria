"use client"

import { useState } from "react"
import Link from "next/link"
import { Search, X, Calendar } from "lucide-react"
import { ACTAS_TIPOS, getActaTipoConfig } from "@/lib/actas-templates"
import type { ActaListItem } from "@/lib/queries/actas"

interface Props {
  actas: ActaListItem[]
}

function bucketDate(fechaStr: string): { key: string; label: string; order: number } {
  const f = new Date(fechaStr + "T12:00:00Z")
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const diff = Math.floor((hoy.getTime() - f.getTime()) / 86_400_000)
  if (diff === 0) return { key: "hoy", label: "Hoy", order: 0 }
  if (diff === 1) return { key: "ayer", label: "Ayer", order: 1 }
  if (diff <= 7) return { key: "semana", label: "Esta semana", order: 2 }
  if (diff <= 30) return { key: "mes", label: "Este mes", order: 3 }
  const mes = f.toLocaleDateString("es-AR", { month: "long", year: "numeric" })
  return { key: `mes-${f.getFullYear()}-${f.getMonth()}`, label: mes.charAt(0).toUpperCase() + mes.slice(1), order: 100 + (3000 - f.getFullYear()) * 12 + (12 - f.getMonth()) }
}

export function ActasListView({ actas }: Props) {
  const [q, setQ] = useState("")
  const [filtroTipo, setFiltroTipo] = useState<string>("")

  const query = q.toLowerCase().trim()

  // Filtros
  let filtradas = actas
  if (filtroTipo) filtradas = filtradas.filter((a) => a.tipo === filtroTipo)
  if (query) {
    filtradas = filtradas.filter((a) =>
      (a.libro ?? "").toLowerCase().includes(query) ||
      (a.folio ?? "").toLowerCase().includes(query) ||
      (a.numero ?? "").toLowerCase().includes(query) ||
      (a.cuerpo_texto ?? "").toLowerCase().includes(query) ||
      (a.participantes_texto ?? "").toLowerCase().includes(query) ||
      a.tipo.toLowerCase().includes(query)
    )
  }

  // Agrupar por fecha
  const grupos = new Map<string, { label: string; order: number; items: ActaListItem[] }>()
  for (const a of filtradas) {
    const b = bucketDate(a.fecha)
    if (!grupos.has(b.key)) grupos.set(b.key, { label: b.label, order: b.order, items: [] })
    grupos.get(b.key)!.items.push(a)
  }
  const gruposOrd = Array.from(grupos.entries()).sort(([, a], [, b]) => a.order - b.order)

  const tiposPresentes = Array.from(new Set(actas.map((a) => a.tipo)))

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por libro, folio, número, contenido..."
          className="w-full pl-9 pr-9 py-2 text-sm border border-border rounded-lg bg-card focus:outline-none focus:ring-2 focus:ring-ring/30"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filtros por tipo */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        <button
          onClick={() => setFiltroTipo("")}
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
            !filtroTipo ? "bg-primary text-white border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"
          }`}
        >
          Todas ({actas.length})
        </button>
        {ACTAS_TIPOS.filter((t) => tiposPresentes.includes(t.id)).map((t) => {
          const count = actas.filter((a) => a.tipo === t.id).length
          const Icon = t.icon
          const isActive = filtroTipo === t.id
          return (
            <button
              key={t.id}
              onClick={() => setFiltroTipo(t.id)}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
                isActive ? "bg-primary text-white border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              <Icon className={`w-3 h-3 ${isActive ? "" : t.color}`} />
              {t.label} ({count})
            </button>
          )
        })}
      </div>

      {/* Lista */}
      {filtradas.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-lg border border-border">
          <p className="text-sm text-muted-foreground">Sin resultados.</p>
        </div>
      ) : (
        gruposOrd.map(([key, g]) => (
          <div key={key} className="space-y-1.5">
            <div className="flex items-center gap-2 px-1">
              <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{g.label}</h3>
              <div className="flex-1 h-px bg-muted" />
              <span className="text-[10px] text-muted-foreground font-mono">{g.items.length}</span>
            </div>
            <div className="space-y-1.5">
              {g.items.map((a) => {
                const cfg = getActaTipoConfig(a.tipo)
                const Icon = cfg.icon
                const curso = a.cursos as { anio_cursada: number; division: string } | null
                return (
                  <Link
                    key={a.id}
                    href={`/actas/${a.id}`}
                    className="block bg-card border border-border rounded-lg px-3 py-2.5 hover:border-primary hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-lg ${cfg.bg} border ${cfg.border} flex items-center justify-center shrink-0`}>
                        <Icon className={`w-4 h-4 ${cfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-semibold px-1.5 py-0 rounded ${cfg.bg} ${cfg.color}`}>
                            {cfg.label}
                          </span>
                          {a.libro && <span className="text-[10px] font-mono text-muted-foreground">Libro {a.libro}</span>}
                          {a.folio && <span className="text-[10px] font-mono text-muted-foreground">Folio {a.folio}</span>}
                          {a.numero && <span className="text-[10px] font-mono text-muted-foreground">N° {a.numero}</span>}
                        </div>
                        <p className="text-sm text-foreground mt-0.5 line-clamp-2">
                          {a.cuerpo_texto?.split("\n")[0] ?? "Sin cuerpo"}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-2.5 h-2.5" />
                            {new Date(a.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
                          </span>
                          {curso && <span>· {curso.anio_cursada}° {curso.division}</span>}
                          {a.alumnos_ids?.length && (
                            <span>· {a.alumnos_ids.length} alumno{a.alumnos_ids.length !== 1 ? "s" : ""}</span>
                          )}
                          {a.creador && (
                            <span>· por {(a.creador as { apellido: string; nombre: string }).apellido}, {(a.creador as { apellido: string; nombre: string }).nombre}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
