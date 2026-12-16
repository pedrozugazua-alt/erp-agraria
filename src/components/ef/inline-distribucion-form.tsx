"use client"

import { useEffect, useRef, useState } from "react"
import { Plus, X } from "lucide-react"

const EMBALAJES = [
  { value: "media_docena", label: "½ Doc. (6)",  huevos: 6  },
  { value: "docena",       label: "Docena (12)", huevos: 12 },
  { value: "maple",        label: "Maple (30)",  huevos: 30 },
] as const
type Embalaje = typeof EMBALAJES[number]["value"]

type Linea = {
  id: number
  clienteId: string   // uuid | "__comedor__" | "__kiosco__" | "__cooperadora__" | "__stock__" | "__descarte__" | "__nuevo__"
  nuevoNombre: string
  cantidad: string
  embalaje: Embalaje
  precio: string
}

interface Props {
  clientes: { id: string; nombre: string }[]
  unidad: string
  modoHuevos?: boolean
  totalUnidades?: number
  /** Otros entornos de la escuela (para enviar producción a otro entorno, ej. Tambo → Industria). */
  entornos?: { id: string; nombre: string }[]
  /** Se llama con el total que sale del entorno (excluye las líneas "a stock"). */
  onSalidaChange?: (unidades: number) => void
}

const ENTORNO_PREFIX = "__entorno__"

