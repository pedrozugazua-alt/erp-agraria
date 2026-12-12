"use client"

import { useState } from "react"
import { CheckCircle2, Circle, AlertCircle, Clock, CalendarClock } from "lucide-react"
import { marcarTareaCompletada } from "@/lib/actions/tareas"
import { NuevaTareaDialog } from "./nueva-tarea-dialog"
import type { TareaProgramada } from "@/lib/queries/tareas"

const TIPO_COLOR: Record<string, { cls: string; label: string }> = {
  reproduccion: { cls: "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",       label: "Reproducción" },
  sanidad:      { cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",   label: "Sanidad" },
  alimentacion: { cls: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",           label: "Alimentación" },
  cultivo:      { cls: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",   label: "Cultivo" },
  recambio:     { cls: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300", label: "Recambio" },
  otro:         { cls: "bg-muted text-muted-foreground",                                      label: "Otro" },
}

const PRIORIDAD_COLOR: Record<string, string> = {
  alta:   "text-danger",
  normal: "text-muted-foreground",
  baja:   "text-muted-foreground",
}

function diasLabel(fecha: string): { label: string; urgente: boolean; vencida: boolean } {
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const f = new Date(fecha + "T12:00:00Z")
  const diff = Math.round((f.getTime() - hoy.getTime()) / 86_400_000)
  if (diff < 0) return { label: `Vencida hace ${-diff}d`, urgente: true, vencida: true }
  if (diff === 0) return { label: "Hoy", urgente: true, vencida: false }
  if (diff === 1) return { label: "Mañana", urgente: true, vencida: false }
  if (diff <= 7) return { label: `En ${diff} días`, urgente: false, vencida: false }
  return { label: `En ${diff} días`, urgente: false, vencida: false }
}

function TareaRow({ tarea, entornoId }: { tarea: TareaProgramada; entornoId: string }) {
  const [completando, setCompletando] = useState(false)
  const cfg = TIPO_COLOR[tarea.tipo] ?? TIPO_COLOR.otro
  const { label, urgente, vencida } = diasLabel(tarea.fecha_prevista)

  async function toggleCompletada() {
    setCompletando(true)
    const fd = new FormData()
    fd.append("tarea_id", tarea.id)
    fd.append("entorno_id", entornoId)
    fd.append("completada", tarea.completada ? "false" : "true")
    await marcarTareaCompletada(fd)
    setCompletando(false)
  }

  return (
    <div className={`flex items-start gap-3 px-4 py-3 border-b border-border last:border-0 ${tarea.completada ? "opacity-50" : ""}`}>
      <button
        onClick={toggleCompletada}
        disabled={completando}
        className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
        title={tarea.completada ? "Marcar pendiente" : "Marcar completada"}
      >
        {tarea.completada
          ? <CheckCircle2 className="w-5 h-5 text-primary" />
          : vencida
            ? <AlertCircle className="w-5 h-5 text-danger" />
            : <Circle className="w-5 h-5" />
        }
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <p className={`text-sm font-medium ${tarea.completada ? "line-through text-muted-foreground" : "text-foreground"}`}>
            {tarea.titulo}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${cfg.cls}`}>
              {cfg.label}
            </span>
            {!tarea.completada && (
              <span className={`flex items-center gap-0.5 text-label font-medium tabular ${urgente ? (vencida ? "text-danger" : "text-warning") : "text-muted-foreground"}`}>
                <Clock className="w-3 h-3" />
                {label}
              </span>
            )}
          </div>
        </div>

        {tarea.descripcion && (
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tarea.descripcion}</p>
        )}

        <div className="flex items-center gap-3 mt-1 flex-wrap">
          <span className="text-label text-muted-foreground font-mono">
            {new Date(tarea.fecha_prevista + "T12:00:00Z").toLocaleDateString("es-AR")}
          </span>
          {tarea.origen_descripcion && (
            <span className="text-label text-muted-foreground truncate">
              ↳ {tarea.origen_descripcion}
            </span>
          )}
          {tarea.completada && tarea.fecha_realizada && (
            <span className="text-label text-primary">
              ✓ realizada {new Date(tarea.fecha_realizada + "T12:00:00Z").toLocaleDateString("es-AR")}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

interface Props {
  tareas: TareaProgramada[]
  entornoId: string
  cicloId?: string | null
}

export function TareasTab({ tareas, entornoId, cicloId }: Props) {
  const [mostrarCompletadas, setMostrarCompletadas] = useState(false)

  const pendientes = tareas.filter((t) => !t.completada)
  const completadas = tareas.filter((t) => t.completada)
  const vencidas = pendientes.filter((t) => t.fecha_prevista < new Date().toISOString().split("T")[0])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">
              {pendientes.length} tarea{pendientes.length !== 1 ? "s" : ""} pendiente{pendientes.length !== 1 ? "s" : ""}
            </span>
          </div>
          {vencidas.length > 0 && (
            <span className="text-xs bg-danger-muted text-danger px-2 py-0.5 rounded-full font-medium">
              {vencidas.length} vencida{vencidas.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        <NuevaTareaDialog entornoId={entornoId} cicloId={cicloId} />
      </div>

      {tareas.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-lg border border-border">
          <CalendarClock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Sin tareas programadas</p>
          <p className="text-xs text-muted-foreground mt-1">
            Las tareas se crean automáticamente al registrar servicios, lotes y protocolos,
            o podés agregar una manualmente.
          </p>
        </div>
      ) : (
        <>
          {/* Pending tasks */}
          {pendientes.length > 0 && (
            <div className="bg-card rounded-lg border border-border overflow-hidden">
              {pendientes
                .sort((a, b) => a.fecha_prevista.localeCompare(b.fecha_prevista))
                .map((t) => (
                  <TareaRow key={t.id} tarea={t} entornoId={entornoId} />
                ))}
            </div>
          )}

          {pendientes.length === 0 && (
            <div className="text-center py-8 bg-card rounded-lg border border-border">
              <CheckCircle2 className="w-6 h-6 text-primary mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Todas las tareas completadas</p>
            </div>
          )}

          {/* Completed tasks toggle */}
          {completadas.length > 0 && (
            <div>
              <button
                onClick={() => setMostrarCompletadas(!mostrarCompletadas)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                {mostrarCompletadas ? "Ocultar" : "Ver"} {completadas.length} completada{completadas.length !== 1 ? "s" : ""}
              </button>
              {mostrarCompletadas && (
                <div className="mt-2 bg-card rounded-lg border border-border overflow-hidden">
                  {completadas.map((t) => (
                    <TareaRow key={t.id} tarea={t} entornoId={entornoId} />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
