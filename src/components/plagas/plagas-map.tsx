"use client"

// Mapa del módulo de plagas. Reutiliza la misma base que el mapa de agricultura
// (Leaflet + imágenes satelitales de Esri, gratis y sin token) pero en "modo pin":
// muestra marcadores puntuales en capas por color en vez de dibujar contornos.
//
// Exporta dos componentes:
//  - PlagasMapa: vista general con todas las trampas/cuevas/hallazgos. Al clickear
//    una trampa, abre su ficha.
//  - PinPicker: mini-mapa para los formularios; hacés clic y devuelve lat/lng.

import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { LocateFixed } from "lucide-react"
import { toast } from "sonner"
import type { EscuelaCentro } from "@/lib/queries/escuela"

const DEFAULT_CENTER: [number, number] = [-38.27, -57.84]
const ESRI_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
// En zonas rurales (ej: Miramar) Esri no tiene imagen satelital nativa más allá
// de z~16: a más zoom devuelve tiles grises "Map data not yet available". Con
// maxNativeZoom Leaflet escala (estira) el tile de z16 en vez de pedir z17/18 que
// no existen. Queda un poco pixelado al máximo zoom, pero nunca el cartel gris.
const ESRI_MAX_NATIVE = 16
const ESRI_OPTS = { attribution: "© Esri", maxZoom: 18, maxNativeZoom: ESRI_MAX_NATIVE } as const

// Colores de cada capa (también usados en la leyenda)
export const PLAGAS_COLORES = {
  trampa_activa:   "#ea580c", // naranja
  trampa_inactiva: "#9ca3af", // gris
  cueva:           "#b91c1c", // rojo
  hallazgo:        "#7c3aed", // violeta
} as const

export interface PuntoTrampa { id: string; codigo: string; lat: number; lng: number; estado: "activa" | "inactiva" }
export interface PuntoCueva { id: string; lat: number; lng: number; estado: "activa" | "inactiva"; fecha_deteccion: string }
export interface PuntoHallazgo { id: string; lat: number; lng: number; tipo: "muerta" | "viva"; cantidad: number; fecha: string }

function circle(latlng: [number, number], color: string, radius = 8) {
  return L.circleMarker(latlng, { radius, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 })
}

export function PlagasMapa({
  trampas, cuevas, hallazgos, escuelaCentro,
}: {
  trampas: PuntoTrampa[]
  cuevas: PuntoCueva[]
  hallazgos: PuntoHallazgo[]
  escuelaCentro: EscuelaCentro | null
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const centro: [number, number] = escuelaCentro ? [escuelaCentro.lat, escuelaCentro.lng] : DEFAULT_CENTER
    const map = L.map(containerRef.current, { center: centro, zoom: escuelaCentro ? ESRI_MAX_NATIVE : 13 })
    L.tileLayer(ESRI_TILES, ESRI_OPTS).addTo(map)
    mapRef.current = map

    const grupo = new L.FeatureGroup().addTo(map)

    // Pin de la escuela como referencia
    if (escuelaCentro) {
      L.circleMarker([escuelaCentro.lat, escuelaCentro.lng], {
        radius: 6, color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1,
      }).addTo(map).bindTooltip("Escuela")
    }

    // Trampas (naranja/gris) — al clickear, link a la ficha
    for (const t of trampas) {
      if (t.lat == null || t.lng == null) continue
      const c = circle([t.lat, t.lng], t.estado === "activa" ? PLAGAS_COLORES.trampa_activa : PLAGAS_COLORES.trampa_inactiva)
      c.bindPopup(
        `<div style="font-size:12px"><b>Trampa ${t.codigo}</b><br/>${t.estado}<br/>` +
        `<a href="/plagas/trampa/${t.id}" style="color:#16803c;font-weight:600">Ver ficha →</a></div>`
      )
      c.addTo(grupo)
    }
    // Cuevas activas (rojo) — las inactivas no se muestran en el mapa
    for (const cu of cuevas) {
      if (cu.lat == null || cu.lng == null || cu.estado !== "activa") continue
      circle([cu.lat, cu.lng], PLAGAS_COLORES.cueva, 7)
        .bindPopup(`<div style="font-size:12px"><b>Cueva activa</b><br/>desde ${cu.fecha_deteccion}</div>`)
        .addTo(grupo)
    }
    // Hallazgos (violeta)
    for (const h of hallazgos) {
      if (h.lat == null || h.lng == null) continue
      circle([h.lat, h.lng], PLAGAS_COLORES.hallazgo, 6)
        .bindPopup(`<div style="font-size:12px"><b>Rata ${h.tipo}</b> ×${h.cantidad}<br/>${h.fecha}</div>`)
        .addTo(grupo)
    }

    // Encuadrar a todos los puntos si hay
    try {
      if (grupo.getLayers().length > 0) map.fitBounds(grupo.getBounds(), { padding: [40, 40], maxZoom: ESRI_MAX_NATIVE })
    } catch { /* sin bounds */ }

    const timers = [120, 400].map((ms) => setTimeout(() => map.invalidateSize(), ms))
    return () => { timers.forEach(clearTimeout); map.remove(); mapRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trampas, cuevas, hallazgos])

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="w-full rounded-lg border border-border overflow-hidden" style={{ height: 420 }} />
      <div className="flex flex-wrap gap-3 text-label text-muted-foreground">
        <Leyenda color={PLAGAS_COLORES.trampa_activa} label="Trampa activa" />
        <Leyenda color={PLAGAS_COLORES.trampa_inactiva} label="Trampa inactiva" />
        <Leyenda color={PLAGAS_COLORES.cueva} label="Cueva activa" />
        <Leyenda color={PLAGAS_COLORES.hallazgo} label="Hallazgo de roedor" />
        <span className="text-muted-foreground">Imágenes © Esri</span>
      </div>
    </div>
  )
}

