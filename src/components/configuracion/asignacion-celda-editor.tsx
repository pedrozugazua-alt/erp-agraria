"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Plus, X, Clock, Users, ChevronDown, ChevronRight, Trash2 } from "lucide-react"
import { agregarClase, eliminarHorario, crearGrupo, eliminarGrupo, setIntegrante } from "@/lib/actions/configuracion"
import type { AsignacionDocenteDetalle, Grupo, Materia, Curso, AlumnoRoster } from "@/lib/queries/academico"
import { toast } from "sonner"

const DIAS: [number, string, string][] = [
  [1, "Lunes", "Lun"], [2, "Martes", "Mar"], [3, "Miércoles", "Mié"],
  [4, "Jueves", "Jue"], [5, "Viernes", "Vie"], [6, "Sábado", "Sáb"],
]
const diaCorto = (d: number) => DIAS.find((x) => x[0] === d)?.[2] ?? "?"
const hhmm = (t: string) => t.slice(0, 5)
// Nombre por defecto de un grupo nuevo: A, B, C… (Grupo N si se pasa de la Z)
const letraGrupo = (n: number) => (n < 26 ? String.fromCharCode(65 + n) : `Grupo ${n + 1}`)

interface Docente { id: string; nombre: string; apellido: string }

interface Clase {
  horario_id: string
  dia_semana: number
  hora_inicio: string
  hora_fin: string
  aula: string | null
  docente_apellido: string
  docente_nombre: string
  grupo_id: string | null
}

interface Props {
  cicloId: string
  curso: Curso
  materia: Materia
  asignaciones: AsignacionDocenteDetalle[]
  grupos: Grupo[]            // grupos de esta materia en este curso
  roster: AlumnoRoster[]     // alumnos del curso
  docentes: Docente[]
}

type Run = (fn: () => Promise<{ error?: string } | null>) => void

