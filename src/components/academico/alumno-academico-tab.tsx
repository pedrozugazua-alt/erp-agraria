"use client"

import { useState, useActionState, useTransition } from "react"
import { EmptyState } from "@/components/ui/empty-state"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { setMateriaEstado, eliminarMateriaEstado } from "@/lib/actions/alumno-academico"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BookOpen, Pencil, Trash2, TrendingUp } from "lucide-react"
import type { MateriaEstadoRow, EstadoMateria, InscripcionAcademica, PeriodoCol } from "@/lib/queries/alumno-academico"
import { INSTANCIAS_AVANCE, valoracionConfig } from "@/lib/notas-avance-config"
import { CorregirMateriaDialog, type MateriaOpcion } from "@/components/academico/corregir-materia-dialog"
import { calcularFinal, type ResultadoFinal } from "@/lib/calificacion-final"

const TONO_TXT = { exito: "text-success", atencion: "font-semibold text-warning", riesgo: "font-semibold text-danger", neutral: "text-muted-foreground" }
const INTENS_COLS = [["1c", "Int. 1°C"], ["2c", "Int. 2°C"], ["diciembre", "Dic."], ["febrero", "Feb."]] as const

/** Final y situación según el régimen (cuatris + intensificación + dic/feb). Null si no hay 2 cuatrimestres. */
function resultadoMateria(row: MateriaEstadoRow, periodos: PeriodoCol[]): ResultadoFinal | null {
  if (periodos.length < 2) return null
  const [p1, p2] = periodos
  const c1 = row.notas_periodo[p1.id] ?? null, c2 = row.notas_periodo[p2.id] ?? null
  const it = row.intensif ?? {}
  if (c1 == null && c2 == null && !Object.values(it).some((n) => n != null)) return null
  return calcularFinal({ c1, c2, i1: it["1c"] ?? null, i2: it["2c"] ?? null, dic: it["diciembre"] ?? null, feb: it["febrero"] ?? null })
}

/** Datos para corregir notas (solo dirección / secretaría). */
export interface CorreccionProps { cicloId: string; catalogo: MateriaOpcion[]; anioCurso: number | null; periodos: PeriodoCol[] }

const ESTADO_CONFIG: Record<EstadoMateria, { label: string; color: string; bg: string }> = {
  cursando:     { label: "Cursando",     color: "text-info", bg: "bg-info-muted" },
  aprobada:     { label: "Aprobada",     color: "text-success", bg: "bg-success-muted" },
  desaprobada:  { label: "Desaprobada",  color: "text-danger", bg: "bg-danger-muted" },
  previa:       { label: "Previa",       color: "text-warning", bg: "bg-warning-muted" },
  pendiente:    { label: "Pendiente",    color: "text-muted-foreground", bg: "bg-muted" },
  recursada:    { label: "Recursada",    color: "text-info", bg: "bg-info-muted" },
  equivalencia: { label: "Equivalencia", color: "text-info", bg: "bg-info-muted" },
  libre:        { label: "Libre",        color: "text-warning", bg: "bg-warning-muted" },
}

const ESTADOS_LIST: EstadoMateria[] = ["cursando", "aprobada", "desaprobada", "previa", "pendiente", "recursada", "equivalencia", "libre"]

const CONDICION_LABEL: Record<string, string> = {
  regular: "Regular",
  libre: "Libre",
  recursante: "Recursante",
}

function notaColor(n: number | null): string {
  if (n == null) return "text-muted-foreground"
  if (n >= 7) return "text-success"
  if (n >= 4) return "text-warning"
  return "text-danger"
}

