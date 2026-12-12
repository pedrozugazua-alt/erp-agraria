import type { Distribucion } from "@/lib/queries/distribuciones"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const TIPO_STYLE: Record<string, string> = {
  comedor:         "bg-success-muted text-success",
  kiosco:          "bg-info-muted text-info",
  cooperadora:     "bg-success-muted text-success",
  stock:           "bg-muted text-muted-foreground",
  entorno:         "bg-info-muted text-info",
  entorno_interno: "bg-warning-muted text-warning",
  escuela:         "bg-info-muted text-info",
  particular:      "bg-muted text-muted-foreground",
  empresa:         "bg-success-muted text-success",
  asilo:           "bg-info-muted text-info",
  carniceria:      "bg-danger-muted text-danger",
  donacion:        "bg-warning-muted text-warning",
  descarte:        "bg-danger-muted text-danger",
  otro:            "bg-muted text-muted-foreground",
}
const TIPO_LABEL: Record<string, string> = {
  comedor: "Comedor", kiosco: "Kiosco", cooperadora: "Cooperadora", stock: "A stock",
  entorno: "Otro entorno", entorno_interno: "Entorno interno", escuela: "Escuela",
  particular: "Particular", empresa: "Empresa", asilo: "Asilo / Hogar", carniceria: "Carnicería",
  donacion: "Donación", descarte: "Descarte", otro: "Otro",
}

/**
 * Resumen "¿A dónde fue la producción?" — visible en el detalle de cualquier
 * entorno. Surfacea la distribución (que ya se carga en el ordeño/cosecha y se
 * ve en detalle en la pestaña Salidas) para que no quede escondida.
 */
export function DistribucionResumenBanner({ distribuciones }: { distribuciones: Distribucion[] }) {
  if (!distribuciones.length) return null

  type Entry = { nombre: string; tipo: string | null; cantidad: number; monto: number }
  const map = new Map<string, Entry>()
  const unidades = new Map<string, number>()

  for (const d of distribuciones) {
    const key = `${d.destino_tipo}:${d.destino_label}`
    const e = map.get(key) ?? {
      nombre: d.destino_label,
      tipo:   d.destino_tipo,
      cantidad: 0, monto: 0,
    }
    e.cantidad += d.cantidad
    if (d.precio_unitario) e.monto += d.cantidad * d.precio_unitario
    map.set(key, e)
    unidades.set(d.unidad, (unidades.get(d.unidad) ?? 0) + 1)
  }

  const resumen = [...map.values()].sort((a, b) => b.cantidad - a.cantidad)
  const totalMonto = resumen.reduce((s, r) => s + r.monto, 0)
  const unidadComun = [...unidades.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">¿A dónde fue la producción?</p>
        <span className="text-label text-muted-foreground">
          Detalle y carga en la pestaña <span className="font-medium text-primary">Salidas</span>
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {resumen.map((r) => (
          <div key={r.nombre + (r.tipo ?? "")}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 ${r.tipo === "descarte" ? "border-danger/30 bg-danger-muted" : "border-border bg-card"}`}>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TIPO_STYLE[r.tipo ?? "otro"] ?? TIPO_STYLE.otro}`}>
              {r.tipo ? (TIPO_LABEL[r.tipo] ?? r.tipo) : "—"}
            </span>
            <span className="text-sm font-medium text-foreground max-w-[140px] truncate">{r.nombre}</span>
            <span className="text-sm font-mono font-semibold text-foreground">
              {r.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })}
              <span className="text-xs text-muted-foreground ml-0.5">{unidadComun}</span>
            </span>
          </div>
        ))}
        {totalMonto > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-success-muted px-3 py-1.5">
            <span className="text-[10px] font-semibold text-success uppercase tracking-wide">Facturado</span>
            <span className="text-sm font-mono font-semibold text-success">{ARS.format(totalMonto)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
