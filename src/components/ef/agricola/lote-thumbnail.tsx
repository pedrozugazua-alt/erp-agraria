import { MapPin } from "lucide-react"

// Tamaño de render del satélite (viewBox). Relación 2:1. El SVG se estira al
// contenedor con preserveAspectRatio="none", así el polígono queda SIEMPRE
// alineado con la imagen aunque el alto de la card cambie.
const VW = 600
const VH = 300
const PAD = 1.35 // padding alrededor del lote

type Ring = [number, number][]

function ringFromGeojson(gj: unknown): Ring | null {
  // Acepta Feature, Geometry o coords crudas
  const g = gj as { type?: string; geometry?: { type?: string; coordinates?: unknown }; coordinates?: unknown }
  const geom = (g?.geometry ?? g) as { type?: string; coordinates?: unknown }
  const c = geom?.coordinates as number[][][] | number[][][][] | undefined
  if (!c) return null
  if (geom.type === "Polygon" && Array.isArray(c[0])) return c[0] as Ring
  if (geom.type === "MultiPolygon" && Array.isArray((c as number[][][][])[0]?.[0])) return (c as number[][][][])[0][0] as Ring
  return null
}

/** URL de imagen satelital estática de Esri World Imagery (gratis, sin API key). */
function esriUrl(xmin: number, ymin: number, xmax: number, ymax: number): string {
  return (
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
    `?bbox=${xmin},${ymin},${xmax},${ymax}&bboxSR=4326&imageSR=4326&size=${VW},${VH}&format=jpgpng&transparent=false&f=image`
  )
}

interface Props {
  geojson: object | null
  ha?: number | null
  cultivo?: string | null
  campana?: string | null
}

export function LoteThumbnail({ geojson, ha, cultivo, campana }: Props) {
  const ring = geojson ? ringFromGeojson(geojson) : null

  // Sin contorno → placeholder llamando a la acción
  if (!ring || ring.length < 3) {
    return (
      <div className="relative h-[150px] w-full bg-[#eef1ea] flex flex-col items-center justify-center gap-1 text-[#7a8a5a]">
        <MapPin className="w-6 h-6" />
        <span className="text-label font-medium">Marcar contorno en el mapa</span>
        {ha != null && (
          <span className="absolute bottom-2 left-2 text-label font-mono font-semibold text-white bg-black/55 rounded px-1.5 py-0.5">
            {ha} ha
          </span>
        )}
      </div>
    )
  }

  const lons = ring.map((p) => p[0])
  const lats = ring.map((p) => p[1])
  const minLon = Math.min(...lons), maxLon = Math.max(...lons)
  const minLat = Math.min(...lats), maxLat = Math.max(...lats)
  const cLon = (minLon + maxLon) / 2
  const cLat = (minLat + maxLat) / 2
  const cosLat = Math.max(0.1, Math.cos((cLat * Math.PI) / 180))

  let halfLon = ((maxLon - minLon) / 2 || 0.0004) * PAD
  let halfLat = ((maxLat - minLat) / 2 || 0.0004) * PAD

  // Mantener relación VW:VH sin estirar el terreno: halfLon/halfLat = (VW/VH)/cosLat
  const target = (VW / VH) / cosLat
  if (halfLon / halfLat < target) halfLon = halfLat * target
  else halfLat = halfLon / target

  const xmin = cLon - halfLon, xmax = cLon + halfLon
  const ymin = cLat - halfLat, ymax = cLat + halfLat

  const points = ring
    .map(([lon, lat]) => {
      const x = ((lon - xmin) / (xmax - xmin)) * VW
      const y = ((ymax - lat) / (ymax - ymin)) * VH
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <div className="relative h-[150px] w-full overflow-hidden bg-[#1f2a14]">
      <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" className="w-full h-full block">
        <image href={esriUrl(xmin, ymin, xmax, ymax)} x={0} y={0} width={VW} height={VH} preserveAspectRatio="none" />
        <polygon points={points} fill="rgba(159, 211, 90, 0.34)" stroke="#2faf3a" strokeWidth={2.4} strokeLinejoin="round" />
      </svg>

      {/* Chips */}
      {cultivo && (
        <span className="absolute top-2 left-2 text-label font-medium text-white bg-black/55 rounded-full px-2 py-0.5">
          {cultivo}
        </span>
      )}
      <span className="absolute top-2 right-2 text-[10px] font-medium text-success bg-card/90 rounded-full px-1.5 py-0.5">
        contorno ✓
      </span>
      {ha != null && (
        <span className="absolute bottom-2 left-2 text-label font-mono font-semibold text-white bg-black/60 rounded px-1.5 py-0.5">
          {ha} ha
        </span>
      )}
      {campana && (
        <span className="absolute bottom-2 right-2 text-[10px] font-medium text-white bg-[#5c6b3a]/85 rounded-full px-2 py-0.5">
          {campana}
        </span>
      )}
    </div>
  )
}
