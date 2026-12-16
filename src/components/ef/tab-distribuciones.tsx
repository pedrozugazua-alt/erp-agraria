"use client"

import { useState, useMemo, useActionState, useEffect, useRef } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarDistribuciones } from "@/lib/actions/distribuciones"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Distribucion } from "@/lib/queries/distribuciones"
import type { Cliente } from "@/lib/queries/clientes"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]
const SELECT_CLS = "rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

const TIPO_CLIENTE_STYLE: Record<string, string> = {
  comedor:         "bg-success-muted text-success",
  kiosco:          "bg-info-muted text-info",
  cooperadora:     "bg-success-muted text-success",
  stock:           "bg-muted text-muted-foreground",
  entorno:         "bg-info-muted text-info",
  descarte:        "bg-danger-muted text-danger",
  entorno_interno: "bg-warning-muted text-warning",
  escuela:         "bg-info-muted text-info",
  particular:      "bg-muted text-muted-foreground",
  empresa:         "bg-success-muted text-success",
  asilo:           "bg-info-muted text-info",
  carniceria:      "bg-danger-muted text-danger",
  donacion:        "bg-warning-muted text-warning",
  otro:            "bg-muted text-muted-foreground",
}
const TIPO_CLIENTE_LABEL: Record<string, string> = {
  comedor:         "Comedor",
  kiosco:          "Kiosco",
  cooperadora:     "Cooperadora",
  stock:           "A stock",
  entorno:         "Otro entorno",
  descarte:        "Descarte",
  entorno_interno: "Entorno interno",
  escuela:         "Escuela",
  particular:      "Particular",
  empresa:         "Empresa",
  asilo:           "Asilo / Hogar",
  carniceria:      "Carnicería",
  donacion:        "Donación",
  otro:            "Otro",
}

// ── Multi-line form ──────────────────────────────────────────────────────────

let nextId = 1
type Linea = { id: number; clienteId: string; cantidad: string; precioUnitario: string }

const newLinea = (): Linea => ({ id: nextId++, clienteId: "", cantidad: "", precioUnitario: "" })

const ENTORNO_PREFIX = "__entorno__"

