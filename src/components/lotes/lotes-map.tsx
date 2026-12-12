"use client"

import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet-draw/dist/leaflet.draw.css"
import "leaflet-draw"
import { area } from "@turf/area"
import { guardarGeojsonLote } from "@/lib/actions/lotes"
import { toast } from "sonner"

export interface LoteMapItem {
  id: string
  codigo: string
  entorno: string | null
  geojson: object | null
}

export interface ParcelaMapItem {
  id: string
  nombre: string
  entorno: string | null
  geojson: object
}

function calcHa(geojson: GeoJSON.Feature): number {
  const m2 = area(geojson)
  return Math.round(m2 / 10) / 1000 // 2 decimales en ha
}

export function LotesMap({ lotes, parcelas = [] }: { lotes: LoteMapItem[]; parcelas?: ParcelaMapItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const drawGroupRef = useRef<L.FeatureGroup | null>(null)

  const [selectedLote, setSelectedLote] = useState<LoteMapItem | null>(null)
  const [drawnGeojson, setDrawnGeojson] = useState<GeoJSON.Feature | null>(null)
  const [hectareas, setHectareas] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  // Inicializar mapa
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [-38.27, -57.84],
      zoom: 14,
    })

    // Tiles satelitales ESRI (gratis, sin API key)
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "© Esri", maxZoom: 20 }
    ).addTo(map)

    // Mostrar polígonos existentes
    const existingGroup = new L.FeatureGroup()
    map.addLayer(existingGroup)

    lotes.forEach((lote) => {
      if (!lote.geojson) return
      const layer = L.geoJSON(lote.geojson as GeoJSON.GeoJsonObject, {
        style: { color: "#4d7c0f", fillColor: "#84cc16", fillOpacity: 0.3, weight: 2 },
      })
      const ha = calcHa({ type: "Feature", geometry: (lote.geojson as GeoJSON.Feature).geometry, properties: null })
      layer.bindPopup(
        `<div style="font-family:monospace;font-size:13px"><b>${lote.codigo}</b>${lote.entorno ? `<br><span style="color:#555">${lote.entorno}</span>` : ""}<br><span style="color:#15803d">${ha} ha</span></div>`
      )
      existingGroup.addLayer(layer)
    })

    // Parcelas agrícolas (solo lectura, color distinto)
    parcelas.forEach((p) => {
      const layer = L.geoJSON(p.geojson as GeoJSON.GeoJsonObject, {
        style: { color: "#1d4ed8", fillColor: "#60a5fa", fillOpacity: 0.25, weight: 2, dashArray: "4" },
      })
      const ha = calcHa({ type: "Feature", geometry: (p.geojson as GeoJSON.Feature).geometry, properties: null })
      layer.bindPopup(
        `<div style="font-family:monospace;font-size:13px"><b>${p.nombre}</b>${p.entorno ? `<br><span style="color:#555">${p.entorno}</span>` : ""}<br><span style="color:#1d4ed8">${ha} ha · parcela agrícola</span></div>`
      )
      existingGroup.addLayer(layer)
    })

    if (existingGroup.getLayers().length > 0) {
      map.fitBounds(existingGroup.getBounds(), { padding: [60, 60] })
    }

    // Grupo editable para el dibujo
    const drawGroup = new L.FeatureGroup()
    map.addLayer(drawGroup)
    drawGroupRef.current = drawGroup

    // Escuchar evento de polígono dibujado
    map.on("draw:created", (e) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const layer = (e as any).layer as L.Polygon
      drawGroup.clearLayers()
      drawGroup.addLayer(layer)

      const geojson = layer.toGeoJSON() as GeoJSON.Feature
      setDrawnGeojson(geojson)
      setHectareas(calcHa(geojson))
    })

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startDrawing(lote: LoteMapItem) {
    const map = mapRef.current
    if (!map) return

    setSelectedLote(lote)
    setDrawnGeojson(null)
    setHectareas(null)

    drawGroupRef.current?.clearLayers()

    // Si el lote ya tiene polígono, lo cargamos para redibujar encima
    if (lote.geojson) {
      const existing = L.geoJSON(lote.geojson as GeoJSON.GeoJsonObject, {
        style: { color: "#4d7c0f", fillColor: "#84cc16", fillOpacity: 0.2, weight: 2, dashArray: "6" },
      })
      drawGroupRef.current?.addLayer(existing)
      map.fitBounds(existing.getBounds(), { padding: [80, 80] })
    }

    // Activar el handler de dibujo directamente
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = new (L.Draw as any).Polygon(map, {
      shapeOptions: { color: "#16803c", fillColor: "#84cc16", fillOpacity: 0.35, weight: 2.5 },
      showArea: true,
      metric: true,
    })
    handler.enable()
  }

  function cancelDrawing() {
    drawGroupRef.current?.clearLayers()
    setSelectedLote(null)
    setDrawnGeojson(null)
    setHectareas(null)
  }

  async function handleSave() {
    if (!selectedLote || !drawnGeojson) return
    setSaving(true)
    const result = await guardarGeojsonLote(selectedLote.id, drawnGeojson)
    setSaving(false)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success(`Superficie guardada: ${hectareas} ha`)
      cancelDrawing()
    }
  }

  const lotesConMapa = lotes.filter((l) => l.geojson)
  const lotesSinMapa = lotes.filter((l) => !l.geojson)

  return (
    <div className="space-y-3">
      {/* Panel de lotes */}
      <div className="bg-card border border-border rounded-lg p-3">
        {selectedLote ? (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-muted-foreground">Dibujando:</span>
            <span className="font-mono text-sm font-semibold text-primary">{selectedLote.codigo}</span>
            {selectedLote.entorno && (
              <span className="text-xs text-muted-foreground">({selectedLote.entorno})</span>
            )}
            {hectareas !== null && (
              <span className="text-sm bg-success-muted text-success px-2 py-0.5 rounded-full font-medium">
                {hectareas} ha
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={handleSave}
                disabled={!drawnGeojson || saving}
                className="text-sm bg-primary text-white px-3 py-1.5 rounded-md disabled:opacity-40 hover:bg-primary"
              >
                {saving ? "Guardando…" : "Guardar superficie"}
              </button>
              <button
                onClick={cancelDrawing}
                className="text-sm text-muted-foreground hover:text-foreground underline"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Hacé clic en un lote para dibujar su contorno en el mapa y calcular la superficie real:
            </p>
            <div className="flex flex-wrap gap-2">
              {lotesSinMapa.map((l) => (
                <button
                  key={l.id}
                  onClick={() => startDrawing(l)}
                  className="text-xs font-mono bg-background border border-border text-foreground px-2.5 py-1 rounded-md hover:bg-[#e4f0e4] hover:border-[#4d7c0f] transition-colors"
                >
                  {l.codigo}
                </button>
              ))}
              {lotesConMapa.map((l) => (
                <button
                  key={l.id}
                  onClick={() => startDrawing(l)}
                  className="text-xs font-mono bg-success-muted border border-success/30 text-success px-2.5 py-1 rounded-md hover:bg-[#bbf7d0] transition-colors flex items-center gap-1"
                >
                  {l.codigo}
                  <span className="text-[10px]">✓</span>
                </button>
              ))}
            </div>
            {lotes.length === 0 && (
              <p className="text-xs text-muted-foreground">No hay lotes activos para mapear.</p>
            )}
          </div>
        )}
      </div>

      {/* Instrucciones de dibujo */}
      {selectedLote && !drawnGeojson && (
        <div className="bg-warning-muted border border-[#fde047] rounded-lg px-3 py-2 text-xs text-[#713f12]">
          Hacé clic en el mapa para agregar puntos del contorno del lote. Doble clic para cerrar el polígono.
        </div>
      )}

      {/* Mapa */}
      <div
        ref={containerRef}
        className="w-full rounded-lg border border-border overflow-hidden"
        style={{ height: 520 }}
      />

      <p className="text-label text-muted-foreground">
        Imágenes satelitales © Esri, Maxar, Earthstar Geographics
      </p>
    </div>
  )
}
