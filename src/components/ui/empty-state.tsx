import Link from "next/link"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

/**
 * EmptyState — vacío con causa y salida.
 *
 * Antes: una tabla en blanco, o texto en itálica tipo "Sin registros". El
 * usuario no sabe si falta cargar algo, si el filtro es muy angosto, o si el
 * módulo no aplica. Acá el mensaje dice qué falta y ofrece la acción.
 *
 * `motivo="filtro"` es el caso más común y el que más confunde: hay datos,
 * pero el filtro los esconde.
 */
interface EmptyStateProps {
  /** Ícono de lucide. Preferido sobre emoji. */
  icon?: React.ElementType
  /** Emoji, para los casos que ya lo usaban. */
  emoji?: string
  title: string
  /** Por qué está vacío y qué hacer. */
  subtitle?: string
  /** Acción primaria: link. */
  actionHref?: string
  actionLabel?: string
  /** Acción primaria: componente propio (dialog de alta, etc.). */
  action?: React.ReactNode
  motivo?: "vacio" | "filtro" | "sin-permiso"
  className?: string
}

export function EmptyState({
  icon: Icon,
  emoji,
  title,
  subtitle,
  actionHref,
  actionLabel,
  action,
  motivo = "vacio",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-border bg-card px-4 py-12 text-center",
        motivo === "filtro" && "border-dashed",
        className
      )}
    >
      {Icon && (
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted">
          <Icon className="size-5 text-muted-foreground" />
        </div>
      )}
      {!Icon && emoji && <div className="mb-2 text-3xl">{emoji}</div>}

      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {subtitle && (
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          {subtitle}
        </p>
      )}

      {(action || (actionHref && actionLabel)) && (
        <div className="mt-4">
          {action ?? (
            <Button render={<Link href={actionHref!} />} size="sm">
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