export function InlineDistribucionForm({ clientes, unidad, modoHuevos = false, totalUnidades, entornos = [], onSalidaChange }: Props) {
  const [lineas, setLineas] = useState<Linea[]>([])

  const add = () =>
    setLineas((prev) => [...prev, { id: Date.now(), clienteId: "", cantidad: "", embalaje: "maple", precio: "", nuevoNombre: "" }])

  const remove = (id: number) =>
    setLineas((prev) => prev.filter((l) => l.id !== id))

  const update = (id: number, field: keyof Omit<Linea, "id">, value: string) =>
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, [field]: value } : l)))

  function huevosDe(l: Linea): number {
    if (!modoHuevos) return Number(l.cantidad)
    const factor = EMBALAJES.find((e) => e.value === l.embalaje)?.huevos ?? 1
    return Number(l.cantidad) * factor
  }

  function precioUnitarioDe(l: Linea): number | null {
    if (!l.precio) return null
    if (!modoHuevos) return Number(l.precio)
    const factor = EMBALAJES.find((e) => e.value === l.embalaje)?.huevos ?? 1
    return Number(l.precio) / factor
  }

  const ESPECIALES = ["__descarte__", "__stock__", "__comedor__", "__kiosco__", "__cooperadora__", "__proyecto__", "__nuevo__", ""]

  const jsonValue = JSON.stringify(
    lineas
      .filter((l) => Number(l.cantidad) > 0)
      .map((l) => {
        const esEntorno = l.clienteId.startsWith(ENTORNO_PREFIX)
        return {
          es_descarte:        l.clienteId === "__descarte__",
          es_stock:           l.clienteId === "__stock__",
          es_comedor:         l.clienteId === "__comedor__",
          es_kiosco:          l.clienteId === "__kiosco__",
          es_cooperadora:     l.clienteId === "__cooperadora__",
          es_proyecto:        l.clienteId === "__proyecto__",
          entorno_destino_id: esEntorno ? l.clienteId.slice(ENTORNO_PREFIX.length) : null,
          cliente_id:         ESPECIALES.includes(l.clienteId) || esEntorno ? null : l.clienteId,
          nuevo_nombre:       l.clienteId === "__nuevo__" ? (l.nuevoNombre.trim() || null) : null,
          cantidad:           huevosDe(l),
          precio_unitario:    precioUnitarioDe(l),
        }
      })
  )

  // Lo que efectivamente sale del gallinero: "a stock" se queda adentro.
  const totalSalida = lineas
    .filter((l) => l.clienteId !== "__stock__")
    .reduce((s, l) => s + (modoHuevos ? huevosDe(l) : Number(l.cantidad) || 0), 0)

  // Ref para no re-disparar si el padre pasa una lambda nueva en cada render.
  const onSalidaRef = useRef(onSalidaChange)
  onSalidaRef.current = onSalidaChange
  useEffect(() => { onSalidaRef.current?.(totalSalida) }, [totalSalida])

  const lineasValidas = lineas.filter((l) => Number(l.cantidad) > 0 && l.clienteId)

  const totalDistribuido = lineas.reduce((s, l) => s + (modoHuevos ? huevosDe(l) : Number(l.cantidad) || 0), 0)
  const restantes = totalUnidades != null ? totalUnidades - totalDistribuido : null

  return (
    <div className="border-t border-border pt-3 space-y-2">
      <input type="hidden" name="distribuciones_lineas" value={jsonValue} />

      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-foreground">
          ¿A dónde va esta producción?
          <span className="text-muted-foreground font-normal ml-1">(opcional)</span>
        </p>
        <div className="flex items-center gap-1.5">
          {restantes != null && (
            <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
              restantes < 0
                ? "bg-red-100 text-red-700"
                : restantes === 0
                  ? "bg-success-muted text-success"
                  : "bg-amber-100 text-amber-700"
            }`}>
              {restantes < 0
                ? `${Math.abs(restantes).toLocaleString("es-AR", { maximumFractionDigits: 1 })} ${unidad} de más`
                : restantes === 0
                  ? `Distribuido completo`
                  : `Restan ${restantes.toLocaleString("es-AR", { maximumFractionDigits: 1 })} ${unidad}`}
            </span>
          )}
          {lineasValidas.length > 0 && restantes == null && (
            <span className="text-[10px] bg-success-muted text-success px-2 py-0.5 rounded font-semibold">
              {lineasValidas.length} destino{lineasValidas.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        {lineas.map((l) => (
          <div key={l.id} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <select
                value={l.clienteId}
                onChange={(e) => update(l.id, "clienteId", e.target.value)}
                className="flex-1 min-w-0 rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
              >
                <option value="">— Destino —</option>

                <optgroup label="Consumo interno">
                  <option value="__comedor__">🍽 Comedor escolar</option>
                  <option value="__kiosco__">🏪 Kiosco escolar</option>
                  <option value="__cooperadora__">🤝 Cooperadora</option>
                  <option value="__proyecto__">📁 Proyecto</option>
                  <option value="__stock__">📦 Stock del entorno</option>
                </optgroup>

                {entornos.length > 0 && (
                  <optgroup label="Enviar a otro entorno">
                    {entornos.map((e) => (
                      <option key={e.id} value={`${ENTORNO_PREFIX}${e.id}`}>🏭 {e.nombre}</option>
                    ))}
                  </optgroup>
                )}

                {clientes.length > 0 && (
                  <optgroup label="Venta / Distribución">
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                    <option value="__nuevo__">➕ Nuevo cliente…</option>
                  </optgroup>
                )}

                {clientes.length === 0 && (
                  <optgroup label="Venta / Distribución">
                    <option value="__nuevo__">➕ Nuevo cliente…</option>
                  </optgroup>
                )}

                <option value="__descarte__">🗑 Descarte</option>
              </select>

              {modoHuevos && (
                <select
                  value={l.embalaje}
                  onChange={(e) => update(l.id, "embalaje", e.target.value as Embalaje)}
                  className="rounded border border-border bg-card px-1.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
                >
                  {EMBALAJES.map((e) => (
                    <option key={e.value} value={e.value}>{e.label}</option>
                  ))}
                </select>
              )}
              <input
                type="number"
                value={l.cantidad}
                onChange={(e) => update(l.id, "cantidad", e.target.value)}
                placeholder={modoHuevos ? "cant." : unidad}
                min={0}
                step="1"
                className="w-16 rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
              />
              <input
                type="number"
                value={l.precio}
                onChange={(e) => update(l.id, "precio", e.target.value)}
                placeholder={modoHuevos ? "$/emb." : "$/u"}
                min={0}
                step="0.01"
                className="w-16 rounded border border-border bg-card px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
              />
              <button
                type="button"
                onClick={() => remove(l.id)}
                className="text-muted-foreground hover:text-danger transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {l.clienteId === "__nuevo__" && (
              <input
                type="text"
                value={l.nuevoNombre}
                onChange={(e) => update(l.id, "nuevoNombre", e.target.value)}
                placeholder="Nombre del nuevo cliente (ej. Kiosco Central)"
                className="w-full rounded border border-primary/40 bg-muted px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30 placeholder:text-[#b0a890]"
              />
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={add}
          className="flex items-center gap-1 text-xs text-primary hover:text-success font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {lineas.length === 0 ? "Agregar destino" : "Otro destino"}
        </button>
      </div>
    </div>
  )
}
