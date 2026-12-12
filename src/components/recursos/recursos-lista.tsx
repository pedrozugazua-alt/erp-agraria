"use client"

// Lista de recursos con filtros (entorno, estado y búsqueda). Recibe todos los
// recursos del server y filtra/agrupa en el cliente. El alta/edición siguen en
// sus diálogos.

import { useMemo, useState } from "react"
import Link from "next/link"
import { NuevoRecursoDialog, EditarRecursoDialog } from "@/components/recursos/inventario-recurso-dialog"

export interface Recurso {
  id: string
  nombre: string
  tipo: string | null
  cantidad: number
  estado: string | null
  descripcion: string | null
  entorno_id: string | null
  entornos: { nombre: string; tipo: string } | null
}
export interface EntornoItem { id: string; nombre: string; tipo: string }

const ESTADO_CONFIG: Record<string, { dot: string; badge: string; label: string }> = {
  muy_bueno:         { dot: "bg-primary",  badge: "bg-success-muted text-success",   label: "Muy bueno" },
  bueno:             { dot: "bg-primary",  badge: "bg-success-muted text-success",   label: "Bueno" },
  malo:              { dot: "bg-danger",   badge: "bg-danger-muted text-danger",     label: "Malo" },
  regular:           { dot: "bg-amber-400",   badge: "bg-amber-50 text-amber-700",     label: "Regular" },
  deteriorado:       { dot: "bg-red-400",     badge: "bg-red-50 text-red-700",         label: "Deteriorado" },
  fuera_de_servicio: { dot: "bg-muted-foreground",   badge: "bg-muted text-muted-foreground",   label: "Fuera de servicio" },
  operativo:         { dot: "bg-primary",   badge: "bg-success-muted text-success",   label: "Operativo" },
}
function estadoConfig(estado: string | null) {
  return ESTADO_CONFIG[estado ?? ""] ?? { dot: "bg-[#c0b8a8]", badge: "bg-muted text-muted-foreground", label: estado ?? "—" }
}
function isMalo(estado: string | null) {
  return estado === "deteriorado" || estado === "malo" || estado === "fuera_de_servicio"
}

