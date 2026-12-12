import { Badge } from "@/components/ui/badge"
import type { EntornoTipo } from "@/types/database"

const CONFIG: Record<EntornoTipo, { label: string; emoji: string; color: string }> = {
  agricultura:        { label: "Agricultura",         emoji: "🌾", color: "bg-success-muted text-success" },
  porcinos:           { label: "Porcinos",            emoji: "🐷", color: "bg-danger-muted text-danger" },
  tambo:              { label: "Tambo",               emoji: "🐄", color: "bg-info-muted text-info" },
  avicola:            { label: "Avícola",             emoji: "🐔", color: "bg-warning-muted text-warning" },
  avicola_parrillero: { label: "Pollos parrilleros",  emoji: "🍗", color: "bg-warning-muted text-warning" },
  avicola_postura:    { label: "Gallinas ponedoras",  emoji: "🥚", color: "bg-warning-muted text-warning" },
  apicola:            { label: "Apícola",             emoji: "🐝", color: "bg-warning-muted text-warning" },
  huerta:             { label: "Huerta",              emoji: "🥦", color: "bg-success-muted text-success" },
  industria:          { label: "Industria",           emoji: "🏭", color: "bg-info-muted text-info" },
}

export function EntornoTipoBadge({ tipo }: { tipo: EntornoTipo }) {
  const c = CONFIG[tipo]
  return (
    <Badge className={`${c.color} border-0 font-normal text-xs gap-1`}>
      <span>{c.emoji}</span>
      {c.label}
    </Badge>
  )
}

export function entornoEmoji(tipo: EntornoTipo) {
  return CONFIG[tipo].emoji
}

export function entornoLabel(tipo: EntornoTipo) {
  return CONFIG[tipo].label
}
