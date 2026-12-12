"use client"

import { useState, useTransition } from "react"
import { Lock, LockOpen } from "lucide-react"
import { setVentanaCarga } from "@/lib/actions/ventanas-carga"

type TipoVentana = "avance" | "cuatrimestre"

export interface VentanaItem {
  tipo: TipoVentana
  clave: string
  label: string
  abierta: boolean
}

function Toggle({ cicloId, item }: { cicloId: string; item: VentanaItem }) {
  const [abierta, setAbierta] = useState(item.abierta)
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    const next = !abierta
    setAbierta(next) // optimista
    setError(null)
    start(async () => {
      const r = await setVentanaCarga(cicloId, item.tipo, item.clave, next)
      if (r?.error) { setAbierta(!next); setError(r.error) }
    })
  }

  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-2">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${item.tipo === "avance" ? "bg-info-muted text-info" : "bg-info-muted text-info"}`}>
          {item.tipo === "avance" ? "Avance" : "Cuatrimestre"}
        </span>
        <span className="text-sm font-medium text-foreground">{item.label}</span>
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors disabled:opacity-50 ${
          abierta
            ? "bg-success-muted text-success border-success/30 hover:bg-success-muted"
            : "bg-muted text-muted-foreground border-border hover:bg-muted"
        }`}
      >
        {abierta ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
        {abierta ? "Abierta" : "Cerrada"}
      </button>
    </div>
  )
}

export function VentanasCargaPanel({ cicloId, items }: { cicloId: string; items: VentanaItem[] }) {
  return (
    <div className="bg-card rounded-lg border border-border divide-y divide-border">
      {items.map((it) => (
        <Toggle key={`${it.tipo}:${it.clave}`} cicloId={cicloId} item={it} />
      ))}
    </div>
  )
}
