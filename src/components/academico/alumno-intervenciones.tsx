"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { HandHeart, Pencil, Trash2, Users, CalendarClock, FileText, X, Plus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { guardarIntervencion, eliminarIntervencion } from "@/lib/actions/intervenciones"
import { MOTIVOS_INTERVENCION, motivoLabel, type ParticipanteIntervencion } from "@/lib/intervenciones-config"
import type { Intervencion } from "@/lib/queries/intervenciones"
import { ROL_LABELS } from "@/lib/nav"
import type { AppRole } from "@/types/database"
import { cn, fmtFecha } from "@/lib/utils"

const INPUT = "w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
const rolLabel = (r: string) => ROL_LABELS[r as AppRole] ?? r

export interface StaffOption { user_id: string; nombre: string; apellido: string; rol: string }

interface Props {
  alumnoId: string
  alumnoNombre: string
  cicloId: string | null
  items: Intervencion[]
  tablaFaltante: boolean
  staff: StaffOption[]
  yo: string
  hoy: string
  puedeRegistrar: boolean
  abrirNueva?: boolean
  sugerencia?: string | null
}

type Form = {
  id?: string; fecha: string; motivo: string; situacion: string; acciones: string; acuerdos: string
  seguimientoFecha: string; participantes: ParticipanteIntervencion[]; otros: string
}

