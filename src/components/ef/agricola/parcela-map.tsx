"use client"

import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet-draw/dist/leaflet.draw.css"
import "leaflet-draw"
import { area } from "@turf/area"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Search, LocateFixed, MapPin } from "lucide-react"
import { guardarGeojsonAgricolaLote } from "@/lib/actions/agricola"
import { guardarUbicacionEscuela } from "@/lib/actions/escuela"
import type { EscuelaCentro } from "@/lib/queries/escuela"

const DEFAULT_CENTER: [number, number] = [-38.27, -57.84]

function calcHa(geojson: GeoJSON.Feature): number {
  return Math.round(area(geojson) / 10) / 1000 // 2 decimales en ha
}

export function ParcelaMap({
  loteId, entornoId, geojson, escuelaCentro, otrosContornos = [], onSaved,
}: {
  loteId: string
  entornoId: string
  geojson: object | null
  escuelaCentro: EscuelaCentro | null
  otrosContornos?: { id: string; nombre: string; geojson: object }[]
  onSaved: () => void
}) {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const drawGroupRef = useRef<L.FeatureGroup | null>(null)
  const escuelaMarkerRef = useRef<L.CircleMarker | null>(null)
  const [pinGuardado, setPinGuardado] = useState(false)

  const [drawn, setDrawn] = useState<GeoJSON.Feature | null>(null)
  const [hectareas, setHectareas] = useState<number | null>(
    geojson ? calcHa({ type: "Feature", geometry: (geojson as GeoJSON.Feature).geometry, properties: null }) : null
  )
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState("")
  const [buscando, setBuscando] = useState(false)

  async function buscarDireccion() {
    if (!query.trim()) return
    setBuscando(true)
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(query)}`
      )
      const data = (await r.json()) as { lat: string; lon: string }[]
      if (data[0] && mapRef.current) {
        mapRef.current.setView([Number(data[0].lat), Number(data[0].lon)], 16)
      } else {
        toast.error("No encontré esa dirección")
      }
    } catch {
      toast.error("No pude buscar la dirección")
    }
    setBuscando(false)
  }

  async function fijarEscuela() {
    const map = mapRef.current
    if (!map) return
    const c = map.getCenter()
    const res = await guardarUbicacionEscuela(c.lat, c.lng)
    if (res?.error) { toast.error(res.error); return }
    // Mover/crear el pin en el nuevo punto
    if (escuelaMarkerRef.current) {
      escuelaMarkerRef.current.setLatLng(c)
    } else {
      escuelaMarkerRef.current = L.circleMarker(c, {
        radius: 7, color: "#fff", weight: 2, fillColor: "#dc2626", fillOpacity: 1,
      }).addTo(map).bindPopup("📍 Escuela")
    }
    setPinGuardado(true)
    toast.success("Ubicación de la escuela guardada")
    router.refresh()
  }

  function miUbicacion() {
    if (!navigator.geolocation) { toast.error("Tu dispositivo no comparte ubicación"); return }
    toast.loading("Obteniendo tu ubicación…", { id: "geoloc" })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss("geoloc")
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 17)
      },
      () => { toast.dismiss("geoloc"); toast.error("No pude obtener tu ubicación") },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const centroInicial: [number, number] = escuelaCentro ? [escuelaCentro.lat, escuelaCentro.lng] : DEFAULT_CENTER
    const map = L.map(containerRef.current, { center: centroInicial, zoom: escuelaCentro ? 15 : 13 })
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      // maxNativeZoom evita los tiles grises "Map data not yet available": en zonas
      // rurales Esri no tiene imagen nativa más allá de z~16, así que Leaflet escala
      // ese tile en vez de pedir z17+ que no existen.
      { attribution: "© Esri", maxZoom: 18, maxNativeZoom: 16 }
    ).addTo(map)

    // Pin de la escuela
    if (escuelaCentro) {
      escuelaMarkerRef.current = L.circleMarker([escuelaCentro.lat, escuelaCentro.lng], {
        radius: 7, color: "#fff", weight: 2, fillColor: "#dc2626", fillOpacity: 1,
      }).addTo(map).bindPopup("📍 Escuela")
    }

    // Otros lotes ya dibujados (referencia, no editable) — para no pisarlos
    const otrosGroup = new L.FeatureGroup()
    map.addLayer(otrosGroup)
    otrosContornos.forEach((o) => {
      const lyr = L.geoJSON(o.geojson as GeoJSON.GeoJsonObject, {
        style: { color: "#64748b", fillColor: "#94a3b8", fillOpacity: 0.2, weight: 1.5, dashArray: "4" },
      })
      lyr.bindTooltip(o.nombre, { sticky: true })
      otrosGroup.addLayer(lyr)
    })

    const drawGroup = new L.FeatureGroup()
    map.addLayer(drawGroup)
    drawGroupRef.current = drawGroup

    // Polígono existente del lote actual (verde, editable)
    if (geojson) {
      const existing = L.geoJSON(geojson as GeoJSON.GeoJsonObject, {
        style: { color: "#16803c", fillColor: "#84cc16", fillOpacity: 0.3, weight: 2.5 },
      })
      existing.eachLayer((lyr) => drawGroup.addLayer(lyr))
    }

    // Encuadre: priorizá el lote actual; si no tiene, mostrá el vecindario (otros lotes)
    try {
      if (drawGroup.getLayers().length > 0) {
        map.fitBounds(drawGroup.getBounds(), { padding: [40, 40] })
      } else if (otrosGroup.getLayers().length > 0) {
        map.fitBounds(otrosGroup.getBounds(), { padding: [60, 60] })
      }
    } catch { /* sin bounds */ }

    map.on("draw:created", (e) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const layer = (e as any).layer as L.Polygon
      drawGroup.clearLayers()
      drawGroup.addLayer(layer)
      const gj = layer.toGeoJSON() as GeoJSON.Feature
      setDrawn(gj)
      setHectareas(calcHa(gj))
    })

    mapRef.current = map
    // El diálogo anima al abrir; recalcular tamaño varias veces para que el mapa no quede cortado
    const timers = [120, 350, 700].map((ms) => setTimeout(() => map.invalidateSize(), ms))
    return () => { timers.forEach(clearTimeout); map.remove(); mapRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startDrawing() {
    const map = mapRef.current
    if (!map) return
    drawGroupRef.current?.clearLayers()
    setDrawn(null)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = new (L.Draw as any).Polygon(map, {
      shapeOptions: { color: "#16803c", fillColor: "#84cc16", fillOpacity: 0.35, weight: 2.5 },
      showArea: true, metric: true,
    })
    handler.enable()
  }

  async function handleSave() {
    if (!drawn || hectareas == null) return
    setSaving(true)
    const res = await guardarGeojsonAgricolaLote(loteId, entornoId, drawn, hectareas)
    setSaving(false)
    if (res?.error) { toast.error(res.error); return }
    toast.success(`Superficie guardada: ${hectareas} ha`)
    onSaved()        // cerrar el diálogo primero
    router.refresh() // luego refrescar datos
  }

  return (
    <div className="space-y-3">
      {/* Buscador de dirección + ubicación */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscarDireccion() } }}
            placeholder="Buscar dirección o localidad…"
            className="w-full rounded-md border border-border bg-card pl-8 pr-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <button type="button" onClick={buscarDireccion} disabled={buscando}
          className="text-sm bg-card border border-border text-foreground px-3 py-1.5 rounded-md hover:bg-card disabled:opacity-50 whitespace-nowrap">
          {buscando ? "Buscando…" : "Ir"}
        </button>
        <button type="button" onClick={miUbicacion} title="Mi ubicación (GPS)"
          className="text-sm bg-card border border-border text-primary px-2.5 py-1.5 rounded-md hover:bg-success-muted flex items-center gap-1 whitespace-nowrap">
          <LocateFixed className="w-4 h-4" /> <span className="hidden sm:inline">Mi ubicación</span>
        </button>
      </div>

      {/* Fijar la escuela */}
      <div className="flex items-center justify-between gap-2 bg-danger-muted border border-[#f0d0c8] rounded-md px-3 py-1.5">
        <p className="text-label text-[#9a3412]">
          {escuelaCentro || pinGuardado
            ? "📍 La escuela está pineada. El mapa abre centrado acá."
            : "Centrá el mapa en tu escuela (buscá o usá GPS) y pineala para no buscarla cada vez."}
        </p>
        <button type="button" onClick={fijarEscuela}
          className="text-label font-medium text-danger border border-danger/30 bg-card px-2 py-1 rounded hover:bg-danger-muted flex items-center gap-1 whitespace-nowrap">
          <MapPin className="w-3 h-3" /> {escuelaCentro || pinGuardado ? "Mover pin acá" : "Fijar escuela acá"}
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button type="button" onClick={startDrawing}
          className="text-sm bg-card border border-primary text-primary px-3 py-1.5 rounded-md hover:bg-success-muted transition-colors">
          {geojson || drawn ? "Redibujar contorno" : "Dibujar contorno"}
        </button>
        {hectareas !== null && (
          <span className="text-sm bg-success-muted text-success px-2.5 py-0.5 rounded-full font-medium">
            {hectareas} ha
          </span>
        )}
        <button type="button" onClick={handleSave} disabled={!drawn || saving}
          className="ml-auto text-sm bg-primary text-white px-3 py-1.5 rounded-md disabled:opacity-40 hover:bg-primary">
          {saving ? "Guardando…" : "Guardar superficie"}
        </button>
      </div>

      <div className="bg-warning-muted border border-[#fde047] rounded-lg px-3 py-2 text-xs text-[#713f12]">
        Tocá “Dibujar contorno”, hacé clic en el mapa para marcar las esquinas del lote y doble clic para cerrar. La superficie se calcula sola.
      </div>

      <div ref={containerRef} className="w-full rounded-lg border border-border overflow-hidden" style={{ height: 420 }} />
      <p className="text-label text-muted-foreground">Imágenes satelitales © Esri, Maxar, Earthstar Geographics</p>
    </div>
  )
}
