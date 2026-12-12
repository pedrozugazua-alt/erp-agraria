import Link from "next/link"
import { ChevronLeft } from "lucide-react"

interface Props {
  titulo: string
  descripcion?: string
  actions?: React.ReactNode
}

export function SubpaginaHeader({ titulo, descripcion, actions }: Props) {
  return (
    <div className="mb-6">
      <Link
        href="/configuracion"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary mb-3 transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Volver a Configuración
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">{titulo}</h2>
          {descripcion && (
            <p className="text-sm text-muted-foreground mt-0.5">{descripcion}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  )
}
