import { CRITERIO_DEFAULT, type CriterioAlertas } from "@/lib/alertas-criterio"
import Link from "next/link"
import { UserMinus, ChevronRight, Plus, CalendarClock } from "lucide-react"
import { KpiStrip, KpiCell } from "@/components/estudiantes/piezas"
import { cn, fmtFecha } from "@/lib/utils"
import { getActaTipoConfig } from "@/lib/actas-templates"
import { motivoLabel } from "@/lib/intervenciones-config"
import type { AsistenciaAlumno } from "@/lib/queries/alumno-resumen"
import type { AlertaAlumno } from "@/lib/queries/alertas"
import type { ActaListItem } from "@/lib/queries/actas"
import type { Intervencion } from "@/lib/queries/intervenciones"

const MESES = ["", "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]

const NIVEL = {
  alto: { label: "Crítico", sub: "riesgo alto", cls: "bg-danger text-white", borde: "border-danger" },
  medio: { label: "En observación", sub: "riesgo medio", cls: "bg-warning text-white", borde: "border-warning" },
  ok: { label: "Sin alertas", sub: "trayectoria ok", cls: "bg-success text-white", borde: "border-success" },
}

// Motivo sugerido para la intervención según lo que dispara la alerta
function motivoSugerido(alerta: AlertaAlumno | null): string | null {
  if (!alerta) return null
  if (alerta.factores.some((f) => f.tipo === "faltas" && f.grave)) return "inasistencias"
  if (alerta.factores.some((f) => ["desaprobadas", "recursadas", "discontinua", "en_proceso"].includes(f.tipo))) return "rendimiento"
  if (alerta.factores.some((f) => f.tipo === "faltas")) return "inasistencias"
  return null
}

export function intervencionHref(alumnoId: string, alerta: AlertaAlumno | null) {
  const m = motivoSugerido(alerta)
  return `/alumnos/${alumnoId}?tab=intervenciones&nueva=1${m ? `&motivo=${m}` : ""}`
}

export function BajaBanner({ estado, evento }: { estado: string; evento: { fecha: string; titulo: string; descripcion: string | null } | null }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border-2 border-danger bg-danger-muted px-4 py-3">
      <UserMinus className="mt-0.5 size-5 shrink-0 text-danger" />
      <div>
        <p className="font-semibold text-danger">
          Alumno/a dado/a de baja — {evento?.titulo.replace(/^Baja — /, "") ?? estado}
        </p>
        <p className="text-sm text-danger/90">
          {evento ? `Desde el ${fmtFecha(evento.fecha, { day: "numeric", month: "long", year: "numeric" })}. ` : ""}
          {evento?.descripcion ?? ""} No cuenta en la matrícula actual ni en la toma de lista.
        </p>
      </div>
    </div>
  )
}

