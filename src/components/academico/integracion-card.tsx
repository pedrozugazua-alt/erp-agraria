"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { NuevaIntegracionDialog } from "./nueva-integracion-dialog"
import { eliminarIntegracion } from "@/lib/actions/academico"
import { EntornoTipoBadge } from "@/components/entornos/entorno-tipo-badge"
import { Pencil, Trash2 } from "lucide-react"
import type { AlumnoConCurso, Materia, IntegracionCurricular } from "@/lib/queries/academico"
import type { EntornoTipo } from "@/types/database"

interface Props {
  integracion: IntegracionCurricular
  entornos: { id: string; nombre: string }[]
  materias: Materia[]
  alumnos: AlumnoConCurso[]
  cicloId?: string
  puedeEditar: boolean
}

export function IntegracionCard({ integracion, entornos, materias, alumnos, cicloId, puedeEditar }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const entorno = integracion.entornos as { nombre: string; tipo: EntornoTipo } | null
  const mats = integracion.integracion_materias
  const alumnosCount = integracion.integracion_alumnos.length

  function handleDelete() {
    const fd = new FormData()
    fd.set("integracion_id", integracion.id)
    startTransition(async () => {
      await eliminarIntegracion(null, fd)
      router.refresh()
    })
  }

  return (
    <div className="bg-card border border-border rounded-lg p-5 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-foreground mb-1">{integracion.titulo}</h3>
          {integracion.descripcion && (
            <p className="text-sm text-muted-foreground line-clamp-2">{integracion.descripcion}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {entorno && <EntornoTipoBadge tipo={entorno.tipo} />}
          {puedeEditar && (
            <div className="flex items-center gap-1">
              <NuevaIntegracionDialog
                cicloId={cicloId}
                entornos={entornos}
                materias={materias}
                alumnos={alumnos}
                integracion={integracion}
                trigger={
                  <button className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-success-muted transition-colors" title="Editar">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                }
              />
              {!confirmDelete ? (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="Eliminar"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-1">
                  <span className="text-xs text-red-700">¿Eliminar?</span>
                  <button onClick={handleDelete} disabled={isPending}
                    className="text-xs font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
                    {isPending ? "..." : "Sí"}
                  </button>
                  <button onClick={() => setConfirmDelete(false)}
                    className="text-xs text-muted-foreground hover:text-foreground ml-0.5">
                    No
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Materias */}
      {mats.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <span className="text-xs text-muted-foreground">Materias:</span>
          {mats.map((im, idx) => (
            im.materias && (
              <Badge key={idx} className="bg-muted text-foreground border-0 text-xs font-normal">
                {im.materias.nombre}
              </Badge>
            )
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap border-t border-border pt-3">
        <span className="flex items-center gap-1">
          <span className="font-mono font-semibold text-primary">{alumnosCount}</span>
          alumnos
        </span>
        {entorno && <span>{entorno.nombre}</span>}
        {integracion.fecha_inicio && (
          <span>
            {new Date(integracion.fecha_inicio + "T12:00:00Z").toLocaleDateString("es-AR")}
            {integracion.fecha_fin ? ` → ${new Date(integracion.fecha_fin + "T12:00:00Z").toLocaleDateString("es-AR")}` : ""}
          </span>
        )}
      </div>
    </div>
  )
}