function Leyenda({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-3 h-3 rounded-full border border-white shadow-sm" style={{ background: color }} />
      {label}
    </span>
  )
}

// ── Pin picker para formularios ───────────────────────────────────────────────

export function PinPicker({
  value, onChange, escuelaCentro,
}: {
  value: { lat: number; lng: number } | null
  onChange: (lat: number, lng: number) => void
  escuelaCentro: EscuelaCentro | null
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.CircleMarker | null>(null)
  const [coords, setCoords] = useState(value)

  function setPin(lat: number, lng: number) {
    setCoords({ lat, lng })
    onChange(lat, lng)
    if (markerRef.current) markerRef.current.setLatLng([lat, lng])
    else if (mapRef.current) markerRef.current = circle([lat, lng], PLAGAS_COLORES.trampa_activa).addTo(mapRef.current)
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const centro: [number, number] = value
      ? [value.lat, value.lng]
      : escuelaCentro ? [escuelaCentro.lat, escuelaCentro.lng] : DEFAULT_CENTER
    const map = L.map(containerRef.current, { center: centro, zoom: value || escuelaCentro ? ESRI_MAX_NATIVE : 13 })
    L.tileLayer(ESRI_TILES, ESRI_OPTS).addTo(map)
    mapRef.current = map

    if (escuelaCentro && !value) {
      L.circleMarker([escuelaCentro.lat, escuelaCentro.lng], {
        radius: 6, color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1,
      }).addTo(map).bindTooltip("Escuela")
    }
    if (value) markerRef.current = circle([value.lat, value.lng], PLAGAS_COLORES.trampa_activa).addTo(map)

    map.on("click", (e: L.LeafletMouseEvent) => setPin(e.latlng.lat, e.latlng.lng))

    const timers = [120, 400].map((ms) => setTimeout(() => map.invalidateSize(), ms))
    return () => { timers.forEach(clearTimeout); map.remove(); mapRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function miUbicacion() {
    if (!navigator.geolocation) { toast.error("Tu dispositivo no comparte ubicación"); return }
    toast.loading("Obteniendo tu ubicación…", { id: "geoloc" })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss("geoloc")
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], ESRI_MAX_NATIVE)
        setPin(pos.coords.latitude, pos.coords.longitude)
      },
      () => { toast.dismiss("geoloc"); toast.error("No pude obtener tu ubicación") },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Tocá el mapa para poner el pin</p>
        <button type="button" onClick={miUbicacion}
          className="text-xs text-primary border border-border bg-card px-2 py-1 rounded-md hover:bg-success-muted flex items-center gap-1">
          <LocateFixed className="w-3.5 h-3.5" /> Mi ubicación
        </button>
      </div>
      <div ref={containerRef} className="w-full rounded-lg border border-border overflow-hidden" style={{ height: 240 }} />
      {coords && (
        <p className="text-label font-mono text-muted-foreground">
          📍 {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
        </p>
      )}
    </div>
  )
}