export function AsignacionCeldaEditor({ cicloId, curso, materia, asignaciones, grupos, roster, docentes }: Props) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const nombreGrupo = (id: string | null) =>
    id ? grupos.find((g) => g.id === id)?.nombre ?? "Grupo" : null

  const clases: Clase[] = asignaciones
    .flatMap((a) =>
      a.horarios.map((h) => ({
        horario_id: h.id,
        dia_semana: h.dia_semana,
        hora_inicio: h.hora_inicio,
        hora_fin: h.hora_fin,
        aula: h.aula,
        docente_apellido: a.docente_apellido,
        docente_nombre: a.docente_nombre,
        grupo_id: a.grupo_id,
      }))
    )
    .sort((x, y) => x.dia_semana - y.dia_semana || x.hora_inicio.localeCompare(y.hora_inicio))

  const run: Run = (fn) =>
    startTransition(async () => {
      const r = await fn()
      if (r?.error) toast.error(r.error)
    })

  const docentesUnicos = [...new Set(asignaciones.map((a) => a.docente_apellido))].filter(Boolean)
  const resumen = docentesUnicos.length ? docentesUnicos.join(", ") : null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button
          className={`w-full text-left text-xs rounded border px-2 py-1.5 transition ${
            clases.length || resumen || grupos.length
              ? "border-border bg-muted hover:bg-muted"
              : "border-dashed border-border bg-card hover:border-border text-muted-foreground"
          }`}
        >
          {resumen || grupos.length ? (
            <span className="flex items-center justify-between gap-1">
              <span className="truncate text-foreground font-medium">{resumen ?? `${grupos.length} grupo${grupos.length !== 1 ? "s" : ""}`}</span>
              <span className="flex items-center gap-1 shrink-0">
                {grupos.length > 0 && (
                  <span className="flex items-center gap-0.5 text-[10px] text-warning"><Users className="w-3 h-3" />{grupos.length}</span>
                )}
                {clases.length > 0 && (
                  <span className="flex items-center gap-0.5 text-[10px] text-primary"><Clock className="w-3 h-3" />{clases.length}</span>
                )}
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1"><Plus className="w-3 h-3" /> Asignar</span>
          )}
        </button>
      } />

      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-base">
            {materia.nombre} · {curso.anio_cursada}° {curso.division}
            {curso.turno && <span className="text-muted-foreground font-normal capitalize"> ({curso.turno})</span>}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 max-h-[62vh] overflow-auto pr-1">
          {/* ── Horarios ── */}
          <div className="space-y-2">
            <p className="text-label font-semibold text-muted-foreground uppercase tracking-wide">Horarios</p>
            {clases.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Sin horarios. Agregá día, hora y docente abajo.</p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {clases.map((c) => (
                  <div key={c.horario_id} className="flex items-center gap-2 px-2.5 py-1.5 bg-card">
                    <span className="text-xs font-semibold text-success w-9 shrink-0">{diaCorto(c.dia_semana)}</span>
                    <span className="text-xs text-muted-foreground w-24 shrink-0 tabular-nums">
                      {hhmm(c.hora_inicio)}–{hhmm(c.hora_fin)}
                    </span>
                    <span className="text-xs text-foreground flex-1 truncate">
                      {c.docente_apellido}, {c.docente_nombre}
                      {(c.grupo_id || c.aula) && (
                        <span className="text-[10px] text-muted-foreground">
                          {" · "}
                          {[nombreGrupo(c.grupo_id), c.aula && `Aula ${c.aula}`].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                    <button type="button" disabled={pending}
                      onClick={() => run(() => eliminarHorario(c.horario_id))}
                      className="text-danger hover:text-red-600 disabled:opacity-50 shrink-0" title="Quitar horario">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <AgregarHorario
              grupos={grupos} docentes={docentes} pending={pending}
              onAdd={(docenteId, grupoId, grupoNuevo, dia, ini, fin, aula) =>
                run(() => agregarClase(cicloId, curso.id, materia.id, docenteId, grupoId, grupoNuevo, dia, ini, fin, aula))
              }
            />
          </div>

          {/* ── Grupos y alumnos ── */}
          <GruposAlumnos
            cicloId={cicloId} curso={curso} materia={materia}
            grupos={grupos} roster={roster} pending={pending} run={run}
          />
        </div>

        <div className="flex justify-end pt-1">
          <button type="button" onClick={() => setOpen(false)}
            className="text-xs rounded border border-border px-3 py-1.5 hover:bg-muted">
            Cerrar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Sección: grupos de la materia y sus alumnos ──────────────────────
function GruposAlumnos({ cicloId, curso, materia, grupos, roster, pending, run }: {
  cicloId: string
  curso: Curso
  materia: Materia
  grupos: Grupo[]
  roster: AlumnoRoster[]
  pending: boolean
  run: Run
}) {
  const [nuevo, setNuevo] = useState("")
  const [abierto, setAbierto] = useState<string | null>(null)

  const enAlgunGrupo = new Set(grupos.flatMap((g) => g.alumno_ids))

  const crear = () => {
    const nom = nuevo.trim() || letraGrupo(grupos.length)
    setNuevo("")
    run(() => crearGrupo(cicloId, curso.id, materia.id, nom))
  }

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <p className="text-label font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1">
        <Users className="w-3 h-3" /> Grupos y alumnos
        <span className="text-muted-foreground font-normal normal-case">· {roster.length} alumno{roster.length !== 1 ? "s" : ""} en el curso</span>
      </p>

      {grupos.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">
          Esta materia no está dividida en grupos. Creá uno para repartir alumnos (ej: A, B).
        </p>
      ) : (
        <div className="space-y-1.5">
          {grupos.map((g) => {
            const dentro = new Set(g.alumno_ids)
            const isOpen = abierto === g.id
            return (
              <div key={g.id} className="rounded-lg border border-border bg-muted">
                <div className="flex items-center gap-2 px-2.5 py-1.5">
                  <button type="button" onClick={() => setAbierto(isOpen ? null : g.id)}
                    className="flex items-center gap-1 text-xs font-semibold text-warning flex-1 text-left">
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    {g.nombre}
                    <span className="text-[10px] font-normal text-muted-foreground">({g.alumno_ids.length}/{roster.length})</span>
                  </button>
                  <button type="button" disabled={pending}
                    onClick={() => { if (confirm(`¿Borrar el grupo "${g.nombre}"? Se quitan sus alumnos y horarios.`)) run(() => eliminarGrupo(g.id)) }}
                    className="text-danger hover:text-red-600 disabled:opacity-50" title="Borrar grupo">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isOpen && (
                  <div className="px-2.5 pb-2 space-y-0.5 max-h-52 overflow-auto border-t border-[#eef3ee] pt-1.5">
                    {roster.length === 0 ? (
                      <p className="text-label text-muted-foreground italic">El curso no tiene alumnos inscriptos.</p>
                    ) : (
                      roster.map((al) => {
                        const checked = dentro.has(al.id)
                        const ocupadoEnOtro = !checked && enAlgunGrupo.has(al.id)
                        return (
                          <label key={al.id} className="flex items-center gap-2 text-xs py-0.5 cursor-pointer">
                            <input type="checkbox" checked={checked} disabled={pending}
                              onChange={() => run(() => setIntegrante(g.id, al.id, !checked))}
                              className="accent-primary" />
                            <span className="text-foreground">{al.apellido}, {al.nombre}</span>
                            {ocupadoEnOtro && <span className="text-[9px] text-warning">en otro grupo</span>}
                          </label>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="flex gap-1.5">
        <input type="text" value={nuevo} onChange={(e) => setNuevo(e.target.value)}
          placeholder={`Nombre (ej: ${letraGrupo(grupos.length)})`}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); crear() } }}
          className="flex-1 text-label rounded border border-border bg-card px-2 py-1.5 focus:outline-none" />
        <button type="button" disabled={pending} onClick={crear}
          className="text-label rounded bg-warning text-white px-3 py-1.5 hover:bg-warning/90 disabled:opacity-40 shrink-0">
          + Grupo
        </button>
      </div>
    </div>
  )
}

// ── Formulario: agregar un horario (clase) con su docente ────────────
function AgregarHorario({ grupos, docentes, pending, onAdd }: {
  grupos: Grupo[]
  docentes: Docente[]
  pending: boolean
  onAdd: (
    docenteId: string, grupoId: string | null, grupoNuevo: string | null,
    dia: number, ini: string, fin: string, aula: string | null
  ) => void
}) {
  const [docenteId, setDocenteId] = useState("")
  const [ambito, setAmbito] = useState("curso") // "curso" | grupoId | "nuevo"
  const [grupoNuevo, setGrupoNuevo] = useState("")
  const [dia, setDia] = useState(1)
  const [ini, setIni] = useState("")
  const [fin, setFin] = useState("")
  const [aula, setAula] = useState("")

  const listo = docenteId && ini && fin

  const agregar = () => {
    if (!listo) return
    const grupoId = ambito === "curso" || ambito === "nuevo" ? null : ambito
    // Grupo nuevo sin nombre → siguiente letra (A, B, C…)
    const nuevo = ambito === "nuevo" ? (grupoNuevo.trim() || letraGrupo(grupos.length)) : null
    onAdd(docenteId, grupoId, nuevo, dia, ini, fin, aula || null)
    setIni(""); setFin(""); setAula("")
  }

  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-2.5 space-y-2">
      <p className="text-label font-semibold text-muted-foreground flex items-center gap-1">
        <Plus className="w-3 h-3" /> Agregar horario
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <select value={dia} onChange={(e) => setDia(Number(e.target.value))}
          className="text-label rounded border border-border bg-card px-1.5 py-1.5 focus:outline-none">
          {DIAS.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
        </select>
        <input type="time" value={ini} onChange={(e) => setIni(e.target.value)}
          className="text-label rounded border border-border bg-card px-1.5 py-1.5 focus:outline-none" />
        <span className="text-label text-muted-foreground">a</span>
        <input type="time" value={fin} onChange={(e) => setFin(e.target.value)}
          className="text-label rounded border border-border bg-card px-1.5 py-1.5 focus:outline-none" />
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <DocentePicker docentes={docentes} value={docenteId} onChange={setDocenteId} disabled={pending} />
        <select value={ambito} onChange={(e) => setAmbito(e.target.value)}
          className="text-label rounded border border-border bg-card px-1.5 py-1.5 focus:outline-none">
          <option value="curso">Todo el curso</option>
          {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          <option value="nuevo">➕ Grupo nuevo…</option>
        </select>
      </div>

      {ambito === "nuevo" && (
        <input type="text" value={grupoNuevo} onChange={(e) => setGrupoNuevo(e.target.value)}
          placeholder={`Nombre del grupo (ej: ${letraGrupo(grupos.length)})`}
          className="w-full text-label rounded border border-border bg-card px-2 py-1.5 focus:outline-none" />
      )}

      <div className="flex gap-1.5">
        <input type="text" value={aula} onChange={(e) => setAula(e.target.value)} placeholder="Aula (opcional)"
          className="flex-1 text-label rounded border border-border bg-card px-2 py-1.5 focus:outline-none" />
        <button type="button" disabled={pending || !listo} onClick={agregar}
          className="text-label rounded bg-primary text-white px-3 py-1.5 hover:bg-primary disabled:opacity-40 shrink-0">
          Agregar
        </button>
      </div>
    </div>
  )
}

// ── Combobox con búsqueda para elegir docente ────────────────────────
function DocentePicker({ docentes, value, onChange, disabled }: {
  docentes: Docente[]
  value: string
  onChange: (id: string) => void
  disabled: boolean
}) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const sel = docentes.find((d) => d.id === value) ?? null
  const term = q.trim().toLowerCase()
  const filtrados = term
    ? docentes.filter((d) => `${d.apellido} ${d.nombre}`.toLowerCase().includes(term))
    : docentes

  return (
    <div className="relative">
      <input
        type="text"
        value={open ? q : sel ? `${sel.apellido}, ${sel.nombre}` : ""}
        disabled={disabled}
        placeholder="Buscar docente…"
        onFocus={() => { setOpen(true); setQ("") }}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        className="w-full text-label rounded border border-border bg-card px-1.5 py-1.5 focus:outline-none"
      />
      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-44 overflow-auto rounded border border-border bg-card shadow-lg">
          {filtrados.length === 0 ? (
            <p className="px-2 py-1.5 text-label text-muted-foreground">Sin resultados</p>
          ) : (
            filtrados.map((d) => (
              <button
                key={d.id}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); onChange(d.id); setQ(""); setOpen(false) }}
                className={`block w-full text-left px-2 py-1.5 text-label hover:bg-muted ${
                  d.id === value ? "bg-muted font-medium text-primary" : "text-foreground"
                }`}
              >
                {d.apellido}, {d.nombre}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
