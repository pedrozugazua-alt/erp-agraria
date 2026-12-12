import Link from "next/link"
import type { EntornoTipo } from "@/types/database"
import { entornoVisual } from "@/lib/entorno-visual"
import { KpiStrip, KpiCell } from "@/components/ui/molde"
import { EditarEntornoDialog } from "./editar-entorno-dialog"

interface Props {
  id: string
  nombre: string
  tipo: EntornoTipo
  /** Etiqueta del tipo cuando no alcanza con el genérico (ej. Vivero / Monte frutal, que son tipo huerta). */
  tipoLabel?: string
  descripcion: string | null
  hectareas: number | null
  cicloActivo?: { anio: string | number } | null
  responsables?: string[]
  kpis?: { label: string; valor: number | string; sub?: string }[]
  /** Acciones (ej. "Lo cargado"), a la derecha del título. */
  acciones?: React.ReactNode
}

/** Encabezado del entorno (rediseño): ruta, ícono, nombre, datos y números clave. */
export function EntornoHero({ id, nombre, tipo, tipoLabel, descripcion, hectareas, cicloActivo, responsables = [], kpis = [], acciones }: Props) {
  const cfg = entornoVisual(tipo)
  const Icon = cfg.icon
  const datos = [
    tipoLabel ?? cfg.label,
    hectareas != null ? `${hectareas} ha` : null,
    responsables.length ? `Responsable: ${responsables.join(", ")}` : null,
    cicloActivo ? `Ciclo ${cicloActivo.anio}` : null,
  ].filter(Boolean).join(" · ")

  return (
    <div className="space-y-5">
      <nav aria-label="Ruta" className="hidden text-[13px] font-semibold text-muted-foreground md:block">
        <Link href="/entornos" className="text-primary hover:underline">Entornos</Link> <span aria-hidden="true">/</span> {nombre}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${cfg.chip}`}>
            <Icon className="size-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold leading-tight tracking-tight text-foreground sm:text-[22px] sm:leading-7">{nombre}</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{datos}</p>
            {descripcion && <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">{descripcion}</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {acciones}
          <EditarEntornoDialog id={id} nombre={nombre} descripcion={descripcion} hectareas={hectareas} tipo={tipo} />
        </div>
      </div>

      {kpis.length > 0 && (
        <KpiStrip>
          {kpis.slice(0, 4).map((k) => <KpiCell key={k.label} label={k.label} valor={k.valor} sub={k.sub} />)}
        </KpiStrip>
      )}
    </div>
  )
}
