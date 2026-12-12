"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearEventoAlumno, eliminarEventoAlumno } from "@/lib/actions/alumno-eventos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  GraduationCap, MessageSquare, ShieldAlert, Sparkles, Users, FileText,
  AlertTriangle, ArrowRightCircle, FolderKanban, MessageCircle, Trash2,
  type LucideIcon,
} from "lucide-react"
import type { AlumnoEvento } from "@/lib/queries/alumno-eventos"

interface TipoConfig {
  label: string
  icon: LucideIcon
  color: string
  bg: string
  border: string
}

const TIPO_CONFIG: Record<string, TipoConfig> = {
  acta:                  { label: "Acta",                  icon: FileText,         color: "text-info", bg: "bg-info-muted", border: "border-info/30" },
  observacion:           { label: "Observación",           icon: MessageSquare,    color: "text-info", bg: "bg-info-muted", border: "border-info/30" },
  sancion:               { label: "Sanción",               icon: ShieldAlert,      color: "text-danger", bg: "bg-danger-muted", border: "border-danger/30" },
  felicitacion:          { label: "Felicitación",          icon: Sparkles,         color: "text-warning", bg: "bg-warning-muted", border: "border-warning/30" },
  reunion:               { label: "Reunión",               icon: Users,            color: "text-primary", bg: "bg-success-muted", border: "border-success/30" },
  aprobacion:            { label: "Aprobación",            icon: GraduationCap,    color: "text-success", bg: "bg-success-muted", border: "border-success/30" },
  accidente:             { label: "Accidente",             icon: AlertTriangle,    color: "text-danger", bg: "bg-danger-muted", border: "border-danger/30" },
  cambio_curso:          { label: "Cambio de curso",       icon: ArrowRightCircle, color: "text-info", bg: "bg-info-muted", border: "border-info/30" },
  cambio_institucional:  { label: "Cambio institucional",  icon: ArrowRightCircle, color: "text-info", bg: "bg-info-muted", border: "border-info/30" },
  proyecto:              { label: "Proyecto",              icon: FolderKanban,     color: "text-primary", bg: "bg-success-muted", border: "border-success/30" },
  otro:                  { label: "Otro",                  icon: MessageCircle,    color: "text-muted-foreground", bg: "bg-muted", border: "border-border" },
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

function NuevoEventoDialog({ alumnoId }: { alumnoId: string }) {
  const [result, action, pending] = useActionState(crearEventoAlumno, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Evento registrado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo evento
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar evento en la trayectoria</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="alumno_id" value={alumnoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
              <select name="tipo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {Object.entries(TIPO_CONFIG).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Título <span className="text-red-500">*</span></label>
            <input name="titulo" required placeholder="Ej: Reunión con familia por inasistencias"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción</label>
            <textarea name="descripcion" rows={4} placeholder="Detalle del evento, contexto, acuerdos, próximos pasos..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EventoCard({ ev, alumnoId }: { ev: AlumnoEvento; alumnoId: string }) {
  const cfg = TIPO_CONFIG[ev.tipo] ?? TIPO_CONFIG.otro
  const Icon = cfg.icon
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()

  function handleDelete() {
    const fd = new FormData()
    fd.set("evento_id", ev.id)
    fd.set("alumno_id", alumnoId)
    startDel(async () => { await eliminarEventoAlumno(fd); router.refresh() })
  }

  return (
    <div className={`flex gap-3 group`}>
      {/* Dot + line */}
      <div className="flex flex-col items-center shrink-0">
        <div className={`w-7 h-7 rounded-full ${cfg.bg} border-2 ${cfg.border} flex items-center justify-center shadow-sm`}>
          <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
        </div>
        <div className="mt-1.5 mb-1 w-px flex-1 bg-border" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${cfg.bg} ${cfg.color}`}>
            {cfg.label}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">
            {new Date(ev.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}
          </span>
        </div>
        <p className="text-sm font-medium text-foreground mt-0.5">{ev.titulo}</p>
        {ev.descripcion && (
          <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{ev.descripcion}</p>
        )}
        <div className="flex items-center gap-3 mt-1.5 text-[10px]">
          {ev.responsable_nombre && (
            <span className="text-muted-foreground">por <span className="text-foreground">{ev.responsable_nombre}</span></span>
          )}
          {ev.referencia_tipo && (
            <span className="text-muted-foreground italic">{ev.referencia_tipo}</span>
          )}
          {confirmDelete ? (
            <span className="ml-auto inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
              <span className="text-[10px] text-red-700">¿Eliminar?</span>
              <button onClick={handleDelete} disabled={delPending}
                className="text-[10px] font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
                {delPending ? "…" : "Sí"}
              </button>
              <button onClick={() => setConfirmDelete(false)} className="text-[10px] text-muted-foreground hover:text-foreground ml-0.5">No</button>
            </span>
          ) : (
            <button onClick={() => setConfirmDelete(true)}
              className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-red-600 transition-all"
              title="Eliminar">
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

interface Props {
  alumnoId: string
  eventos: AlumnoEvento[]
}

export function AlumnoTimeline({ alumnoId, eventos }: Props) {
  const [filtroTipo, setFiltroTipo] = useState<string>("")

  const filtrados = filtroTipo ? eventos.filter((e) => e.tipo === filtroTipo) : eventos

  // Agrupar por fecha bucket
  const grupos = new Map<string, { label: string; order: number; items: AlumnoEvento[] }>()
  for (const ev of filtrados) {
    const b = bucketDate(ev.fecha)
    if (!grupos.has(b.key)) grupos.set(b.key, { label: b.label, order: b.order, items: [] })
    grupos.get(b.key)!.items.push(ev)
  }
  const gruposOrd = Array.from(grupos.entries()).sort(([, a], [, b]) => a.order - b.order)

  const tiposPresentes = Array.from(new Set(eventos.map((e) => e.tipo)))

  return (
    <div className="space-y-4">
      {/* Header + acción */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {eventos.length} evento{eventos.length !== 1 ? "s" : ""} en la trayectoria
        </p>
        <NuevoEventoDialog alumnoId={alumnoId} />
      </div>

      {/* Filtros por tipo */}
      {tiposPresentes.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            onClick={() => setFiltroTipo("")}
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
              !filtroTipo ? "bg-primary text-white border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            Todos ({eventos.length})
          </button>
          {tiposPresentes.map((t) => {
            const cfg = TIPO_CONFIG[t] ?? TIPO_CONFIG.otro
            const count = eventos.filter((e) => e.tipo === t).length
            const Icon = cfg.icon
            const isActive = filtroTipo === t
            return (
              <button
                key={t}
                onClick={() => setFiltroTipo(t)}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
                  isActive ? "bg-primary text-white border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"
                }`}
              >
                <Icon className={`w-3 h-3 ${isActive ? "" : cfg.color}`} />
                {cfg.label} ({count})
              </button>
            )
          })}
        </div>
      )}

      {/* Timeline o empty state */}
      {filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center bg-card rounded-lg border border-border">
          <div className="text-3xl mb-2">📜</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">
            {filtroTipo ? "Sin eventos de ese tipo" : "Sin eventos registrados"}
          </h3>
          <p className="text-xs text-muted-foreground">Registrá observaciones, sanciones, reuniones, felicitaciones, accidentes y más.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg p-4 space-y-4">
          {gruposOrd.map(([key, g]) => (
            <div key={key} className="space-y-2">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{g.label}</h3>
                <div className="flex-1 h-px bg-muted" />
                <span className="text-[10px] text-muted-foreground font-mono">{g.items.length}</span>
              </div>
              {g.items.map((ev) => (
                <EventoCard key={ev.id} ev={ev} alumnoId={alumnoId} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