export function AlumnoResumen({
  alumnoId, activo, asistencia, alerta, nActas, intervenciones, hoy, criterio = CRITERIO_DEFAULT,
}: {
  /** Criterio de alertas de la escuela (cortes de % de faltas). */
  criterio?: CriterioAlertas
  alumnoId: string
  activo: boolean
  asistencia: AsistenciaAlumno | null
  alerta: AlertaAlumno | null
  nActas: number
  intervenciones: Intervencion[]
  hoy: string
}) {
  const nivel = NIVEL[alerta?.nivel ?? "ok"]
  const desap = alerta?.factores.filter((f) => f.tipo !== "faltas") ?? []
  const ultimaInt = intervenciones[0]
  const seguimientoPendiente = intervenciones.find((i) => i.seguimiento_fecha && i.seguimiento_fecha <= hoy)
  const maxFaltas = Math.max(1, ...(asistencia?.porMes.map((m) => m.faltas) ?? [0]))

  return (
    <div className="space-y-3">
      {/* Semáforo + CTA intervención */}
      {activo && (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border-2 bg-card p-3 sm:p-4", nivel.borde)}>
          <span className={cn("rounded-lg px-3 py-2 text-center", nivel.cls)}>
            <span className="block text-sm font-bold leading-tight">{nivel.label}</span>
            <span className="block text-label opacity-90">{nivel.sub}</span>
          </span>
          <div className="min-w-0 flex-1">
            {alerta ? (
              <div className="flex flex-wrap gap-1">
                {alerta.factores.map((f) => (
                  <span key={f.tipo} className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
                    f.grave ? "bg-danger-muted text-danger" : "bg-warning-muted text-warning")}>{f.texto}</span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Sin inasistencias críticas ni materias en riesgo.</p>
            )}
            {seguimientoPendiente && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-warning">
                <CalendarClock className="size-3.5" /> Seguimiento pendiente desde el {fmtFecha(seguimientoPendiente.seguimiento_fecha!)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Indicadores: misma franja que Nómina y Resumen */}
      <KpiStrip>
        <KpiCell label="Asistencia" href={`/alumnos/${alumnoId}?tab=asistencia`}
          valor={asistencia?.pctAsistencia != null ? `${asistencia.pctAsistencia}%` : "—"}
          tono={asistencia?.pctAsistencia == null ? "neutral" : 100 - asistencia.pctAsistencia > criterio.faltasCritico ? "riesgo" : 100 - asistencia.pctAsistencia > criterio.faltasObservacion ? "atencion" : "exito"}
          sub={asistencia ? `${asistencia.faltas} faltas en ${asistencia.jornadas} jornadas` : "sin registros"} />
        <KpiCell label="Materias en riesgo" href={`/alumnos/${alumnoId}?tab=academico`}
          valor={desap.length} tono={desap.length ? "riesgo" : "exito"}
          sub={<span className="block truncate">{desap.length ? desap.map((f) => f.texto).join(" · ") : "sin materias en riesgo"}</span>} />
        <KpiCell label="Actas" href={`/alumnos/${alumnoId}?tab=actas`} valor={nActas} sub="en el cuaderno de actas" />
        <KpiCell label="Intervenciones" href={`/alumnos/${alumnoId}?tab=intervenciones`} valor={intervenciones.length}
          sub={<span className="block truncate">{ultimaInt ? `última ${fmtFecha(ultimaInt.fecha, { day: "numeric", month: "short" })} · ${motivoLabel(ultimaInt.motivo)}` : "ninguna todavía"}</span>} />
      </KpiStrip>

      {/* Faltas por mes */}
      {asistencia && asistencia.porMes.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <p className="mb-2 text-sm font-semibold text-foreground">Faltas por mes</p>
          <div className="flex h-28 items-end gap-1.5">
            {asistencia.porMes.map((m) => (
              <div key={`${m.anio}-${m.mes}`} className="flex flex-1 flex-col items-center gap-1" title={`${MESES[m.mes]}: ${m.faltas} faltas${m.dias ? ` / ${m.dias} días` : ""}`}>
                <span className="text-label font-semibold tabular text-foreground">{m.faltas || ""}</span>
                <div className={cn("w-full max-w-10 rounded-t", m.faltas >= 5 ? "bg-danger" : m.faltas >= 3 ? "bg-warning" : "bg-success")}
                  style={{ height: `${Math.max(4, (m.faltas / maxFaltas) * 72)}px` }} />
                <span className="text-label text-muted-foreground">{MESES[m.mes]}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function AlumnoAsistenciaTab({ alumnoId, asistencia }: { alumnoId: string; asistencia: AsistenciaAlumno | null }) {
  if (!asistencia || (!asistencia.porMes.length && !asistencia.ausenciasRecientes.length)) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Sin registros de asistencia en el ciclo.</p>
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <p className="border-b border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground">Por mes</p>
        <table className="w-full text-sm">
          <thead><tr className="text-xs text-muted-foreground">
            <th className="px-4 py-2 text-left font-medium">Mes</th><th className="px-3 py-2 text-right font-medium">Faltas</th>
            <th className="px-3 py-2 text-right font-medium">Días</th><th className="px-4 py-2 text-right font-medium">% asist.</th>
          </tr></thead>
          <tbody className="divide-y divide-border">
            {asistencia.porMes.map((m) => {
              const pct = m.dias ? Math.round(((m.dias - m.faltas) / m.dias) * 100) : null
              return (
                <tr key={`${m.anio}-${m.mes}`}>
                  <td className="px-4 py-2">{MESES[m.mes]} {m.anio}</td>
                  <td className={cn("px-3 py-2 text-right font-mono tabular", m.faltas >= 5 ? "text-danger font-semibold" : "text-foreground")}>{m.faltas}</td>
                  <td className="px-3 py-2 text-right font-mono tabular text-muted-foreground">{m.dias ?? "—"}</td>
                  <td className="px-4 py-2 text-right font-mono tabular">{pct != null ? `${pct}%` : "—"}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot><tr className="border-t border-border bg-background font-semibold">
            <td className="px-4 py-2">Total</td><td className="px-3 py-2 text-right font-mono tabular">{asistencia.faltas}</td>
            <td className="px-3 py-2 text-right font-mono tabular">{asistencia.jornadas}</td>
            <td className="px-4 py-2 text-right font-mono tabular">{asistencia.pctAsistencia != null ? `${asistencia.pctAsistencia}%` : "—"}</td>
          </tr></tfoot>
        </table>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <p className="border-b border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground">Últimas ausencias (registro diario)</p>
        {asistencia.ausenciasRecientes.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">Sin ausencias en el registro diario.</p>
        ) : (
          <ul className="divide-y divide-border">
            {asistencia.ausenciasRecientes.map((a) => (
              <li key={a.fecha} className="flex items-center justify-between px-4 py-2 text-sm">
                <span className="capitalize">{fmtFecha(a.fecha, { weekday: "long", day: "numeric", month: "long" })}</span>
                <span className={cn("rounded px-2 py-0.5 text-xs font-semibold", a.justificado ? "bg-warning-muted text-warning" : "bg-danger-muted text-danger")}>
                  {a.justificado ? "Justificada" : "Ausente"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link href={`/asistencia`} className="block border-t border-border px-4 py-2 text-xs font-medium text-primary hover:underline" data-alumno={alumnoId}>
          Ir a la planilla de asistencia →
        </Link>
      </div>
    </div>
  )
}

export function AlumnoActasTab({ alumnoId, actas, puedeCrear }: { alumnoId: string; actas: ActaListItem[]; puedeCrear: boolean }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{actas.length ? `${actas.length} acta${actas.length !== 1 ? "s" : ""} donde figura este alumno` : "Todavía no figura en ningún acta."}</p>
        {puedeCrear && (
          <Link href={`/actas/nueva?alumnoId=${alumnoId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
            <Plus className="size-4" /> Nueva acta
          </Link>
        )}
      </div>
      <div className="space-y-2">
        {actas.map((a) => {
          const t = getActaTipoConfig(a.tipo)
          const Icon = t.icon
          return (
            <Link key={a.id} href={`/actas/${a.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/40">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", t.bg)}><Icon className={cn("size-4", t.color)} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{t.label}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtFecha(a.fecha, { day: "numeric", month: "long", year: "numeric" })}
                  {[a.libro && `Libro ${a.libro}`, a.folio && `Folio ${a.folio}`, a.numero && `Acta N° ${a.numero}`].filter(Boolean).map((s) => ` · ${s}`).join("")}
                </p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
