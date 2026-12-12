"use client"

import { useState } from "react"
import { Label } from "@/components/ui/label"

export interface GlobalOpcion { id: string; nombre: string }

/**
 * Campos para marcar una materia como GLOBAL (agrupa otras y promedia) o como
 * COMPONENTE de una global. Excluyentes: si es global no puede tener padre.
 */
export function MateriaGlobalFields({
  globales, defaultEsGlobal = false, defaultPadreId = null, selfId,
}: {
  globales: GlobalOpcion[]
  defaultEsGlobal?: boolean
  defaultPadreId?: string | null
  selfId?: string
}) {
  const [esGlobal, setEsGlobal] = useState(defaultEsGlobal)
  const opciones = globales.filter((g) => g.id !== selfId)

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <label className="flex items-start gap-2 text-sm cursor-pointer">
        <input type="checkbox" name="es_global" value="true" defaultChecked={defaultEsGlobal}
          onChange={(e) => setEsGlobal(e.target.checked)} className="accent-primary mt-0.5" />
        <span className="text-foreground">Es materia <b>global</b> — agrupa sub-materias y muestra el <b>promedio</b> de sus notas cuatrimestrales (ej. Agrosistemas).</span>
      </label>

      {!esGlobal && (
        <div className="space-y-1 pl-6">
          <Label className="text-xs font-medium text-foreground">Forma parte de una materia global (opcional)</Label>
          {opciones.length === 0 ? (
            <p className="text-label text-muted-foreground">Todavía no hay materias globales. Creá una marcando la casilla de arriba.</p>
          ) : (
            <>
              <select name="materia_padre_id" defaultValue={defaultPadreId ?? ""}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Ninguna (materia normal) —</option>
                {opciones.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
              </select>
              <p className="text-[10px] text-muted-foreground">Si es un componente (ej. una de las partes de Agrosistemas), elegí acá la global.</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