const SELECT_CLS = "rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function RecursosLista({ recursos, entornos }: { recursos: Recurso[]; entornos: EntornoItem[] }) {
  const [fEntorno, setFEntorno] = useState("todos")   // "todos" | "__sin__" | entorno_id
  const [fEstado, setFEstado] = useState("todos")
  const [q, setQ] = useState("")

  const visibles = useMemo(() => recursos.filter((r) => {
    if (fEntorno === "__sin__" && r.entorno_id) return false
    if (fEntorno !== "todos" && fEntorno !== "__sin__" && r.entorno_id !== fEntorno) return false
    if (fEstado !== "todos" && (r.estado ?? "") !== fEstado) return false
    if (q.trim() && !(`${r.nombre} ${r.descripcion ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))) return false
    return true
  }), [recursos, fEntorno, fEstado, q])

  // Agrupar por tipo
  const porTipo = useMemo(() => visibles.reduce<Record<string, Recurso[]>>((acc, r) => {
    const key = r.tipo ?? "Sin categoría"
    ;(acc[key] ??= []).push(r)
    return acc
  }, {}), [visibles])

  // Estadísticas (sobre lo visible)
  const totalItems = visibles.reduce((s, r) => s + r.cantidad, 0)
  const countBuenos = visibles.filter((r) => r.estado === "bueno" || r.estado === "operativo").length
  const countRegulares = visibles.filter((r) => r.estado === "regular").length
  const countMalos = visibles.filter((r) => isMalo(r.estado)).length

  const hayFiltro = fEntorno !== "todos" || fEstado !== "todos" || q.trim() !== ""

  return (
    <div className="space-y-6">
      {/* Resumen + acción */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="bg-muted rounded-lg px-4 py-2 text-center min-w-[72px]">
            <p className="text-xl font-mono font-semibold text-foreground">{totalItems}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">total</p>
          </div>
          {countBuenos > 0 && (
            <div className="flex items-center gap-2 bg-success-muted rounded-lg px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-sm font-medium text-success">{countBuenos} en buen estado</span>
            </div>
          )}
          {countRegulares > 0 && (
            <div className="flex items-center gap-2 bg-amber-50 rounded-lg px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-sm font-medium text-amber-700">{countRegulares} regular{countRegulares !== 1 ? "es" : ""}</span>
            </div>
          )}
          {countMalos > 0 && (
            <div className="flex items-center gap-2 bg-red-50 rounded-lg px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              <span className="text-sm font-medium text-red-700">{countMalos} requieren atención</span>
            </div>
          )}
        </div>
        <NuevoRecursoDialog entornos={entornos} />
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar recurso…"
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 w-44"
        />
        {entornos.length > 1 && (
          <select value={fEntorno} onChange={(e) => setFEntorno(e.target.value)} className={SELECT_CLS}>
            <option value="todos">Todos los entornos</option>
            {entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            <option value="__sin__">Sin entorno asignado</option>
          </select>
        )}
        <select value={fEstado} onChange={(e) => setFEstado(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todos los estados</option>
          <option value="muy_bueno">Muy bueno</option>
          <option value="bueno">Bueno</option>
          <option value="operativo">Operativo</option>
          <option value="regular">Regular</option>
          <option value="malo">Malo</option>
          <option value="deteriorado">Deteriorado</option>
          <option value="fuera_de_servicio">Fuera de servicio</option>
        </select>
        {hayFiltro && (
          <button type="button" onClick={() => { setFEntorno("todos"); setFEstado("todos"); setQ("") }}
            className="text-xs text-primary hover:text-success font-medium">Limpiar</button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{visibles.length} de {recursos.length}</span>
      </div>

      {/* Vacío */}
      {recursos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-foreground mb-1">Sin recursos registrados</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Agregá la maquinaria, herramientas e insumos disponibles en la escuela.</p>
        </div>
      ) : visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-12 bg-card rounded-lg border border-border">
          Ningún recurso coincide con el filtro.
        </p>
      ) : (
        Object.entries(porTipo).map(([tipo, items]) => (
          <section key={tipo}>
            <div className="flex items-center gap-3 mb-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tipo}</h3>
              <span className="text-xs text-muted-foreground">{items.length} ítem{items.length !== 1 ? "s" : ""}</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            <div className="grid gap-2">
              {items.map((r) => {
                const cfg = estadoConfig(r.estado)
                const malo = isMalo(r.estado)
                return (
                  <div key={r.id} className={`bg-card border rounded-xl overflow-hidden flex items-stretch transition-shadow hover:shadow-sm ${malo ? "border-red-200" : "border-border"}`}>
                    <div className={`w-1 shrink-0 ${cfg.dot}`} />
                    <div className="flex-1 flex items-center gap-4 px-4 py-3 min-w-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{r.nombre}</p>
                        {r.descripcion && <p className="text-xs text-muted-foreground truncate mt-0.5">{r.descripcion}</p>}
                        {r.entorno_id && r.entornos && (
                          <Link href={`/entornos/${r.entorno_id}`} className="text-[10px] text-muted-foreground mt-1 hover:text-primary hover:underline flex items-center gap-0.5 w-fit">
                            📍 {r.entornos.nombre}
                          </Link>
                        )}
                      </div>
                      <div className="text-center shrink-0 hidden sm:block">
                        <p className="text-2xl font-mono font-semibold text-foreground leading-none">{r.cantidad}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{r.cantidad === 1 ? "unidad" : "unidades"}</p>
                      </div>
                      <div className="shrink-0">
                        <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${cfg.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {cfg.label}
                        </span>
                      </div>
                      <div className="text-center shrink-0 sm:hidden">
                        <p className="text-lg font-mono font-semibold text-foreground">{r.cantidad}</p>
                      </div>
                      <EditarRecursoDialog
                        recurso={{ id: r.id, nombre: r.nombre, tipo: r.tipo, cantidad: r.cantidad, estado: r.estado, descripcion: r.descripcion, entorno_id: r.entorno_id }}
                        entornos={entornos}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
