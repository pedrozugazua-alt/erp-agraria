"use client"

import Link from "next/link"
import type { EntornoTipo } from "@/types/database"
import { entornoVisual } from "@/lib/entorno-visual"
import { QuickProduccionDialog } from "./quick-produccion-dialog"
import { CARGAS, tipoPorEntorno } from "@/lib/carga-diaria-config"

interface Responsable {
  id: string
  rol: string
  profiles: { nombre: string; apellido: string } | null
}

interface Props {
  id: string
  nombre: string
  tipo: EntornoTipo
  descripcion: string | null
  hectareas: number | null
  responsables: Responsable[]
}


const ROL_LABEL: Record<string, string> = {
  jefe_area:       "Jefe",
  maestro_seccion: "Mº Sección",
}

export function EntornoListRow({ id, nombre, tipo, descripcion, hectareas, responsables }: Props) {
  const cfg = entornoVisual(tipo)
  const Icon = cfg.icon
  const hasQuickAction = tipo !== "avicola"
  const jefe = responsables.find((r) => r.rol === "jefe_area")
  const maestro = responsables.find((r) => r.rol === "maestro_seccion")

  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-3 transition-colors last:border-b-0 hover:bg-muted/50 sm:gap-4">
      {/* Icon */}
      <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${cfg.chip}`}>
        <Icon className="size-5" strokeWidth={1.5} />
      </div>

      {/* Name + info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-sm text-foreground truncate">{nombre}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${cfg.chip}`}>
            {cfg.label}
          </span>
          {hectareas && (
            <span className="text-[10px] text-muted-foreground tabular">{hectareas} ha</span>
          )}
        </div>
        {descripcion && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{descripcion}</p>
        )}
      </div>

      {/* Responsables — hidden on small screens */}
      <div className="hidden lg:block w-44 shrink-0 space-y-0.5">
        {jefe?.profiles && (
          <p className="text-xs text-muted-foreground truncate">
            <span className="text-muted-foreground">{ROL_LABEL.jefe_area}: </span>
            {jefe.profiles.apellido}, {jefe.profiles.nombre}
          </p>
        )}
        {maestro?.profiles && (
          <p className="text-xs text-muted-foreground truncate">
            <span className="text-muted-foreground">{ROL_LABEL.maestro_seccion}: </span>
            {maestro.profiles.apellido}, {maestro.profiles.nombre}
          </p>
        )}
        {!jefe && !maestro && (
          <p className="text-xs text-muted-foreground/60 italic">Sin responsables</p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {tipoPorEntorno(tipo) ? (
          <Link href={`/cargar/${id}`} className="whitespace-nowrap rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white">
            + {CARGAS[tipoPorEntorno(tipo)!].verbo}
          </Link>
        ) : hasQuickAction && <QuickProduccionDialog tipo={tipo} entornoId={id} variant="row" />}
        <Link
          href={`/entornos/${id}`}
          className="px-3 py-1.5 text-xs font-medium text-foreground border border-border rounded-lg hover:bg-muted transition-colors whitespace-nowrap"
        >
          Ver detalle →
        </Link>
      </div>
    </div>
  )
}
