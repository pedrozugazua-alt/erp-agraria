"use client"

import { useState, useMemo } from "react"
import { Search } from "lucide-react"
import { MateriaAcciones } from "@/components/configuracion/materia-acciones"
import type { GlobalOpcion } from "@/components/configuracion/materia-global-fields"
import type { Materia } from "@/lib/queries/academico"

const CAMPO_LABEL: Record<string, string> = { fct: "FCT", fte: "FTE", pp: "PP" }
const CAMPO_STYLE: Record<string, string> = {
  fct: "bg-info-muted text-info",
  fte: "bg-success-muted text-success",
  pp:  "bg-warning-muted text-warning",
}
const DISENO_STYLE: Record<string, { label: string; cls: string }> = {
  vigente:  { label: "Vigente",  cls: "bg-success-muted text-success" },
  anterior: { label: "Anterior", cls: "bg-warning-muted text-warning" },
  comun:    { label: "Común",    cls: "bg-info-muted text-info" },
}

function aniosDe(m: Materia): number[] {
  return m.anios.length ? m.anios : m.anio != null ? [m.anio] : []
}

export function MateriasFiltradas({ materias, globales }: { materias: Materia[]; globales: GlobalOpcion[] }) {
  const [q, setQ] = useState("")
  const [diseno, setDiseno] = useState("")
  const [anio, setAnio] = useState("")

  const nombrePorId = useMemo(() => new Map(materias.map((m) => [m.id, m.nombre])), [materias])

  const filtradas = useMemo(() => materias.filter((m) => {
    const term = q.trim().toLowerCase()
    if (term && !m.nombre.toLowerCase().includes(term) && !(m.codigo ?? "").toLowerCase().includes(term)) return false
    if (diseno && (m.diseno ?? "") !== diseno) return false
    if (anio) {
      const a = anio === "sin-anio" ? null : Number(anio)
      const anios = aniosDe(m)
      if (a === null ? anios.length > 0 : !anios.includes(a)) return false
    }
    return true
  }), [materias, q, diseno, anio])

  // Agrupar por año (respetando el filtro de año si está activo)
  const porAnio: Record<string, Materia[]> = {}
  for (const m of filtradas) {
    let keys = aniosDe(m).map(String)
    if (keys.length === 0) keys = ["sin-anio"]
    if (anio) keys = keys.filter((k) => k === anio)
    for (const k of keys) (porAnio[k] ??= []).push(m)
  }
  const grupos = Object.entries(porAnio).sort(([a], [b]) => {
    if (a === "sin-anio") return 1
    if (b === "sin-anio") return -1
    return Number(a) - Number(b)
  })

  const inputCls = "rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar materia o código…"
            className={`${inputCls} w-full pl-8`} />
        </div>
        <select value={diseno} onChange={(e) => setDiseno(e.target.value)} className={inputCls}>
          <option value="">Todos los diseños</option>
          <option value="vigente">Vigente (nuevo)</option>
          <option value="anterior">Anterior</option>
          <option value="comun">Común</option>
        </select>
        <select value={anio} onChange={(e) => setAnio(e.target.value)} className={inputCls}>
          <option value="">Todos los años</option>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={String(n)}>{n}° año</option>)}
          <option value="sin-anio">Sin año</option>
        </select>
        {(q || diseno || anio) && (
          <button onClick={() => { setQ(""); setDiseno(""); setAnio("") }}
            className="text-xs text-muted-foreground hover:text-primary underline">Limpiar</button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{filtradas.length} de {materias.length}</span>
      </div>

      {grupos.length === 0 ? (
        <div className="bg-card rounded-lg border border-border py-10 text-center">
          <p className="text-sm text-muted-foreground">Sin materias que coincidan con el filtro.</p>
        </div>
      ) : (
        grupos.map(([anioKey, items]) => (
          <div key={anioKey}>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-2">
              {anioKey === "sin-anio" ? "Sin año asignado" : `${anioKey}° año`}
              <span className="text-[10px] font-medium text-muted-foreground normal-case">
                {items.length} materia{items.length !== 1 ? "s" : ""}
              </span>
            </h4>
            <div className="bg-card rounded-lg border border-border divide-y divide-border">
              {items.map((m) => (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  {m.codigo && (
                    <span className="text-xs font-mono bg-muted text-foreground px-2 py-0.5 rounded min-w-[3rem] text-center">
                      {m.codigo}
                    </span>
                  )}
                  <span className="text-sm font-medium text-foreground flex-1">
                    {m.nombre}
                    {m.es_global && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded font-semibold bg-info-muted text-info">GLOBAL</span>
                    )}
                    {m.materia_padre_id && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded font-medium bg-muted text-muted-foreground">
                        parte de {nombrePorId.get(m.materia_padre_id) ?? "—"}
                      </span>
                    )}
                  </span>
                  {m.diseno && DISENO_STYLE[m.diseno] && (
                    <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${DISENO_STYLE[m.diseno].cls}`}>
                      {DISENO_STYLE[m.diseno].label}
                    </span>
                  )}
                  {m.campo && CAMPO_LABEL[m.campo] && (
                    <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${CAMPO_STYLE[m.campo] ?? "bg-muted text-muted-foreground"}`}>
                      {CAMPO_LABEL[m.campo]}
                    </span>
                  )}
                  <MateriaAcciones materia={m} globales={globales} />
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
