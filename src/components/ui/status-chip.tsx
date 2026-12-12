import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Chip de estado. Reemplaza los ~300 pares de fondo+texto escritos a mano en
 * las pantallas (que además usaban 3 tonos de texto distintos sobre el mismo
 * fondo ámbar).
 *
 * Dos reglas del sistema:
 * - El tono viene de los tokens semánticos, no del verde de marca.
 * - El estado se lee por texto + forma, no solo por color (daltonismo y sol
 *   de frente en el campo). Para eso está `stripe`.
 */
const statusChipVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-medium [&>svg]:size-3 [&>svg]:shrink-0",
  {
    variants: {
      tono: {
        neutral: "border-border bg-muted text-muted-foreground",
        exito: "border-success/20 bg-success-muted text-success",
        atencion: "border-warning/20 bg-warning-muted text-warning",
        riesgo: "border-danger/20 bg-danger-muted text-danger",
        info: "border-info/20 bg-info-muted text-info",
      },
      size: {
        sm: "px-1.5 py-0 text-[10px]",
        md: "px-2 py-0.5 text-label",
        lg: "px-2.5 py-1 text-dense",
      },
    },
    defaultVariants: { tono: "neutral", size: "md" },
  }
)

export type StatusTono = NonNullable<
  VariantProps<typeof statusChipVariants>["tono"]
>

interface StatusChipProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof statusChipVariants> {
  /** Punto de color a la izquierda: refuerza el estado sin depender del fondo. */
  dot?: boolean
}

function StatusChip({
  className,
  tono,
  size,
  dot,
  children,
  ...props
}: StatusChipProps) {
  return (
    <span
      data-slot="status-chip"
      className={cn(statusChipVariants({ tono, size }), className)}
      {...props}
    >
      {dot && (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      )}
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Vocabularios reales de la escuela                                   */
/* ------------------------------------------------------------------ */

/** Trayectoria educativa (régimen provincial). */
export type Trayectoria = "TEA" | "TEP" | "TED"

const TRAYECTORIA: Record<Trayectoria, { tono: StatusTono; texto: string }> = {
  TEA: { tono: "exito", texto: "Aprobación sostenida" },
  TEP: { tono: "atencion", texto: "En proceso" },
  TED: { tono: "riesgo", texto: "Discontinua" },
}

export function trayectoriaTono(t: Trayectoria | string | null): StatusTono {
  if (!t) return "neutral"
  return TRAYECTORIA[t.toUpperCase() as Trayectoria]?.tono ?? "neutral"
}

/**
 * Chip de trayectoria. Muestra la sigla (que es como la nombra la escuela) y
 * lleva el significado en el `title` para quien no la conoce.
 */
export function TrayectoriaChip({
  valor,
  detalle,
  ...props
}: { valor: Trayectoria | string | null; detalle?: boolean } & Omit<
  StatusChipProps,
  "tono" | "children"
>) {
  if (!valor) {
    return (
      <StatusChip tono="neutral" {...props}>
        Sin datos
      </StatusChip>
    )
  }
  const sigla = valor.toUpperCase() as Trayectoria
  const def = TRAYECTORIA[sigla]
  return (
    <StatusChip tono={def?.tono ?? "neutral"} title={def?.texto} {...props}>
      {sigla}
      {detalle && def && (
        <span className="font-normal opacity-70">· {def.texto}</span>
      )}
    </StatusChip>
  )
}

/**
 * Chip de atraso en días. Es el patrón que más se repite en la app
 * (producción sin registrar, notas sin cargar, tareas vencidas).
 * `umbral` es a partir de cuántos días pasa a riesgo.
 */
export function AtrasoChip({
  dias,
  umbral = 7,
  ...props
}: { dias: number | null; umbral?: number } & Omit<
  StatusChipProps,
  "tono" | "children"
>) {
  if (dias === null) {
    return (
      <StatusChip tono="riesgo" {...props}>
        Sin registro
      </StatusChip>
    )
  }
  if (dias <= 0) {
    return (
      <StatusChip tono="exito" {...props}>
        Al día
      </StatusChip>
    )
  }
  const tono: StatusTono = dias >= umbral ? "riesgo" : "atencion"
  return (
    <StatusChip tono={tono} className="tabular" {...props}>
      {dias === 1 ? "Hace 1 día" : `Hace ${dias} días`}
    </StatusChip>
  )
}

export { StatusChip, statusChipVariants }