export function AlumnoIntervenciones({ alumnoId, alumnoNombre, cicloId, items, tablaFaltante, staff, yo, hoy, puedeRegistrar, abrirNueva, sugerencia }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [verbo, setVerbo] = useState<string>("")

  const participanteDe = (s: StaffOption): ParticipanteIntervencion => ({ user_id: s.user_id, nombre: `${s.apellido}, ${s.nombre}`, rol: s.rol })
  const vacio = (): Form => {
    const mio = staff.find((s) => s.user_id === yo)
    return {
      fecha: hoy, motivo: sugerencia ?? "", situacion: "", acciones: "", acuerdos: "", seguimientoFecha: "",
      participantes: mio ? [participanteDe(mio)] : [], otros: "",
    }
  }
  const [form, setForm] = useState<Form | null>(abrirNueva && puedeRegistrar && !tablaFaltante ? vacio() : null)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const toggleParticipante = (s: StaffOption) => {
    if (!form) return
    const ya = form.participantes.some((p) => p.user_id === s.user_id && p.rol === s.rol)
    set("participantes", ya
      ? form.participantes.filter((p) => !(p.user_id === s.user_id && p.rol === s.rol))
      : [...form.participantes, participanteDe(s)])
  }

  const guardar = () => {
    if (!form) return
    startTransition(async () => {
      const r = await guardarIntervencion({
        id: form.id, alumnoId, cicloId, fecha: form.fecha, motivo: form.motivo, situacion: form.situacion,
        acciones: form.acciones, acuerdos: form.acuerdos, seguimientoFecha: form.seguimientoFecha || null,
        participantes: form.participantes, otrosParticipantes: form.otros,
      })
      if (r?.error) { toast.error(r.error); return }
      toast.success(form.id ? "Intervención actualizada" : "Intervención registrada")
      setForm(null)
      router.refresh()
    })
  }

  const borrar = (it: Intervencion) => {
    if (!confirm("¿Eliminar esta intervención?")) return
    startTransition(async () => {
      const r = await eliminarIntervencion(it.id, alumnoId)
      if (r?.error) toast.error(r.error); else { toast.success("Eliminada"); router.refresh() }
    })
  }

  // Staff agrupado por rol para elegir rápido
  const porRol = new Map<string, StaffOption[]>()
  for (const s of staff) porRol.set(s.rol, [...(porRol.get(s.rol) ?? []), s])
  const q = verbo.toLowerCase().trim()

  return (
    <div className="space-y-3">
      {tablaFaltante && (
        <div className="rounded-lg border border-warning/40 bg-warning-muted px-4 py-3 text-sm text-warning">
          Falta crear la tabla de intervenciones: correr <code>supabase/migrations/20261030_intervenciones_alumno.sql</code> en Supabase.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {items.length ? `${items.length} intervención${items.length !== 1 ? "es" : ""} registrada${items.length !== 1 ? "s" : ""}` : "Sin intervenciones registradas."}
        </p>
        {puedeRegistrar && !tablaFaltante && (
          <Button onClick={() => setForm(vacio())} className="gap-1.5"><HandHeart className="size-4" /> Nueva intervención</Button>
        )}
      </div>

      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.id} className="rounded-xl border border-border border-l-4 border-l-info bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">{motivoLabel(it.motivo)}</p>
                <p className="text-xs text-muted-foreground">{fmtFecha(it.fecha, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</p>
              </div>
              {puedeRegistrar && (
                <div className="flex gap-1">
                  <Link href={`/actas/nueva?alumnoId=${alumnoId}&tipo=reunion_familia`} title="Labrar acta"
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><FileText className="size-4" /></Link>
                  <button type="button" title="Editar" onClick={() => setForm({
                    id: it.id, fecha: it.fecha, motivo: it.motivo, situacion: it.situacion ?? "", acciones: it.acciones ?? "",
                    acuerdos: it.acuerdos ?? "", seguimientoFecha: it.seguimiento_fecha ?? "", participantes: it.participantes ?? [], otros: it.otros_participantes ?? "",
                  })} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="size-4" /></button>
                  <button type="button" title="Eliminar" onClick={() => borrar(it)} disabled={pending}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
                </div>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Users className="mr-0.5 size-4 text-muted-foreground" />
              {(it.participantes ?? []).map((p) => (
                <span key={`${p.user_id}-${p.rol}`} className="rounded-full bg-info-muted px-2 py-0.5 text-label text-info">
                  {p.nombre} <span className="opacity-70">· {rolLabel(p.rol)}</span>
                </span>
              ))}
              {it.otros_participantes && <span className="rounded-full bg-muted px-2 py-0.5 text-label text-foreground">{it.otros_participantes}</span>}
            </div>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
              {it.situacion && <div><dt className="text-label font-semibold uppercase text-muted-foreground">Situación</dt><dd className="whitespace-pre-line text-foreground">{it.situacion}</dd></div>}
              {it.acciones && <div><dt className="text-label font-semibold uppercase text-muted-foreground">Qué se hizo</dt><dd className="whitespace-pre-line text-foreground">{it.acciones}</dd></div>}
              {it.acuerdos && <div><dt className="text-label font-semibold uppercase text-muted-foreground">Acuerdos</dt><dd className="whitespace-pre-line text-foreground">{it.acuerdos}</dd></div>}
            </dl>
            {it.seguimiento_fecha && (
              <p className={cn("mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-label font-medium",
                it.seguimiento_fecha <= hoy ? "bg-warning-muted text-warning" : "bg-muted text-muted-foreground")}>
                <CalendarClock className="size-3.5" /> Seguimiento: {fmtFecha(it.seguimiento_fecha)}
              </p>
            )}
          </div>
        ))}
      </div>

      <Dialog open={form != null} onOpenChange={(o) => { if (!o) setForm(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar intervención" : "Intervención institucional"}</DialogTitle>
            <p className="text-xs text-muted-foreground">Alumno/a: <b className="text-foreground">{alumnoNombre}</b></p>
          </DialogHeader>
          {form && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-muted-foreground">Fecha de la intervención</span>
                  <input type="date" max={hoy} value={form.fecha} onChange={(e) => set("fecha", e.target.value)} className={INPUT} />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-muted-foreground">Motivo</span>
                  <select value={form.motivo} onChange={(e) => set("motivo", e.target.value)} className={INPUT}>
                    <option value="">— elegir —</option>
                    {MOTIVOS_INTERVENCION.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                </label>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Quiénes intervinieron</span>
                <div className="flex min-h-10 flex-wrap gap-1 rounded-lg border border-border bg-background p-1.5">
                  {form.participantes.length === 0 && <span className="px-1.5 py-1 text-xs text-muted-foreground">Elegí abajo uno o varios</span>}
                  {form.participantes.map((p) => (
                    <span key={`${p.user_id}-${p.rol}`} className="inline-flex items-center gap-1 rounded-full bg-info px-2 py-1 text-xs text-white">
                      {p.nombre} · {rolLabel(p.rol)}
                      <button type="button" aria-label="Quitar" onClick={() => set("participantes", form.participantes.filter((x) => x !== p))}><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
                <input value={verbo} onChange={(e) => setVerbo(e.target.value)} placeholder="Buscar en el equipo (nombre o rol)…" className={INPUT} />
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2">
                  {[...porRol.entries()].map(([rol, lista]) => {
                    const vis = lista.filter((s) => !q || `${s.apellido} ${s.nombre} ${rolLabel(rol)}`.toLowerCase().includes(q))
                    if (!vis.length) return null
                    return (
                      <div key={rol}>
                        <p className="text-label font-semibold uppercase text-muted-foreground">{rolLabel(rol)}</p>
                        <div className="flex flex-wrap gap-1">
                          {vis.map((s) => {
                            const on = form.participantes.some((p) => p.user_id === s.user_id && p.rol === s.rol)
                            return (
                              <button key={`${s.user_id}-${rol}`} type="button" onClick={() => toggleParticipante(s)}
                                className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-info bg-info-muted text-info" : "border-border hover:bg-muted")}>
                                {on ? "✓ " : <Plus className="mr-0.5 inline size-3" />}{s.apellido}, {s.nombre}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <input value={form.otros} onChange={(e) => set("otros", e.target.value)}
                  placeholder="Otros presentes (familia, equipo externo…) — opcional" className={INPUT} />
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Situación / motivo detallado</span>
                <textarea rows={3} value={form.situacion} onChange={(e) => set("situacion", e.target.value)} className={INPUT}
                  placeholder="Ej: acumula 18 inasistencias en septiembre sin justificar…" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-muted-foreground">Qué se hizo</span>
                  <textarea rows={3} value={form.acciones} onChange={(e) => set("acciones", e.target.value)} className={INPUT}
                    placeholder="Entrevista con el alumno, llamado a la familia…" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-muted-foreground">Acuerdos / próximos pasos</span>
                  <textarea rows={3} value={form.acuerdos} onChange={(e) => set("acuerdos", e.target.value)} className={INPUT} />
                </label>
              </div>
              <label className="block space-y-1 sm:w-1/2">
                <span className="text-xs font-medium text-muted-foreground">Fecha de seguimiento (opcional)</span>
                <input type="date" value={form.seguimientoFecha} onChange={(e) => set("seguimientoFecha", e.target.value)} className={INPUT} />
              </label>

              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
                <Button onClick={guardar} disabled={pending}>{pending ? "Guardando…" : "Guardar intervención"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
