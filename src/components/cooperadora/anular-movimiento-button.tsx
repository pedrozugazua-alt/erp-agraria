"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { anularCajaMovimiento } from "@/lib/actions/caja"

export function AnularMovimientoButton({ movimientoId }: { movimientoId: string }) {
  const [confirm, setConfirm] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()

  function handleAnular() {
    const fd = new FormData()
    fd.set("movimiento_id", movimientoId)
    start(async () => { await anularCajaMovimiento(fd); router.refresh() })
  }

  if (!confirm) {
    return (
      <button type="button" onClick={() => setConfirm(true)}
        className="text-[10px] text-muted-foreground hover:text-red-500 transition-colors font-medium">
        Anular
      </button>
    )
  }

  return (
    <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 whitespace-nowrap">
      <span className="text-[10px] text-red-700">¿Anular?</span>
      <button onClick={handleAnular} disabled={pending}
        className="text-[10px] font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
        {pending ? "…" : "Sí"}
      </button>
      <button onClick={() => setConfirm(false)}
        className="text-[10px] text-muted-foreground hover:text-foreground ml-0.5">No</button>
    </div>
  )
}
