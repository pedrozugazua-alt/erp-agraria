"use client"

import { conCarga } from "@/lib/navegacion"
import { useRef, useState, useTransition } from "react"
import { StatCard } from "@/components/ui/stat-card"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2, ChevronRight } from "lucide-react"
import NextLink from "next/link"
import { crearIntensificacion, actualizarResultado, eliminarIntensificacion } from "@/lib/actions/intensificacion"
import { INSTANCIAS, RESULTADOS, resultadoConfig, instanciaLabel, type Resultado } from "@/lib/intensificacion-config"
import type { IntensificacionRow, IntensificacionStats } from "@/lib/queries/intensificacion"
import type { Curso } from "@/lib/queries/academico"

interface Opt { id: string; label: string }

interface Props {
  registros: IntensificacionRow[]
  stats: IntensificacionStats
  cursos: Curso[]
  alumnos: Opt[]
  materias: { id: string; nombre: string }[]
  docentes: Opt[]
  cicloId: string
  puedeEditar: boolean
  filtros: { instancia?: string; cursoId?: string; resultado?: string; busqueda?: string }
}

const SELECT = "text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function IntensificacionView({
  registros, stats, cursos, alumnos, materias, docentes, cicloId, puedeEditar, filtros,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showForm, setShowForm] = useState(false)
  const [q, setQ] = useState(filtros.busqueda ?? "")
  const formRef = useRef<HTMLFormElement>(null)

  // ── Filtros ──
  function pushFiltros(extra: Record<string, string | undefined>) {
    const base = { instancia: filtros.instancia, cursoId: filtros.cursoId, resultado: filtros.resultado, busqueda: q || undefined, ...extra }
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(base)) if (v) p.set(k, v)
    const qs = p.toString()
    conCarga(router).push(qs ? `/intensificacion?${qs}` : "/intensificacion")
  }

  // ── Alta ──
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set("ciclo_lectivo_id", cicloId)
    startTransition(async () => {
      const res = await crearIntensificacion(null, fd)
      if (res?.error) { toast.error(res.error); return }
      toast.success("Intensificación registrada")
      formRef.current?.reset()
      setShowForm(false)
      router.refresh()
    })
  }

  // ── Resultado / nota ──
  function saveResultado(id: string, resultado: Resultado, nota: number | null) {
    startTransition(async () => {
      const res = await actualizarResultado(id, resultado, nota)
      if (res?.error) toast.error(res.error)
      else router.refresh()
    })
  }

  function borrar(id: string) {
    if (!confirm("¿Eliminar esta intensificación?")) return
    startTransition(async () => {
      const res = await eliminarIntensificacion(id)
      if (res?.error) toast.error(res.error)
      else { toast.success("Eliminada"); router.refresh() }
    })
  }

  const hayFiltro = Boolean(filtros.instancia || filtros.cursoId || filtros.resultado || filtros.busqueda)

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Alumnos intensificando" value={stats.alumnosIntensificando} tono="azul" />
        <StatCard label="Registros" value={stats.totalRegistros} tono="neutral" />
        <StatCard label="Pendientes" value={stats.pendientes} tono="amarillo" />
        <StatCard label="Aprobadas" value={stats.aprobadas} tono="verde" />
      </div>

      {/* Barra: filtros + alta */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={filtros.instancia ?? ""} onChange={(e) => pushFiltros({ instancia: e.target.value || undefined })} className={SELECT} aria-label="Instancia">
            <option value="">Todas las instancias</option>
            {INSTANCIAS.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
          </select>
          <select value={filtros.cursoId ?? ""} onChange={(e) => pushFiltros({ cursoId: e.target.value || undefined })} className={SELECT} aria-label="Curso">
            <option value="">Todos los cursos</option>
            {cursos.map((c) => <option key={c.id} value={c.id}>{c.anio_cursada}° {c.division}{c.turno ? ` (${c.turno})` : ""}</option>)}
          </select>
          <select value={filtros.resultado ?? ""} onChange={(e) => pushFiltros({ resultado: e.target.value || undefined })} className={SELECT} aria-label="Resultado">
            <option value="">Todos los resultados</option>
            {RESULTADOS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
          <form onSubmit={(e) => { e.preventDefault(); pushFiltros({}) }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alumno…" className={`${SELECT} w-48`} />
          </form>
        </div>

        {puedeEditar && (
          <button onClick={() => setShowForm((s) => !s)} className="inline-flex items-center gap-1.5 text-sm font-medium bg-primary hover:bg-primary text-white px-3 py-1.5 rounded-lg">
            <Plus className="w-4 h-4" /> Nueva intensificación
          </button>
        )}
      </div>

      {/* Form alta */}
      {showForm && puedeEditar && (
        <form ref={formRef} onSubmit={onSubmit} className="bg-card rounded-lg border border-border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Alumno *">
            <select name="alumno_id" required className={`${SELECT} w-full`}>
              <option value="">— Seleccionar —</option>
              {alumnos.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="Materia *">
            <select name="materia_id" required className={`${SELECT} w-full`}>
              <option value="">— Seleccionar —</option>
              {materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </Field>
          <Field label="Instancia *">
            <select name="instancia" required className={`${SELECT} w-full`}>
              <option value="">— Seleccionar —</option>
              {INSTANCIAS.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </select>
          </Field>
          <Field label="Docente responsable">
            <select name="docente_id" className={`${SELECT} w-full`}>
              <option value="">— Opcional —</option>
              {docentes.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </Field>
          <Field label="Fecha">
            <input type="date" name="fecha" className={`${SELECT} w-full`} />
          </Field>
          <Field label="Observaciones">
            <input type="text" name="observaciones" placeholder="Opcional…" className={`${SELECT} w-full`} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="text-sm px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted">Cancelar</button>
            <button type="submit" disabled={isPending} className="text-sm font-medium bg-primary hover:bg-primary text-white px-4 py-1.5 rounded-lg disabled:opacity-50">
              {isPending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      )}

      {/* Lista */}
      <section>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          {hayFiltro ? `Resultado (${registros.length})` : `Registros (${registros.length})`}
        </h3>
        {registros.length === 0 ? (
          <div className="py-12 text-center bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">{hayFiltro ? "Sin registros para este filtro." : "No hay intensificaciones registradas."}</p>
          </div>
        ) : (
          <div className="bg-card rounded-lg border border-border divide-y divide-border">
            {registros.map((r) => {
              const rc = resultadoConfig(r.resultado)
              return (
                <div key={r.id} className="flex flex-col lg:flex-row lg:items-center gap-2 px-4 py-3" style={{ borderLeft: `3px solid ${rc.dot}` }}>
                  <div className="min-w-0 lg:w-64">
                    <NextLink href={`/alumnos/${r.alumno_id}`} className="text-sm font-medium text-foreground hover:text-primary inline-flex items-center gap-1">
                      {r.alumno_apellido}, {r.alumno_nombre} <ChevronRight className="size-3.5 text-muted-foreground/50" />
                    </NextLink>
                    <p className="text-label text-muted-foreground">{r.curso_label}{r.dni ? ` · DNI ${r.dni}` : ""}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground truncate">{r.materia_nombre}</p>
                    <p className="text-label text-muted-foreground">
                      {instanciaLabel(r.instancia)}
                      {r.docente_nombre ? ` · Doc: ${r.docente_nombre}` : ""}
                      {r.fecha ? ` · ${new Date(r.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}` : ""}
                      {r.observaciones ? ` · ${r.observaciones}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {puedeEditar ? (
                      <>
                        <select
                          value={r.resultado}
                          onChange={(e) => saveResultado(r.id, e.target.value as Resultado, r.nota)}
                          disabled={isPending}
                          className={`text-xs rounded-md border-0 px-2 py-1 font-semibold ${rc.badge}`}
                        >
                          {RESULTADOS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                        </select>
                        <input
                          type="text"
                          inputMode="decimal"
                          defaultValue={r.nota ?? ""}
                          placeholder="Nota"
                          onBlur={(e) => {
                            const t = e.target.value.trim().replace(",", ".")
                            const n = t === "" ? null : parseFloat(t)
                            if (n !== null && (isNaN(n) || n < 1 || n > 10)) { e.target.value = r.nota?.toString() ?? ""; return }
                            if (n !== r.nota) saveResultado(r.id, r.resultado, n)
                          }}
                          className="w-14 text-xs text-center rounded border border-border px-1 py-1 focus:outline-none focus:ring-1 focus:ring-ring/40"
                        />
                        <button onClick={() => borrar(r.id)} disabled={isPending} title="Eliminar" className="p-1.5 rounded-md hover:bg-red-50 text-muted-foreground hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className={`text-xs px-2 py-0.5 rounded font-semibold ${rc.badge}`}>
                        {rc.label}{r.nota != null ? ` · ${r.nota}` : ""}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Rankings */}
      {(stats.materiasMas.length > 0 || stats.porCurso.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RankBlock titulo="Materias más intensificadas" items={stats.materiasMas.map((m) => ({ k: m.materia_id, label: m.nombre, v: m.cantidad }))} />
          <RankBlock titulo="Intensificación por curso" items={stats.porCurso.map((c) => ({ k: c.label, label: c.label, v: c.cantidad }))} />
        </div>
      )}
    </div>
  )
}


function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function RankBlock({ titulo, items }: { titulo: string; items: { k: string; label: string; v: number }[] }) {
  return (
    <section>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">{titulo}</h3>
      {items.length === 0 ? (
        <div className="py-8 text-center bg-card rounded-lg border border-border"><p className="text-sm text-muted-foreground">Sin datos.</p></div>
      ) : (
        <div className="bg-card rounded-lg border border-border divide-y divide-border">
          {items.map((it) => (
            <div key={it.k} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-sm text-foreground truncate pr-3">{it.label}</span>
              <span className="text-sm font-mono font-semibold text-foreground">{it.v}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
