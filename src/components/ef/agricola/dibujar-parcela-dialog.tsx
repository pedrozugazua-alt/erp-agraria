"use client"

import { useState, type ReactElement } from "react"
import dynamic from "next/dynamic"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { MapPin } from "lucide-react"
import type { AgricolaLote } from "@/lib/queries/agricola"
import type { EscuelaCentro } from "@/lib/queries/escuela"

const ParcelaMap = dynamic(
  () => import("@/components/ef/agricola/parcela-map").then((m) => m.ParcelaMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full rounded-lg border border-border bg-background flex items-center justify-center" style={{ height: 420 }}>
        <p className="text-sm text-muted-foreground">Cargando mapa…</p>
      </div>
    ),
  }
)

export function DibujarParcelaDialog({ lote, entornoId, escuelaCentro, otrosLotes = [], trigger }: { lote: AgricolaLote; entornoId: string; escuelaCentro: EscuelaCentro | null; otrosLotes?: AgricolaLote[]; trigger?: ReactElement }) {
  const [open, setOpen] = useState(false)
  const tieneMapa = !!lote.geojson
  const otrosContornos = otrosLotes
    .filter((l) => l.id !== lote.id && l.geojson)
    .map((l) => ({ id: l.id, nombre: l.nombre, geojson: l.geojson as object }))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger ?? (
        <button type="button" onClick={(e) => e.stopPropagation()}
          className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
            tieneMapa
              ? "text-success hover:bg-success-muted"
              : "text-muted-foreground hover:text-primary hover:bg-success-muted"}`}
          title={tieneMapa ? "Ver / redibujar en mapa" : "Marcar tamaño real en mapa"}>
          <MapPin className="w-3 h-3" />
          <span className="text-label">{tieneMapa ? "Mapa ✓" : "Mapa"}</span>
        </button>
      )} />
      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-2xl bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Tamaño real · {lote.nombre}</DialogTitle>
          <p className="text-xs text-muted-foreground">Dibujá el contorno sobre la imagen satelital para calcular la superficie real.</p>
        </DialogHeader>
        {open && (
          <ParcelaMap
            loteId={lote.id}
            entornoId={entornoId}
            geojson={lote.geojson}
            escuelaCentro={escuelaCentro}
            otrosContornos={otrosContornos}
            onSaved={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
