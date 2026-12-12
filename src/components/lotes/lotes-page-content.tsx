"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import { Map as MapIcon } from "lucide-react"
import Link from "next/link"
import { area } from "@turf/area"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { LoteRow } from "@/lib/queries/entornos"
import type { LoteMapItem, ParcelaMapItem } from "@/components/lotes/lotes-map"
import type { ParcelaMapeada } from "@/lib/queries/agricola"
import { fechaLocal } from "@/lib/utils"

const LotesMap = dynamic(
  () => import("@/components/lotes/lotes-map").then((m) => m.LotesMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full rounded-lg border border-border bg-background flex items-center justify-center" style={{ height: 520 }}>
        <p className="text-sm text-muted-foreground">Cargando mapa…</p>
      </div>
    ),
  }
)

interface Props {
  lotes: LoteRow[]
  lotesFiltrados: LoteRow[]
  query: string
  parcelas?: ParcelaMapeada[]
}

export function LotesPageContent({ lotes, lotesFiltrados, query, parcelas = [] }: Props) {
  const [tab, setTab] = useState("lista")

  const lotesParaMapa: LoteMapItem[] = lotes.map((l) => ({
    id: l.id,
    codigo: l.codigo,
    entorno: (l.entornos as { nombre: string } | null)?.nombre ?? null,
    geojson: l.geojson,
  }))
  const parcelasParaMapa: ParcelaMapItem[] = parcelas.map((p) => ({
    id: p.id, nombre: p.nombre, entorno: p.entorno, geojson: p.geojson,
  }))

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList variant="line" className="mb-4">
        <TabsTrigger value="lista">Lista</TabsTrigger>
        <TabsTrigger value="mapa">
          Mapa
          {lotes.filter((l) => l.geojson).length + parcelasParaMapa.length > 0 && (
            <span className="ml-1.5 text-[10px] bg-success-muted text-success px-1.5 py-0.5 rounded-full font-medium">
              {lotes.filter((l) => l.geojson).length + parcelasParaMapa.length}
            </span>
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="lista">
        {lotesFiltrados.length === 0 && !query ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Todavía no hay lotes de trazabilidad (producción → venta). Estas son las parcelas agrícolas con contorno marcado:
            </p>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {parcelas.map((p) => (
                <Link
                  key={p.id}
                  href={p.entorno_id ? `/entornos/${p.entorno_id}` : "#"}
                  className="group rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-success-muted text-success">
                      <MapIcon className="size-4" />
                    </div>
                    {p.superficie_ha != null && (
                      <span className="font-mono text-lg font-semibold tabular-nums text-foreground">{p.superficie_ha.toLocaleString("es-AR", { maximumFractionDigits: 1 })} <span className="text-xs font-normal text-muted-foreground">ha</span></span>
                    )}
                  </div>
                  <p className="mt-3 font-semibold text-foreground">{p.nombre}</p>
                  <p className="text-xs text-muted-foreground">{p.entorno ?? "Agricultura"} · contorno ✓</p>
                </Link>
              ))}
            </div>
            <button type="button" onClick={() => setTab("mapa")} className="text-xs font-medium text-primary hover:underline">Ver todas en el mapa →</button>
          </div>
        ) : lotesFiltrados.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm text-muted-foreground">Sin resultados para <strong>&ldquo;{query}&rdquo;</strong>.</p>
          </div>
        ) : (
          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-background hover:bg-background">
                  <TableHead className="text-xs text-muted-foreground font-medium">Código</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Entorno</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Superficie</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Inicio</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Fin</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lotesFiltrados.map((l) => {
                  const prod = l.productos as { nombre: string } | null
                  const entorno = l.entornos as { id: string; nombre: string } | null
                  const ha = l.geojson
                    ? (() => {
                        try {
                          const m2 = area(l.geojson as GeoJSON.Feature)
                          return Math.round(m2 / 10) / 1000
                        } catch {
                          return null
                        }
                      })()
                    : null
                  return (
                    <TableRow key={l.id} className="hover:bg-background">
                      <TableCell className="text-sm font-mono font-semibold text-primary">
                        {l.codigo}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">{prod?.nombre ?? "—"}</TableCell>
                      <TableCell className="text-xs hidden md:table-cell">
                        {entorno ? (
                          <Link href={`/entornos/${entorno.id}`} className="text-primary hover:underline font-medium">
                            {entorno.nombre}
                          </Link>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-xs hidden sm:table-cell">
                        {ha !== null ? (
                          <span className="text-success font-medium">{ha} ha</span>
                        ) : (
                          <button
                            onClick={() => setTab("mapa")}
                            className="text-muted-foreground hover:text-primary underline text-label"
                          >
                            Agregar
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-foreground hidden md:table-cell">
                        {l.fecha_inicio ? fechaLocal(l.fecha_inicio).toLocaleDateString("es-AR") : "—"}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-foreground hidden lg:table-cell">
                        {l.fecha_fin ? fechaLocal(l.fecha_fin).toLocaleDateString("es-AR") : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-xs font-normal border-0 ${l.activo ? "bg-success-muted text-success" : "bg-muted text-muted-foreground"}`}>
                          {l.activo ? "Activo" : "Cerrado"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <div className="px-4 py-2 border-t border-border bg-background">
              <p className="text-xs text-muted-foreground">
                {lotesFiltrados.length}
                {lotesFiltrados.length !== lotes.length && ` de ${lotes.length}`}
                {" "}lotes
              </p>
            </div>
          </div>
        )}
      </TabsContent>

      <TabsContent value="mapa">
        {parcelasParaMapa.length > 0 && (
          <div className="flex items-center gap-4 mb-2 text-label text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#84cc16]/40 border border-[#4d7c0f]" /> Lotes de trazabilidad</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#60a5fa]/40 border border-dashed border-[#1d4ed8]" /> Parcelas agrícolas</span>
          </div>
        )}
        <LotesMap lotes={lotesParaMapa} parcelas={parcelasParaMapa} />
      </TabsContent>
    </Tabs>
  )
}
