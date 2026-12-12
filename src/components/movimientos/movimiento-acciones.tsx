"use client"

import { useTransition } from "react"
import { Trash2 } from "lucide-react"
import { eliminarMovimiento } from "@/lib/actions/entornos"
import { toast } from "sonner"

export function MovimientoAcciones({ id, detalle }: { id: string; detalle: string }) {
  const [deleting, startDelete] = useTransition()

  const borrar = () => {
    if (!confirm(`¿Borrar este movimiento (${detalle})? Si afectó stock, se revierte.`)) return
    startDelete(async () => {
      const r = await eliminarMovimiento(id)
      if (r?.error) toast.error(r.error)
      else toast.success("Movimiento eliminado")
    })
  }

  return (
    <button
      onClick={borrar}
      disabled={deleting}
      className="p-1.5 rounded text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      title="Eliminar movimiento"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  )
}
