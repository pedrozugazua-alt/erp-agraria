import { Badge } from "@/components/ui/badge"
import type { MovimientoTipo } from "@/types/database"

const CONFIG: Record<MovimientoTipo, { label: string; color: string }> = {
  produccion:      { label: "Producción",      color: "bg-success-muted text-success" },
  traslado:        { label: "Traslado",         color: "bg-info-muted text-info" },
  consumo:         { label: "Consumo",          color: "bg-warning-muted text-warning" },
  venta:           { label: "Venta",            color: "bg-danger-muted text-danger" },
  ingreso_externo: { label: "Ingreso externo",  color: "bg-muted text-foreground" },
}

export function MovimientoTipoBadge({ tipo }: { tipo: MovimientoTipo }) {
  const c = CONFIG[tipo]
  return (
    <Badge className={`${c.color} border-0 font-normal text-xs`}>{c.label}</Badge>
  )
}
