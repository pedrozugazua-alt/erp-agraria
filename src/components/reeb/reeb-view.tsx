"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2, Flag, ChevronDown, ChevronUp } from "lucide-react"
import {
  crearCasoReeb, cambiarEstadoCaso, eliminarCasoReeb, agregarSeguimiento, eliminarSeguimiento,
} from "@/lib/actions/reeb"
import {
  ESTADOS_CASO, estadoCasoConfig, TIPOS_SEGUIMIENTO, tipoSeguimientoConfig,
  type EstadoCaso, type TipoSeguimiento,
} from "@/lib/reeb-config"
import type { ReebCaso } from "@/lib/queries/reeb"

interface Sugerencia { id: string; nombre: string; pct: number }
interface Props {
  casos: ReebCaso[]
  abiertos: number
  enSeguimiento: number
  cerrados: number
  sugMaterias: Sugerencia[]
  sugDocentes: Sugerencia[]
  materias: { id: string; nombre: string }[]
  docentes: { id: string; label: string }[]
  cicloId: string
  puedeEditar: boolean
}

const SELECT = "text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function ReebView({
  casos, abiertos, enSeguimiento, cerrados, sugMaterias, sugDocentes, materias, docentes, cicloId, puedeEditar,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showForm, setShowForm] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)

  function run(fn: () => Promise<{ error?: string } | null>, okMsg?: string) {
    startTransition(async () => {
      const res = await fn()
      if (res?.error) toast.error(res.error)
      else { if (okMsg) toast.success(okMsg); router.refresh() }
    })
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Stat label="Abiertos" value={abiertos} cls="bg-danger-muted border-danger/30 text-danger" />
        <Stat label="En seguimiento" value={enSeguimiento} cls="bg-warning-muted border-warning/30 text-warning" />
        <Stat label="Cerrados" value={cerrados} cls="bg-success-muted border-success/30 text-success" />
      </div>

      {/* Sugerencias automáticas */}
      {puedeEditar && (sugMaterias.length > 0 || sugDocentes.length > 0) && (
        <section className="bg-info-muted border border-info/30 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-info uppercase tracking-wide mb-3 flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5" /> Sugerencias para REEB (mayor desaprobación)
          </h3>
          <div className="space-y-3">
            {sugMaterias.length > 0 && (
              <div>
                <p className="text-label text-muted-foreground mb-1.5">Materias</p>
                <div className="flex flex-wrap gap-2">
                  {sugMaterias.map((m) => (
                    <button
                      key={m.id}
                      disabled={isPending}
                      onClick={() => run(() => crearCasoReeb({ cicloId, materiaId: m.id, pctDesaprobacion: m.pct, motivo: `Desaprobación del ${m.pct}%` }), "Materia marcada para REEB")}
                      className="inline-flex items-center gap-1.5 text-xs bg-card border border-info/30 rounded-full pl-3 pr-2 py-1 hover:bg-info-muted"
                    >
                      <span className="text-foreground">{m.nombre}</span>
                      <span className="text-danger font-semibold">{m.pct}%</span>
                      <Plus className="w-3.5 h-3.5 text-info" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {sugDocentes.length > 0 && (
              <div>
                <p className="text-label text-muted-foreground mb-1.5">Docentes</p>
                <div className="flex flex-wrap gap-2">
                  {sugDocentes.map((d) => (
                    <button
                      key={d.id}
                      disabled={isPending}
                      onClick={() => run(() => crearCasoReeb({ cicloId, docenteId: d.id, pctDesaprobacion: d.pct, motivo: `Desaprobación del ${d.pct}%` }), "Docente marcado para REEB")}
                      className="inline-flex items-center gap-1.5 text-xs bg-card border border-info/30 rounded-full pl-3 pr-2 py-1 hover:bg-info-muted"
                    >
                      <span className="text-foreground">{d.nombre}</span>
                      <span className="text-danger font-semibold">{d.pct}%</span>
                      <Plus className="w-3.5 h-3.5 text-info" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Alta manual */}
      {puedeEditar && (
        <div className="flex justify-end">
          <button onClick={() => setShowForm((s) => !s)} className="inline-flex items-center gap-1.5 text-sm font-medium bg-info hover:bg-info text-white px-3 py-1.5 rounded-lg">
            <Plus className="w-4 h-4" /> Nuevo caso manual
          </button>
        </div>
      )}
      {showForm && puedeEditar && (
        <NuevoCasoForm
          materias={materias}
          docentes={docentes}
          disabled={isPending}
          onCancel={() => setShowForm(false)}
          onSubmit={(materiaId, docenteId, motivo) =>
            run(() => crearCasoReeb({ cicloId, materiaId, docenteId, motivo }).then((r) => { if (!r?.error) setShowForm(false); return r }), "Caso creado")
          }
        />
      )}

      {/* Lista de casos */}
      <section>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Casos REEB ({casos.length})</h3>
        {casos.length === 0 ? (
          <div className="py-12 text-center bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">No hay casos REEB. Marcá una materia/docente desde las sugerencias.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {casos.map((c) => {
              const ec = estadoCasoConfig(c.estado)
              const abierto = expandido === c.id
              const target = c.materia_nombre
                ? `Materia: ${c.materia_nombre}`
                : c.docente_nombre
                  ? `Docente: ${c.docente_nombre}`
                  : "Caso"
              return (
                <div key={c.id} className="bg-card rounded-lg border border-border border-l-4 border-l-[#7c3aed]">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {target}
                        {c.docente_nombre && c.materia_nombre ? ` · ${c.docente_nombre}` : ""}
                      </p>
                      <p className="text-label text-muted-foreground">
                        {c.curso_label ? `${c.curso_label} · ` : ""}
                        {c.pct_desaprobacion != null ? `${c.pct_desaprobacion}% desaprob. · ` : ""}
                        {c.motivo ?? "Sin motivo"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {puedeEditar ? (
                        <select
                          value={c.estado}
                          onChange={(e) => run(() => cambiarEstadoCaso(c.id, e.target.value as EstadoCaso))}
                          disabled={isPending}
                          className={`text-xs rounded-md border-0 px-2 py-1 font-semibold ${ec.badge}`}
                        >
                          {ESTADOS_CASO.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      ) : (
                        <span className={`text-xs px-2 py-0.5 rounded font-semibold ${ec.badge}`}>{ec.label}</span>
                      )}
                      <button onClick={() => setExpandido(abierto ? null : c.id)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                        {c.seguimientos.length} segto.{c.seguimientos.length !== 1 ? "s" : ""}
                        {abierto ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      {puedeEditar && (
                        <button onClick={() => { if (confirm("¿Eliminar el caso y su seguimiento?")) run(() => eliminarCasoReeb(c.id), "Caso eliminado") }} title="Eliminar caso" className="p-1.5 rounded-md hover:bg-red-50 text-muted-foreground hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {abierto && (
                    <div className="border-t border-border px-4 py-3 space-y-3 bg-[#fcfbfe]">
                      {c.seguimientos.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Sin seguimiento todavía.</p>
                      ) : (
                        <ul className="space-y-2">
                          {c.seguimientos.map((s) => {
                            const tc = tipoSeguimientoConfig(s.tipo)
                            return (
                              <li key={s.id} className="flex items-start gap-2 text-sm">
                                <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold mt-0.5 shrink-0" style={{ background: `${tc.color}1a`, color: tc.color }}>
                                  {tc.label}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-foreground">{s.descripcion}</p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {new Date(s.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
                                    {s.autor ? ` · ${s.autor}` : ""}
                                  </p>
                                </div>
                                {puedeEditar && (
                                  <button onClick={() => run(() => eliminarSeguimiento(s.id))} title="Quitar" className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 shrink-0">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                      {puedeEditar && (
                        <SeguimientoForm
                          disabled={isPending}
                          onSubmit={(fecha, tipo, desc) => run(() => agregarSeguimiento({ casoId: c.id, fecha, tipo, descripcion: desc }), "Seguimiento agregado")}
                        />
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className={`rounded-lg border p-4 shadow-sm ${cls}`}>
      <p className="text-xs text-muted-foreground mb-2">{label}</p>
      <p className="text-2xl font-semibold font-mono">{value}</p>
    </div>
  )
}

function NuevoCasoForm({
  materias, docentes, disabled, onCancel, onSubmit,
}: {
  materias: { id: string; nombre: string }[]
  docentes: { id: string; label: string }[]
  disabled: boolean
  onCancel: () => void
  onSubmit: (materiaId: string | null, docenteId: string | null, motivo: string | null) => void
}) {
  const [materiaId, setMateriaId] = useState("")
  const [docenteId, setDocenteId] = useState("")
  const [motivo, setMotivo] = useState("")
  return (
    <div className="bg-card rounded-lg border border-border p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Materia</span>
        <select value={materiaId} onChange={(e) => setMateriaId(e.target.value)} className={`${SELECT} w-full`}>
          <option value="">— Opcional —</option>
          {materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Docente</span>
        <select value={docenteId} onChange={(e) => setDocenteId(e.target.value)} className={`${SELECT} w-full`}>
          <option value="">— Opcional —</option>
          {docentes.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Motivo</span>
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Opcional…" className={`${SELECT} w-full`} />
      </label>
      <div className="sm:col-span-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="text-sm px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted">Cancelar</button>
        <button
          type="button"
          disabled={disabled || (!materiaId && !docenteId)}
          onClick={() => onSubmit(materiaId || null, docenteId || null, motivo || null)}
          className="text-sm font-medium bg-info hover:bg-info text-white px-4 py-1.5 rounded-lg disabled:opacity-50"
        >
          Crear caso
        </button>
      </div>
    </div>
  )
}

function SeguimientoForm({
  disabled, onSubmit,
}: {
  disabled: boolean
  onSubmit: (fecha: string | null, tipo: TipoSeguimiento, desc: string) => void
}) {
  const [fecha, setFecha] = useState("")
  const [tipo, setTipo] = useState<TipoSeguimiento>("reunion")
  const [desc, setDesc] = useState("")
  return (
    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end pt-1">
      <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${SELECT}`} />
      <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoSeguimiento)} className={SELECT}>
        {TIPOS_SEGUIMIENTO.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descripción del acuerdo / reunión / observación…" className={`${SELECT} flex-1`} />
      <button
        type="button"
        disabled={disabled || !desc.trim()}
        onClick={() => { onSubmit(fecha || null, tipo, desc); setDesc("") }}
        className="text-sm font-medium bg-primary hover:bg-primary text-white px-3 py-1.5 rounded-lg disabled:opacity-50 shrink-0"
      >
        Agregar
      </button>
    </div>
  )
}
