import Link from "next/link"

import { cn } from "@/lib/utils"

/**
 * StatCard — tarjeta de KPI.
 *
 * Antes: `KpiCard` vivía dentro de `dashboard/page.tsx` y cada pantalla hacía
 * su propia versión, con paddings y tamaños distintos. Los tonos además se
 * nombraban por color (`verde`, `rojo`), que es lo que queremos dejar de hacer:
 * el color se deriva del significado.
 *
 * Se aceptan los nombres viejos como alias para poder migrar pantalla por
 * pantalla sin romper las que todavía no se tocaron.
 */

export type StatTono = "neutral" | "exito" | "atencion" | "riesgo" | "info"

/** Alias de los nombres por color que usaban las pantallas antes. */
type StatTonoLegacy = "verde" | "amarillo" | "rojo" | "azul" | "violeta"

const ALIAS: Record<StatTonoLegacy, StatTono> = {
  verde: "exito",
  amarillo: "atencion",
  rojo: "riesgo",
  azul: "info",
  violeta: "info",
}

const TONOS: Record<
  StatTono,
  { cifra: string; icono: string; franja: string }
> = {
  neutral: {
    cifra: "text-foreground",
    icono: "bg-muted text-primary",
    franja: "",
  },
  exito: {
    cifra: "text-success",
    icono: "bg-success-muted text-success",
    franja: "border-l-[3px] border-l-success",
  },
  atencion: {
    cifra: "text-warning",
    icono: "bg-warning-muted text-warning",
    franja: "border-l-[3px] border-l-warning",
  },
  riesgo: {
    cifra: "text-danger",
    icono: "bg-danger-muted text-danger",
    franja: "border-l-[3px] border-l-danger",
  },
  info: {
    cifra: "text-info",
    icono: "bg-info-muted text-info",
    franja: "border-l-[3px] border-l-info",
  },
}

interface StatCardProps {
  label: string
  value: number | string
  /** Línea de contexto bajo la cifra. */
  sub?: string
  icon?: React.ElementType
  tono?: StatTono | StatTonoLegacy
  href?: string
  /** Unidad pegada a la cifra, en chico (L, kg, %). */
  unidad?: string
  className?: string
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tono = "neutral",
  href,
  unidad,
  className,
}: StatCardProps) {
  const t = TONOS[(ALIAS as Record<string, StatTono>)[tono] ?? (tono as StatTono)]

  const inner = (
    <div
      className={cn(
        "flex h-full flex-col rounded-lg border border-border bg-card p-4",
        // Solo lo que requiere acción lleva franja: mantiene la jerarquía.
        t.franja,
        href && "transition-colors hover:border-primary/40 hover:bg-muted/40",
        className
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">{label}</p>
        {Icon && (
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              t.icono
            )}
          >
            <Icon className="size-4" />
          </div>
        )}
      </div>
      <p
        className={cn(
          "font-serif text-figure font-bold tracking-tight tabular",
          t.cifra
        )}
      >
        {value}
        {unidad && (
          <span className="ml-1 text-sm font-medium text-muted-foreground">
            {unidad}
          </span>
        )}
      </p>
      <p className="mt-1 min-h-4 text-xs text-muted-foreground">{sub ?? ""}</p>
    </div>
  )

  if (href) {
    return (
      <Link href={href} className="block" data-touch>
        {inner}
      </Link>
    )
  }
  return inner
}

/** Fila de KPIs. Las columnas se llenan sin dejar tarjetas solas estiradas. */
export function StatGrid({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4",
        className
      )}
    >
      {children}
    </div>
  )
}