function RegistrarSalidaDialog({ entornoId, cicloId, clientes, entornos, productoSugerido, unidadSugerida, stockProductos }: {
  entornoId: string
  cicloId: string
  clientes: Cliente[]
  entornos: { id: string; nombre: string }[]
  productoSugerido: string
  unidadSugerida: string
  stockProductos: { nombre: string; unidad: string }[]
}) {
  const [lineas, setLineas] = useState<Linea[]>([newLinea()])
  const [producto, setProducto] = useState(productoSugerido)
  const [unidad, setUnidad] = useState(unidadSugerida)
  const [result, action, pending] = useActionState(registrarDistribuciones, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Salida registrada")
  const wasSubmittingRef = useRef(false)

  // Al elegir/escribir un producto que está en stock, autocompleta la unidad
  function onProducto(value: string) {
    setProducto(value)
    const match = stockProductos.find((s) => s.nombre.toLowerCase() === value.trim().toLowerCase())
    if (match) setUnidad(match.unidad)
  }

  useEffect(() => {
    if (wasSubmittingRef.current && !pending && result === null) {
      setLineas([newLinea()])
    }
    wasSubmittingRef.current = pending
  }, [pending, result])

  const totalCantidad = lineas.reduce((s, l) => s + (parseFloat(l.cantidad) || 0), 0)

  const actualizarLinea = (id: number, field: keyof Omit<Linea, "id">, value: string) =>
    setLineas((prev) => prev.map((l) => l.id === id ? { ...l, [field]: value } : l))

  const quitarLinea = (id: number) =>
    setLineas((prev) => prev.length > 1 ? prev.filter((l) => l.id !== id) : prev)

  const lineasJSON = JSON.stringify(
    lineas.map((l) => ({
      destino: l.clienteId,
      cantidad: parseFloat(l.cantidad) || 0,
      precio_unitario: parseFloat(l.precioUnitario) || null,
    }))
  )

  const clientesActivos = clientes.filter((c) => c.activo)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar salida
        </button>
      } />
      <DialogContent className="sm:max-w-2xl bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar salida / distribución</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-5 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="lineas" value={lineasJSON} />

          {/* Fecha + Producto + Unidad */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Producto <span className="text-red-500">*</span></label>
              <input name="producto" required value={producto} onChange={(e) => onProducto(e.target.value)} list="salida-stock-productos" placeholder="Ej: Leche, Dulce de leche"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              {stockProductos.length > 0 && (
                <datalist id="salida-stock-productos">
                  {stockProductos.map((s) => <option key={s.nombre} value={s.nombre}>{s.unidad}</option>)}
                </datalist>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Unidad <span className="text-red-500">*</span></label>
              <input name="unidad" required value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="Ej: L, kg, unidades"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          {/* Destinos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-foreground">Destinos</p>
              {clientesActivos.length === 0 && (
                <p className="text-xs text-amber-600">Sin clientes configurados — <a href="/configuracion" className="underline">Configuración</a></p>
              )}
            </div>

            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-background text-xs text-muted-foreground">
                    <th className="text-left px-3 py-2 font-medium w-[45%]">Destino</th>
                    <th className="text-left px-3 py-2 font-medium w-[25%]">Cantidad</th>
                    <th className="text-left px-3 py-2 font-medium w-[25%]">Precio/u</th>
                    <th className="w-[5%]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lineas.map((linea) => (
                    <tr key={linea.id}>
                      <td className="px-2 py-1.5">
                        <select
                          value={linea.clienteId}
                          onChange={(e) => actualizarLinea(linea.id, "clienteId", e.target.value)}
                          className="w-full rounded border border-border bg-card px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
                        >
                          <option value="">— Seleccioná —</option>
                          <optgroup label="Consumo interno">
                            <option value="__comedor__">🍽 Comedor escolar</option>
                            <option value="__kiosco__">🏪 Kiosco escolar</option>
                            <option value="__cooperadora__">🤝 Cooperadora</option>
                            <option value="__proyecto__">📁 Proyecto</option>
                            <option value="__stock__">📦 Queda en stock</option>
                          </optgroup>
                          {entornos.length > 0 && (
                            <optgroup label="Enviar a otro entorno">
                              {entornos.map((e) => (
                                <option key={e.id} value={`${ENTORNO_PREFIX}${e.id}`}>🏭 {e.nombre}</option>
                              ))}
                            </optgroup>
                          )}
                          {clientesActivos.length > 0 && (
                            <optgroup label="Venta / Distribución">
                              {clientesActivos.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nombre} ({TIPO_CLIENTE_LABEL[c.tipo] ?? c.tipo})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <option value="__descarte__">🗑 Descarte</option>
                        </select>
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.001"
                          min={0}
                          placeholder="0"
                          value={linea.cantidad}
                          onChange={(e) => actualizarLinea(linea.id, "cantidad", e.target.value)}
                          className="w-full rounded border border-border bg-card px-2 py-1 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="Opcional"
                          value={linea.precioUnitario}
                          disabled={linea.clienteId === "__descarte__"}
                          onChange={(e) => actualizarLinea(linea.id, "precioUnitario", e.target.value)}
                          className="w-full rounded border border-border bg-card px-2 py-1 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-40 disabled:bg-[#f4f0e8]"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => quitarLinea(linea.id)}
                          className="text-muted-foreground hover:text-danger text-base leading-none transition-colors"
                          aria-label="Quitar"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setLineas((prev) => [...prev, newLinea()])}
                className="text-xs text-primary hover:text-success font-medium transition-colors"
              >
                + Agregar destino
              </button>
              {totalCantidad > 0 && (
                <p className="text-xs text-muted-foreground">
                  Total: <span className="font-mono font-semibold text-foreground">{totalCantidad.toLocaleString("es-AR", { maximumFractionDigits: 3 })}</span> {unidadSugerida}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          {!pending && result === null && wasSubmittingRef.current === false && lineas.every((l) => !l.cantidad) ? null : null}

          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar salida"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Tab principal ────────────────────────────────────────────────────────────

interface Props {
  distribuciones: Distribucion[]
  clientes: Cliente[]
  entornoId: string
  cicloId: string
  productoSugerido: string
  unidadSugerida: string
  entornos?: { id: string; nombre: string }[]
  stockProductos?: { nombre: string; unidad: string }[]
}

export function TabDistribuciones({ distribuciones, clientes, entornoId, cicloId, productoSugerido, unidadSugerida, entornos = [], stockProductos = [] }: Props) {
  // ── Resumen por destino ──
  type ResumenEntry = { nombre: string; tipo: string | null; cantidad: number; monto: number }
  const resumenMap = new Map<string, ResumenEntry>()

  for (const d of distribuciones) {
    const key = `${d.destino_tipo}:${d.destino_label}`
    const entry = resumenMap.get(key) ?? {
      nombre: d.destino_label,
      tipo: d.destino_tipo,
      cantidad: 0,
      monto: 0,
    }
    entry.cantidad += d.cantidad
    if (d.precio_unitario) entry.monto += d.cantidad * d.precio_unitario
    resumenMap.set(key, entry)
  }

  const resumen = [...resumenMap.values()].sort((a, b) => b.cantidad - a.cantidad)
  const totalMonto = resumen.reduce((s, r) => s + r.monto, 0)

  // Agrupar por mes para el subtítulo
  const mesesConRegistros = new Set(distribuciones.map((d) => d.fecha.slice(0, 7))).size

  // ── Filtros del detalle (destino + mes) ──
  const [fDestino, setFDestino] = useState("todos")
  const [fMes, setFMes] = useState("todos")

  const destinos = useMemo(() => {
    const m = new Map<string, string>()
    for (const d of distribuciones) {
      const key = `${d.destino_tipo}:${d.destino_label}`
      m.set(key, d.destino_label)
    }
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [distribuciones])

  const mesesDisp = useMemo(() => {
    const set = new Set(distribuciones.map((d) => d.fecha.slice(0, 7)))
    return [...set].sort((a, b) => b.localeCompare(a))
  }, [distribuciones])

  const visibles = useMemo(() => distribuciones.filter((d) => {
    if (fMes !== "todos" && !d.fecha.startsWith(fMes)) return false
    if (fDestino !== "todos") {
      const key = `${d.destino_tipo}:${d.destino_label}`
      if (key !== fDestino) return false
    }
    return true
  }), [distribuciones, fMes, fDestino])

  const hayFiltro = fDestino !== "todos" || fMes !== "todos"

  return (
    <div className="space-y-6">
      {/* ── Resumen ── */}
      {distribuciones.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Resumen del ciclo
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {resumen.map((r) => (
              <div key={`${r.tipo}:${r.nombre}`}
                className={`rounded-xl border p-3 ${r.tipo === "descarte" ? "bg-danger-muted border-danger/30" : "bg-card border-border"}`}>
                <div className="flex items-center gap-1.5 mb-1">
                  {r.tipo && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${TIPO_CLIENTE_STYLE[r.tipo] ?? "bg-muted text-muted-foreground"}`}>
                      {TIPO_CLIENTE_LABEL[r.tipo] ?? r.tipo}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-foreground truncate">{r.nombre}</p>
                <p className="text-lg font-mono font-semibold text-foreground mt-0.5">
                  {r.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })}
                </p>
                {r.monto > 0 && (
                  <p className="text-xs text-primary font-medium">{ARS.format(r.monto)}</p>
                )}
              </div>
            ))}
            {totalMonto > 0 && (
              <div className="rounded-xl border border-border bg-success-muted p-3 flex flex-col justify-center">
                <p className="text-[10px] text-success font-medium uppercase tracking-wide">Total facturado</p>
                <p className="text-xl font-mono font-semibold text-success mt-1">{ARS.format(totalMonto)}</p>
                {mesesConRegistros > 1 && (
                  <p className="text-[10px] text-[#7a8a60] mt-0.5">{mesesConRegistros} meses</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Header + botón ── */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{distribuciones.length} salida{distribuciones.length !== 1 ? "s" : ""}</p>
        <RegistrarSalidaDialog
          entornoId={entornoId}
          cicloId={cicloId}
          clientes={clientes}
          entornos={entornos}
          productoSugerido={productoSugerido}
          unidadSugerida={unidadSugerida}
          stockProductos={stockProductos}
        />
      </div>

      {/* Filtros */}
      {distribuciones.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={fMes} onChange={(e) => setFMes(e.target.value)} className={SELECT_CLS}>
            <option value="todos">Todos los meses</option>
            {mesesDisp.map((m) => {
              const [a, mm] = m.split("-").map(Number)
              return <option key={m} value={m}>{MESES[mm - 1]} {a}</option>
            })}
          </select>
          <select value={fDestino} onChange={(e) => setFDestino(e.target.value)} className={SELECT_CLS}>
            <option value="todos">Todos los destinos</option>
            {destinos.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          {hayFiltro && (
            <button type="button" onClick={() => { setFMes("todos"); setFDestino("todos") }}
              className="text-xs text-primary hover:text-success font-medium">Limpiar</button>
          )}
          <span className="text-xs text-muted-foreground ml-auto">{visibles.length} de {distribuciones.length}</span>
        </div>
      )}

      {distribuciones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">📦</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin salidas registradas</h3>
          <p className="text-xs text-muted-foreground">
            Registrá las salidas hacia comedor, kiosco, ventas y otros destinos.
          </p>
          {clientes.filter((c) => c.activo).length === 0 && (
            <p className="text-xs text-amber-700 mt-2 bg-amber-50 px-3 py-1.5 rounded border border-amber-200">
              Primero configurá los clientes/destinos en{" "}
              <a href="/configuracion" className="underline font-medium">Configuración</a>.
            </p>
          )}
        </div>
      ) : visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10 bg-card rounded-lg border border-border">
          Sin salidas para el filtro elegido.
        </p>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Producto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Precio/u</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((d) => {
                const total = d.precio_unitario ? d.cantidad * d.precio_unitario : null
                return (
                  <TableRow key={d.id} className="hover:bg-background">
                    <TableCell className="text-xs font-mono text-foreground">
                      {fechaLocal(d.fecha).toLocaleDateString("es-AR")}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-foreground">{d.destino_label}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium w-fit ${TIPO_CLIENTE_STYLE[d.destino_tipo] ?? "bg-muted text-muted-foreground"}`}>
                          {TIPO_CLIENTE_LABEL[d.destino_tipo] ?? d.destino_tipo}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-foreground hidden sm:table-cell">
                      {d.producto}
                      {d.observaciones && <p className="text-xs text-muted-foreground">{d.observaciones}</p>}
                    </TableCell>
                    <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
                      {d.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 3 })}
                      <span className="text-xs text-muted-foreground ml-1">{d.unidad}</span>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-right text-muted-foreground hidden md:table-cell">
                      {d.precio_unitario != null ? ARS.format(d.precio_unitario) : "—"}
                    </TableCell>
                    <TableCell className="text-sm font-mono text-right text-success hidden lg:table-cell">
                      {total != null ? ARS.format(total) : "—"}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
