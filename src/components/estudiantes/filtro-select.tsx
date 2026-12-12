"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { ChevronDown } from "lucide-react"

/**
 * Filtro desplegable "Curso: Todos ▾". Es un <select> nativo (en el celular abre
 * la ruleta del sistema) que escribe un parámetro de la URL y conserva el resto.
 */
export function FiltroSelect({ param, label, opciones }: {
  param: string
  label: string
  opciones: { value: string; label: string }[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const actual = sp.get(param) ?? ""
  const sel = opciones.find((o) => o.value === actual) ?? opciones[0]

  return (
    <label className="relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-[13px] text-foreground hover:border-primary/40">
      <span className="text-muted-foreground">{label}:</span>
      <b className="font-semibold">{sel?.label}</b>
      <ChevronDown className="size-3.5 text-muted-foreground" />
      <select
        aria-label={label}
        value={actual}
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString())
          if (e.target.value) p.set(param, e.target.value); else p.delete(param)
          const s = p.toString()
          conCarga(router).push(s ? `${pathname}?${s}` : pathname)
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {opciones.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}
