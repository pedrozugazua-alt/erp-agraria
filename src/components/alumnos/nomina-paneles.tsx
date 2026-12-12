import Link from "next/link"
import { Home, Moon, Sun, UserMinus, UserPlus, ClipboardCheck, ChevronRight } from "lucide-react"
import { cn, fmtFecha } from "@/lib/utils"
import type { Matricula } from "@/lib/queries/nomina"
import type { ComensalesDia } from "@/lib/queries/comensales"

// ── Matrícula inicial / actual / final ────────────────────────────────
export function MatriculaPanel({ m, fechaFin, hrefBajas }: { m: Matricula; fechaFin: string | null; hrefBajas: string }) {
  const tiles = [
    { label: "Matrícula inicial", valor: m.inicial, sub: "al arrancar el ciclo" },
    { label: "Matrícula actual", valor: m.actual, sub: "hoy, con pases y bajas", destacado: true },
    {
      label: "Matrícula final",
      valor: m.final,
      sub: m.final != null ? "ciclo cerrado" : fechaFin ? `se cierra el ${fmtFecha(fechaFin, { day: "numeric", month: "short" })}` : "al cierre del ciclo",
    },
  ]
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {tiles.map((t) => (
          <div key={t.label} className={cn("rounded-lg px-2 py-2 sm:px-3", t.destacado && "bg-success-muted")}>
            <p className="text-label font-medium text-muted-foreground leading-tight">{t.label}</p>
            <p className={cn("text-figure font-semibold leading-tight tabular", t.destacado ? "text-primary" : "text-foreground", t.valor == null && "text-muted-foreground/50")}>
              {t.valor ?? "—"}
            </p>
            <p className="text-label text-muted-foreground leading-tight">{t.sub}</p>
          </div>
        ))}
      </div>
      {(m.altas > 0 || m.bajas > 0) && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-2 text-xs">
          {m.altas > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-info-muted px-2 py-0.5 text-info">
              <UserPlus className="size-3.5" /> {m.altas} ingreso{m.altas !== 1 ? "s" : ""} en el año
            </span>
          )}
          {m.bajas > 0 && (
            <Link href={hrefBajas} className="inline-flex items-center gap-1 rounded-full bg-danger-muted px-2 py-0.5 text-danger hover:underline">
              <UserMinus className="size-3.5" /> {m.bajas} baja{m.bajas !== 1 ? "s" : ""} (pases / abandono) <ChevronRight className="size-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

// ── Residentes / no residentes ────────────────────────────────────────
export function ResidentesPanel({ m, hrefSi, hrefNo, activo }: { m: Matricula; hrefSi: string; hrefNo: string; activo?: "si" | "no" }) {
  const total = m.residentes + m.noResidentes
  const pct = total ? Math.round((m.residentes / total) * 100) : 0
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-2">
        <Link href={hrefSi} className={cn("rounded-lg border px-3 py-2 transition-colors hover:border-info", activo === "si" ? "border-info bg-info-muted" : "border-border")}>
          <p className="flex items-center gap-1 text-label font-medium text-info"><Home className="size-3.5" /> Residentes</p>
          <p className="text-figure font-semibold leading-tight text-foreground tabular">{m.residentes}</p>
        </Link>
        <Link href={hrefNo} className={cn("rounded-lg border px-3 py-2 transition-colors hover:border-primary", activo === "no" ? "border-primary bg-success-muted" : "border-border")}>
          <p className="text-label font-medium text-muted-foreground">No residentes</p>
          <p className="text-figure font-semibold leading-tight text-foreground tabular">{m.noResidentes}</p>
        </Link>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" title={`${pct}% residentes`}>
        <div className="h-full bg-info" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ── Semáforo de riesgo (verde / amarillo / rojo) ─────────────────────
export function SemaforoRiesgo({
  rojo, amarillo, verde, hrefs, compacto,
}: {
  rojo: number; amarillo: number; verde: number
  hrefs: { rojo: string; amarillo: string; verde: string }
  compacto?: boolean
}) {
  const total = rojo + amarillo + verde || 1
  const tiles = [
    { k: "rojo", n: rojo, label: "Críticos", sub: "intervenir esta semana", cls: "bg-danger text-white", bar: "bg-danger" },
    { k: "amarillo", n: amarillo, label: "En observación", sub: "seguir de cerca", cls: "border border-warning/30 bg-warning-muted text-warning", bar: "bg-warning" },
    { k: "verde", n: verde, label: "Sin alertas", sub: "trayectoria sostenida", cls: "border border-success/25 bg-success-muted text-success", bar: "bg-success" },
  ] as const
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((t) => (
          <Link key={t.k} href={hrefs[t.k]}
            className={cn("group rounded-2xl px-3 transition-transform hover:-translate-y-0.5 hover:shadow-md sm:px-4", compacto ? "py-2.5" : "py-4", t.cls)}>
            <div className="flex items-center justify-between">
              <span className={cn("font-mono font-semibold leading-none tabular", compacto ? "text-2xl" : "text-4xl")}>{t.n}</span>
              <ChevronRight className="size-4 opacity-60 transition-opacity group-hover:opacity-100" />
            </div>
            <p className="mt-1 text-xs font-semibold leading-tight">{t.label}</p>
            {!compacto && <p className="text-label leading-tight opacity-85">{t.sub}</p>}
          </Link>
        ))}
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {tiles.map((t) => <div key={t.k} className={t.bar} style={{ width: `${(t.n / total) * 100}%` }} />)}
      </div>
    </div>
  )
}

// ── Comensales del día ────────────────────────────────────────────────
export function ComensalesCard({ c, hrefLista }: { c: ComensalesDia; hrefLista: string }) {
  const total = c.cursos.length
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">Hoy en la escuela · comedor</p>
          <p className="text-label text-muted-foreground">
            {fmtFecha(c.fecha, { weekday: "long", day: "numeric", month: "long" })} · lista tomada en {c.cursosTomados}/{total} cursos
          </p>
        </div>
        <Link href={hrefLista} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90">
          <ClipboardCheck className="size-4" /> Tomar lista
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-warning-muted px-3 py-2">
          <p className="flex items-center gap-1 text-label font-medium text-warning"><Sun className="size-3.5" /> Mediodía</p>
          <p className="text-figure font-semibold leading-tight text-foreground tabular">{c.mediodia}</p>
          <p className="text-label text-muted-foreground">alumnos presentes</p>
        </div>
        <div className="rounded-lg bg-info-muted px-3 py-2">
          <p className="flex items-center gap-1 text-label font-medium text-info"><Moon className="size-3.5" /> Noche</p>
          <p className="text-figure font-semibold leading-tight text-foreground tabular">{c.noche}</p>
          <p className="text-label text-muted-foreground">residentes presentes</p>
        </div>
      </div>
      {c.estimado && (
        <p className="mt-2 text-label text-warning">
          Estimado: los cursos sin lista se cuentan completos. El número se ajusta solo a medida que toman lista.
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1">
        {c.cursos.map((k) => (
          <Link key={k.curso_id} href={`${hrefLista}?cursoId=${k.curso_id}`}
            className={cn("rounded-md px-2 py-0.5 text-label font-medium",
              k.tomada ? "bg-success-muted text-success" : "bg-muted text-muted-foreground")}
            title={k.tomada ? `${k.presentes} presentes · ${k.ausentes + k.justificados} ausentes` : "Sin lista"}>
            {k.label} {k.tomada ? `✓ ${k.presentes}/${k.activos}` : "· pendiente"}
          </Link>
        ))}
      </div>
    </div>
  )
}
