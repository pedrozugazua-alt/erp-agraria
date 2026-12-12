"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useCallback } from "react"
import { Search } from "lucide-react"

const TIPOS = ["produccion", "traslado", "consumo", "venta"] as const

const TIPO_LABELS: Record<string, string> = {
  produccion: "Producción",
  traslado: "Traslado",
  consumo: "Consumo",
  venta: "Venta",
}

export function MovimientosFilters({ total }: { total: number }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const q = searchParams.get("q") ?? ""
  const tipo = searchParams.get("tipo") ?? ""

  const update = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
      conCarga(router).replace(`${pathname}?${params.toString()}`)
    },
    [searchParams, pathname, router]
  )

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="relative flex-1 min-w-0 sm:flex-none">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="search"
          placeholder="Buscar producto, entorno..."
          defaultValue={q}
          onChange={(e) => update("q", e.target.value)}
          className="pl-8 pr-3 py-1.5 text-sm border border-border rounded-lg bg-card focus:outline-none focus:ring-1 focus:ring-ring/30 focus:border-primary/50 w-full sm:w-56"
        />
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        <button
          onClick={() => update("tipo", "")}
          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
            !tipo
              ? "bg-primary text-white"
              : "bg-card border border-border text-muted-foreground hover:border-primary/40"
          }`}
        >
          Todos ({total})
        </button>
        {TIPOS.map((t) => (
          <button
            key={t}
            onClick={() => update("tipo", tipo === t ? "" : t)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              tipo === t
                ? "bg-primary text-white"
                : "bg-card border border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            {TIPO_LABELS[t]}
          </button>
        ))}
      </div>
    </div>
  )
}