function EditarMateriaDialog({ alumnoId, row, cicloLabel }: { alumnoId: string; row: MateriaEstadoRow; cicloLabel: string | null }) {
  const [result, action, pending] = useActionState(setMateriaEstado, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Materia actualizada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-success-muted transition-colors" title="Editar">
          <Pencil className="w-3 h-3" />
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">{row.materia_nombre}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          {row.materia_anio ? `${row.materia_anio}° año` : ""}{cicloLabel ? ` · ciclo ${cicloLabel}` : ""}
        </p>

        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="alumno_id" value={alumnoId} />
          <input type="hidden" name="materia_id" value={row.materia_id} />
          {row.ciclo_lectivo_id && <input type="hidden" name="ciclo_lectivo_id" value={row.ciclo_lectivo_id} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado <span className="text-red-500">*</span></label>
              <select name="estado" required defaultValue={row.estado}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {ESTADOS_LIST.map((s) => <option key={s} value={s}>{ESTADO_CONFIG[s].label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nota final (0-10)</label>
              <input type="number" name="nota_final" step="0.01" min="0" max="10"
                defaultValue={row.nota_final ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Fecha de aprobación</label>
            <input type="date" name="fecha_aprobacion" defaultValue={row.fecha_aprobacion ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <textarea name="observaciones" rows={2} defaultValue={row.observaciones ?? ""}
              placeholder="Ej: Equivalencia por art. 27, recursa en febrero..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** "1° Cuatrimestre" -> "1°C", "1° Trimestre" -> "1°T", fallback al nombre completo */
function periodoLabel(p: PeriodoCol): string {
  const m = p.nombre.match(/^(\d+)°?\s*(\w)/)
  return m ? `${m[1]}°${m[2].toUpperCase()}` : p.nombre
}

type NotaCol =
  | { kind: "avance"; id: string; label: string; full: string }
  | { kind: "periodo"; id: string; label: string; full: string }

/**
 * Columnas de notas en orden de calendario, intercalando cada nota de avance
 * con su cuatrimestre: 1er Av. · 1°C · 2do Av. · 2°C (· 3°C si hubiera).
 */
function buildNotaCols(periodos: PeriodoCol[]): NotaCol[] {
  const cols: NotaCol[] = []
  const max = Math.max(INSTANCIAS_AVANCE.length, periodos.length)
  for (let i = 0; i < max; i++) {
    const inst = INSTANCIAS_AVANCE[i]
    if (inst) cols.push({ kind: "avance", id: inst.id, label: inst.label.replace("Avance", "Av."), full: inst.label })
    const p = periodos[i]
    if (p) cols.push({ kind: "periodo", id: p.id, label: periodoLabel(p), full: p.nombre })
  }
  return cols
}

function MateriaRow({ row, alumnoId, cicloLabel, notaCols, correccion, periodos }: { row: MateriaEstadoRow; alumnoId: string; cicloLabel: string | null; notaCols: NotaCol[]; correccion?: CorreccionProps | null; periodos: PeriodoCol[] }) {
  const calc = resultadoMateria(row, periodos)
  const final = row.nota_final ?? calc?.final ?? null
  const cfg = ESTADO_CONFIG[row.estado]
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()

  function handleDelete() {
    if (!row.id) { setConfirmDelete(false); return }
    const fd = new FormData()
    fd.set("estado_id", row.id)
    fd.set("alumno_id", alumnoId)
    startDel(async () => { await eliminarMateriaEstado(fd); router.refresh() })
  }

  return (
    <tr className="border-t border-border hover:bg-card">
      <td className="sticky left-0 z-10 bg-card px-3 py-2">
        <div className={row.padre_nombre ? "border-l-2 border-info/30 pl-3" : ""}>
          <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
            {row.materia_nombre}
            {row.es_global && (
              <span className="text-[9px] px-1.5 py-0.5 rounded font-semibold bg-info-muted text-info">GLOBAL · promedio</span>
            )}
          </p>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
            {row.materia_anio && <span>{row.materia_anio}° año</span>}
            {row.materia_codigo && <span className="font-mono">{row.materia_codigo}</span>}
            {row.materia_campo && <span className="capitalize">{row.materia_campo}</span>}
            {row.padre_nombre && <span className="text-info">parte de {row.padre_nombre}</span>}
          </div>
        </div>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${cfg.bg} ${cfg.color}`}>
          {cfg.label}
        </span>
      </td>
      {notaCols.map((col) => {
        if (col.kind === "avance") {
          const v = valoracionConfig(row.avances[col.id] ?? null)
          return (
            <td key={col.id} className="px-3 py-2 text-center">
              {v ? (
                <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${v.active}`} title={v.label}>
                  {v.short}
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
            </td>
          )
        }
        const n = row.notas_periodo[col.id]
        return (
          <td key={col.id} className="px-3 py-2 text-center">
            <span className={`text-sm font-mono ${notaColor(n ?? null)}`}>
              {n != null ? n.toFixed(2) : "—"}
            </span>
          </td>
        )
      })}
      {periodos.length >= 2 && INTENS_COLS.map(([k]) => {
        const n = row.intensif?.[k] ?? null
        const corresponde = calc ? calc.muestra[k === "1c" ? "i1" : k === "2c" ? "i2" : k === "diciembre" ? "dic" : "feb"] : false
        return (
          <td key={k} className="px-2 py-2 text-center">
            {n === "ausente"
              ? <span className="text-xs font-bold text-danger" title="Ausente">Aus.</span>
              : n != null
              ? <span className={`text-sm font-mono ${notaColor(n)}`}>{n.toFixed(2)}</span>
              : <span className={corresponde ? "inline-block h-5 w-8 rounded border border-dashed border-warning/60" : "text-sm text-muted-foreground"} title={corresponde ? "Falta cargar" : undefined}>{corresponde ? "" : "—"}</span>}
          </td>
        )
      })}
      <td className="px-3 py-2 text-right">
        <span className={`text-sm font-mono font-semibold ${notaColor(final)}`} title={row.nota_final == null && calc?.final != null ? "Calculada con las notas cargadas" : undefined}>
          {final != null ? final.toFixed(2) : "—"}
        </span>
      </td>
      <td className={`whitespace-nowrap px-3 py-2 text-xs ${calc ? TONO_TXT[calc.tono] : "text-muted-foreground"}`}>{calc?.estado ?? "—"}</td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        {row.fecha_aprobacion ? new Date(row.fecha_aprobacion + "T12:00:00Z").toLocaleDateString("es-AR") : "—"}
      </td>
      <td className="px-3 py-2 text-right w-20">
        <div className="flex items-center justify-end gap-0.5">
          {correccion && (
            <CorregirMateriaDialog alumnoId={alumnoId} cicloId={correccion.cicloId} row={row}
              periodos={correccion.periodos} catalogo={correccion.catalogo} anioCurso={correccion.anioCurso} />
          )}
          <EditarMateriaDialog alumnoId={alumnoId} row={row} cicloLabel={cicloLabel} />
          {row.id && (
            confirmDelete ? (
              <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                <button onClick={handleDelete} disabled={delPending}
                  className="text-[10px] font-semibold text-red-700 hover:text-red-900 disabled:opacity-50">
                  {delPending ? "…" : "Sí"}
                </button>
                <button onClick={() => setConfirmDelete(false)} className="text-[10px] text-muted-foreground hover:text-foreground">No</button>
              </span>
            ) : (
              <button onClick={() => setConfirmDelete(true)}
                className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors" title="Limpiar">
                <Trash2 className="w-3 h-3" />
              </button>
            )
          )}
        </div>
      </td>
    </tr>
  )
}

interface Props {
  alumnoId: string
  materias: MateriaEstadoRow[]
  periodos: PeriodoCol[]
  inscripciones: InscripcionAcademica[]
  cicloActivo: { id: string; anio: string | number } | null
  correccion?: CorreccionProps | null
}

export function AlumnoAcademicoTab({ alumnoId, materias, periodos, inscripciones, cicloActivo, correccion }: Props) {
  const [filtroEstado, setFiltroEstado] = useState<string>("")

  const notaCols = buildNotaCols(periodos)

  const filtradas = filtroEstado ? materias.filter((m) => m.estado === filtroEstado) : materias

  // Resumen
  const conteoEstados: Record<string, number> = {}
  for (const m of materias) conteoEstados[m.estado] = (conteoEstados[m.estado] ?? 0) + 1

  const aprobadas = materias.filter((m) => m.estado === "aprobada")
  const promedioGral = aprobadas.length
    ? aprobadas.reduce((s, m) => s + (m.nota_final ?? 0), 0) / aprobadas.filter((m) => m.nota_final != null).length
    : null

  const pendientes = materias.filter((m) => m.estado === "pendiente" || m.estado === "previa" || m.estado === "desaprobada").length

  // Agrupar por año
  const porAnio = new Map<number, MateriaEstadoRow[]>()
  for (const m of filtradas) {
    const a = m.materia_anio ?? 0
    if (!porAnio.has(a)) porAnio.set(a, [])
    porAnio.get(a)!.push(m)
  }
  const anios = Array.from(porAnio.keys()).sort((a, b) => a - b)

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-card border border-border rounded-lg p-3">
          <p className="text-2xl font-mono font-semibold text-success">{conteoEstados["aprobada"] ?? 0}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Aprobadas</p>
        </div>
        <div className={`bg-card border rounded-lg p-3 ${pendientes > 0 ? "border-amber-200" : "border-border"}`}>
          <p className={`text-2xl font-mono font-semibold ${pendientes > 0 ? "text-amber-700" : "text-foreground"}`}>{pendientes}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pend. / previas</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <p className="text-2xl font-mono font-semibold text-info">{conteoEstados["cursando"] ?? 0}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Cursando</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Promedio</p>
          </div>
          <p className={`text-2xl font-mono font-semibold ${notaColor(promedioGral)}`}>
            {promedioGral != null ? promedioGral.toFixed(2) : "—"}
          </p>
        </div>
      </div>

      {/* Situación según las notas cargadas: qué falta y qué está en juego */}
      {(() => {
        const items = materias.flatMap((m) => {
          const r = resultadoMateria(m, periodos)
          if (!r || r.final != null) return []
          const it = m.intensif ?? {}
          const faltan = INTENS_COLS.filter(([k]) => r.muestra[k === "1c" ? "i1" : k === "2c" ? "i2" : k === "diciembre" ? "dic" : "feb"] && it[k] == null).map(([, l]) => l)
          return [{ id: m.materia_id, nombre: m.materia_nombre, estado: r.estado, tono: r.tono, faltan }]
        })
        if (!items.length) return null
        return (
          <div className="rounded-lg border border-warning/30 bg-card p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground">Sin aprobar todavía · {items.length}</p>
            <ul className="divide-y divide-border">
              {items.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
                  <span className="font-medium text-foreground">{i.nombre}</span>
                  <span className="flex items-center gap-2">
                    <span className={TONO_TXT[i.tono]}>{i.estado}</span>
                    {i.faltan.length > 0 && <span className="rounded bg-warning-muted px-1.5 py-0.5 text-[10px] font-semibold text-warning">falta cargar {i.faltan.join(", ")}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })()}

      {/* Trayectoria de cursos */}
      {inscripciones.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-3">
          <p className="text-xs font-semibold text-foreground uppercase tracking-wide mb-2">Inscripciones</p>
          <div className="space-y-1">
            {inscripciones.map((i) => (
              <div key={i.id} className="flex items-center justify-between text-xs gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-muted-foreground">{i.ciclo_anio ?? "—"}</span>
                  <span className="text-foreground font-medium">{i.curso_label}</span>
                  {i.condicion && <span className="text-[10px] px-1.5 py-0 rounded bg-muted text-muted-foreground">{CONDICION_LABEL[i.condicion] ?? i.condicion}</span>}
                </div>
                <div className="flex items-center gap-3 text-muted-foreground">
                  {i.promedio != null && <span className="font-mono">Prom. <span className={notaColor(i.promedio)}>{i.promedio.toFixed(2)}</span></span>}
                  {i.estado && <span className="capitalize">{i.estado.replace(/_/g, " ")}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chips filtro por estado */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        <button onClick={() => setFiltroEstado("")}
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
            !filtroEstado ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40"
          }`}>
          Todas ({materias.length})
        </button>
        {ESTADOS_LIST.filter((s) => (conteoEstados[s] ?? 0) > 0).map((s) => {
          const cfg = ESTADO_CONFIG[s]
          const isActive = filtroEstado === s
          return (
            <button key={s} onClick={() => setFiltroEstado(s)}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-all whitespace-nowrap ${
                isActive ? "border-primary bg-primary text-primary-foreground" : `border-border bg-card ${cfg.color} hover:border-primary/40`
              }`}>
              {cfg.label} ({conteoEstados[s]})
            </button>
          )
        })}
      </div>

      {/* Tabla por año */}
      {materias.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Sin materias en el catálogo"
          subtitle="Cargá las materias de la escuela para ver la trayectoria del alumno."
          actionHref="/configuracion/materias"
          actionLabel="Ir a Materias"
        />
      ) : (
        anios.map((anio) => {
          const ms = porAnio.get(anio) ?? []
          if (ms.length === 0) return null
          return (
            <div key={anio} className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="border-b border-border bg-muted px-3 py-2">
                <p className="text-xs font-semibold text-primary">
                  {anio > 0 ? `${anio}° año` : "Sin año asignado"}
                </p>
              </div>
              {/* Planilla: las columnas de nota son dinámicas (una por instancia),
                  así que el scroll va acá y la columna Materia queda fija para no
                  perder de vista de qué materia es la fila. */}
              <div className="overflow-x-auto">
              <table className="w-full min-w-max">
                <thead>
                  <tr className="bg-card border-b border-border">
                    <th className="sticky left-0 z-10 bg-card px-3 py-1.5 text-left text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Materia</th>
                    <th className="px-3 py-1.5 text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Estado</th>
                    {notaCols.map((col) => (
                      <th key={col.id} className="px-3 py-1.5 text-center text-[10px] font-medium text-muted-foreground uppercase tracking-wide" title={col.full}>
                        {col.label}
                      </th>
                    ))}
                    {periodos.length >= 2 && INTENS_COLS.map(([k, l]) => (
                      <th key={k} className="px-2 py-1.5 text-center text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{l}</th>
                    ))}
                    <th className="px-3 py-1.5 text-right text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Final</th>
                    <th className="px-3 py-1.5 text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Situación</th>
                    <th className="px-3 py-1.5 text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Aprobada el</th>
                    <th className="w-24" />
                  </tr>
                </thead>
                <tbody>
                  {ms.map((row) => (
                    <MateriaRow key={row.materia_id} row={row} alumnoId={alumnoId} notaCols={notaCols} correccion={correccion} periodos={periodos}
                      cicloLabel={cicloActivo ? String(cicloActivo.anio) : null} />
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
