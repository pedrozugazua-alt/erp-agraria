"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { Actividad } from "@/lib/queries/academico"

// Tipo de actividad -> clases de token (antes eran hex en style={{}}, así que
// el calendario no seguía el tema).
const TIPO_STYLE: Record<string, { cls: string; dot: string }> = {
  "práctica":   { cls: "bg-success-muted text-success", dot: "bg-success" },
  "evaluación": { cls: "bg-warning-muted text-warning", dot: "bg-warning" },
  "salida":     { cls: "bg-info-muted text-info",       dot: "bg-info" },
  "tarea":      { cls: "bg-muted text-foreground",      dot: "bg-muted-foreground" },
}
const DEFAULT_STYLE = { cls: "bg-muted text-foreground", dot: "bg-muted-foreground" }

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

function buildGrid(year: number, month: number): (Date | null)[][] {
  const firstDay = new Date(Date.UTC(year, month - 1, 1))
  const lastDay = new Date(Date.UTC(year, month, 0))
  // Monday = 0
  const startDow = (firstDay.getUTCDay() + 6) % 7
  const weeks: (Date | null)[][] = []
  let week: (Date | null)[] = Array(startDow).fill(null)
  for (let d = 1; d <= lastDay.getUTCDate(); d++) {
    week.push(new Date(Date.UTC(year, month - 1, d)))
    if (week.length === 7) { weeks.push(week); week = [] }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null)
    weeks.push(week)
  }
  return weeks
}

function buildActsByDate(actividades: Actividad[]): Record<string, Actividad[]> {
  const map: Record<string, Actividad[]> = {}
  for (const a of actividades) {
    const start = new Date(a.fecha + "T00:00:00Z")
    const end = a.fecha_fin ? new Date(a.fecha_fin + "T00:00:00Z") : start
    let cur = start
    while (cur <= end) {
      const key = cur.toISOString().split("T")[0]
      if (!map[key]) map[key] = []
      map[key].push(a)
      cur = new Date(cur.getTime() + 86400000)
    }
  }
  return map
}

function fmtMes(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`
}

interface Props {
  actividades: Actividad[]
  mes: string // YYYY-MM
}

export function CalendarioActividades({ actividades, mes }: Props) {
  const router = useRouter()
  const [yearStr, monthStr] = mes.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)

  const prevMes = (() => {
    const d = new Date(Date.UTC(year, month - 2, 1))
    return fmtMes(d.getUTCFullYear(), d.getUTCMonth() + 1)
  })()
  const nextMes = (() => {
    const d = new Date(Date.UTC(year, month, 1))
    return fmtMes(d.getUTCFullYear(), d.getUTCMonth() + 1)
  })()

  const navigate = (newMes: string) =>
    conCarga(router).push(`/actividades?view=calendario&mes=${newMes}`)

  const grid = buildGrid(year, month)
  const actsByDate = buildActsByDate(actividades)

  const todayStr = new Date().toISOString().split("T")[0]

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header mes */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">

        <button
          onClick={() => navigate(prevMes)}
          className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <h3 className="text-sm font-semibold text-foreground">
          {MESES[month - 1]} {year}
        </h3>
        <button
          onClick={() => navigate(nextMes)}
          className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Calendario con scroll horizontal en mobile */}
      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          {/* Cabecera días */}
          <div className="grid grid-cols-7 border-b border-border">
            {DIAS.map((d) => (
              <div key={d} className="py-2 text-center text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                {d}
              </div>
            ))}
          </div>

          {/* Grilla semanas */}
          <div className="divide-y divide-border">
            {grid.map((week, wi) => (
              <div key={wi} className="grid grid-cols-7 divide-x divide-border">
            {week.map((day, di) => {
              if (!day) {
                return <div key={di} className="min-h-[90px] bg-muted/50" />
              }
              const dateStr = day.toISOString().split("T")[0]
              const acts = actsByDate[dateStr] ?? []
              const isToday = dateStr === todayStr
              const isPast = dateStr < todayStr
              const isCurrentMonth = day.getUTCMonth() + 1 === month

              return (
                <div
                  key={di}
                  className={`min-h-[90px] p-1.5 flex flex-col gap-1 ${isPast && !isToday ? "bg-muted/50" : "bg-card"}`}
                >
                  <span
                    className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full shrink-0 ${
                      isToday
                        ? "bg-primary text-white"
                        : isCurrentMonth
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {day.getUTCDate()}
                  </span>

                  {acts.slice(0, 3).map((a) => {
                    const style = TIPO_STYLE[a.tipo ?? ""] ?? DEFAULT_STYLE
                    return (
                      <span
                        key={a.id}
                        title={a.titulo}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] leading-tight font-medium ${style.cls}`}
                      >
                        {a.titulo}
                      </span>
                    )
                  })}

                  {acts.length > 3 && (
                    <span className="text-[10px] text-muted-foreground px-1">
                      +{acts.length - 3} más
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-t border-border flex-wrap">
        {Object.entries(TIPO_STYLE).map(([tipo, style]) => (
          <span key={tipo} className="flex items-center gap-1 text-label">
            <span className={`inline-block size-2.5 rounded-sm ${style.dot}`} />
            <span className="font-medium capitalize">{tipo}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
