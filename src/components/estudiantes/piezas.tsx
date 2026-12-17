import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

// ────────────────────────────────────────────────────────────────────────
// Piezas compartidas del grupo Estudiantes (Resumen, Nómina, Seguimiento,
// Ficha). Toda pantalla sigue el mismo orden: indicadores → filtros → lista.
// ────────────────────────────────────────────────────────────────────────

type Tono = "neutral" | "riesgo" | "atencion" | "exito" | "info" | "primario"

const CIFRA: Record<Tono, string> = {
  neutral: "text-foreground",
  riesgo: "text-danger",
  atencion: "text-warning",
  exito: "text-success",
  info: "text-info",
  primario: "text-primary",
}

/** Franja de indicadores: una sola tarjeta con celdas iguales (máx. 4). */
export function KpiStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={cn(
      "grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-4",
      "[&>*]:border-border [&>*]:border-b [&>*:nth-last-child(-n+2)]:border-b-0 [&>*:nth-child(odd)]:border-r lg:[&>*]:border-b-0 lg:[&>*]:border-r lg:[&>*:last-child]:border-r-0",
      className,
    )}>
      {children}
    </section>
  )
}

export function KpiCell({
  label, valor, unidad, sub, tono = "neutral", href, children, accion,
}: {
  label: string
  /** Botón chico al lado del título (ej. ajustar criterio). */
  accion?: React.ReactNode
  valor?: React.ReactNode
  unidad?: string
  sub?: React.ReactNode
  tono?: Tono
  href?: string
  children?: React.ReactNode
}) {
  const body = (
    <>
      {accion ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2"><p className="text-xs font-medium text-muted-foreground">{label}</p>{accion}</div>
      ) : <p className="text-xs font-medium text-muted-foreground">{label}</p>}
      {valor != null && (
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className={cn("font-mono text-2xl font-bold leading-none tabular", CIFRA[tono])}>{valor}</span>
          {unidad && <span className="text-xs text-muted-foreground">{unidad}</span>}
        </p>
      )}
      {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
      {children}
    </>
  )
  const cls = "block min-w-0 px-4 py-3 sm:px-5 sm:py-3.5"
  return href
    ? <Link href={href} className={cn(cls, "transition-colors hover:bg-muted/60")}>{body}</Link>
    : <div className={cls}>{body}</div>
}

/** Selector segmentado con links (filtro de una sola opción). */
export function Segmented({ opciones, label }: { opciones: { label: string; href: string; activo: boolean }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-[10px] bg-muted p-[3px]">
      {opciones.map((o) => (
        <Link key={o.label} href={o.href} aria-current={o.activo ? "true" : undefined}
          className={cn("flex h-9 items-center rounded-lg px-3 text-[13px] transition-colors",
            o.activo ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </Link>
      ))}
    </div>
  )
}

/** Barra de filtros: una sola fila, envuelve en mobile. */
export function FiltrosBar({ children }: { children: React.ReactNode }) {
  return (
    <section aria-label="Filtros" className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-2">
      {children}
    </section>
  )
}

/** Pestañas de Seguimiento: Alertas · Recursantes · Intensificación (un solo módulo en el menú). */
export function SeguimientoTabs({ activo, counts }: {
  activo: "alertas" | "recursantes" | "intensificacion"
  counts?: Partial<Record<"alertas" | "recursantes" | "intensificacion", number>>
}) {
  const tabs = [
    { id: "alertas", label: "Alertas", href: "/alertas" },
    { id: "recursantes", label: "Recursantes", href: "/recursantes" },
    { id: "intensificacion", label: "Intensificación", href: "/intensificacion" },
  ] as const
  return (
    <nav aria-label="Seguimiento" className="-mx-3 flex gap-1 overflow-x-auto border-b border-border px-3 sm:mx-0 sm:px-0">
      {tabs.map((t) => {
        const on = t.id === activo
        const n = counts?.[t.id]
        return (
          <Link key={t.id} href={t.href} aria-current={on ? "page" : undefined}
            className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-sm whitespace-nowrap transition-colors",
              on ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
            {n != null && (
              <span className={cn("rounded-full px-2 py-px font-mono text-xs", on ? "bg-success-muted text-success" : "bg-muted text-muted-foreground")}>{n}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

/** Tarjeta de acceso rápido (Resumen). */
export function AccesoCard({ titulo, valor, sub, href, tono = "neutral" }: { titulo: string; valor: React.ReactNode; sub: string; href: string; tono?: Tono }) {
  return (
    <Link href={href} className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <span className="flex items-center justify-between text-sm font-semibold text-foreground">
        {titulo}<ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </span>
      <span>
        <span className={cn("block font-mono text-2xl font-semibold tabular", CIFRA[tono])}>{valor}</span>
        <span className="block text-xs text-muted-foreground">{sub}</span>
      </span>
    </Link>
  )
}
