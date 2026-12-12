"use client"

import { useState, useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearCajaMovimiento, editarCajaMovimiento } from "@/lib/actions/caja"
import type { CajaMovimiento } from "@/lib/queries/caja"
import { ShoppingCart, Truck, Package, Download, Plus, X, Pencil } from "lucide-react"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

type Tipo = "venta" | "gasto" | "compra" | "ingreso"
const ENTRAN: Tipo[] = ["venta", "ingreso"]

// Acento por tipo (paleta agraria del rediseño)
const ACENTO: Record<Tipo, string> = {
  venta:   "#5c6b3a", // olive
  gasto:   "#b25a3a", // terra
  compra:  "#c49a47", // wheat
  ingreso: "#4d6a7a", // sky
}

const TIPOS: { value: Tipo; label: string; dir: string; icon: typeof ShoppingCart }[] = [
  { value: "venta",   label: "Venta",   dir: "↑ ingreso", icon: ShoppingCart },
  { value: "gasto",   label: "Gasto",   dir: "↓ egreso",  icon: Truck },
  { value: "compra",  label: "Compra",  dir: "↓ egreso",  icon: Package },
  { value: "ingreso", label: "Ingreso", dir: "↑ ingreso", icon: Download },
]

const ITEMS_LABEL: Record<Tipo, string> = {
  venta:   "Productos vendidos",
  compra:  "Productos / insumos",
  gasto:   "Conceptos del gasto",
  ingreso: "Conceptos del ingreso",
}

const MEDIOS = [
  { value: "efectivo",         label: "Efectivo" },
  { value: "transferencia",    label: "Transferencia" },
  { value: "cuenta_corriente", label: "Cuenta corriente" },
  { value: "tarjeta",          label: "Tarjeta / débito" },
  { value: "cheque",           label: "Cheque" },
]

interface Linea { id: number; concepto: string; cantidad: string; precio: string }

interface Props {
  tipoInicial?: Tipo
  productos: { id: string; nombre: string; unidad_medida: string }[]
  proximoNumero: string
  variant: "venta" | "gasto" | "primary" | "editar"
  /** Si viene, el diálogo edita ese movimiento en lugar de crear uno nuevo. */
  movimiento?: CajaMovimiento
}

function emptyLinea(): Linea {
  return { id: Date.now() + Math.random(), concepto: "", cantidad: "1", precio: "" }
}

function lineasDe(mov: CajaMovimiento): Linea[] {
  if (!mov.items.length) return [emptyLinea()]
  return mov.items.map((it, i) => ({
    id: i + 1,
    concepto: it.concepto,
    cantidad: String(it.cantidad),
    precio: String(it.precio_unitario),
  }))
}

export function RegistrarMovimientoDialog({ tipoInicial = "venta", productos, proximoNumero, variant, movimiento }: Props) {
  const editando = !!movimiento
  const tipoBase = (movimiento?.tipo as Tipo) ?? tipoInicial
  const [result, action, pending] = useActionState(editando ? editarCajaMovimiento : crearCajaMovimiento, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, editando ? "Movimiento actualizado" : "Movimiento registrado")
  const [tipo, setTipo] = useState<Tipo>(tipoBase)
  const [clase, setClase] = useState(movimiento?.comprobante_clase ?? "remito")
  const [medio, setMedio] = useState(movimiento?.medio_pago ?? "efectivo")
  const [estado, setEstado] = useState(movimiento?.estado ?? (ENTRAN.includes(tipoBase) ? "cobrado" : "pagado"))
  const [descuento, setDescuento] = useState(movimiento?.descuento ? String(movimiento.descuento) : "")
  const [lineas, setLineas] = useState<Linea[]>(() => (movimiento ? lineasDe(movimiento) : [emptyLinea()]))

  const esEntra = ENTRAN.includes(tipo)
  const acento = ACENTO[tipo]
  // Unidad sugerida por producto (autocompleta al elegir del catálogo)
  const unidadPorProducto = new Map(productos.map((p) => [p.nombre.trim().toLowerCase(), p.unidad_medida]))

  function cambiarTipo(t: Tipo) {
    setTipo(t)
    setEstado(ENTRAN.includes(t) ? "cobrado" : "pagado")
  }

  function reset() {
    if (movimiento) {
      setTipo(tipoBase); setClase(movimiento.comprobante_clase ?? "remito"); setMedio(movimiento.medio_pago)
      setEstado(movimiento.estado)
      setDescuento(movimiento.descuento ? String(movimiento.descuento) : ""); setLineas(lineasDe(movimiento))
      return
    }
    setTipo(tipoInicial); setClase("remito"); setMedio("efectivo")
    setEstado(ENTRAN.includes(tipoInicial) ? "cobrado" : "pagado")
    setDescuento(""); setLineas([emptyLinea()])
  }

  const add = () => setLineas((p) => [...p, emptyLinea()])
  const remove = (id: number) => setLineas((p) => (p.length > 1 ? p.filter((l) => l.id !== id) : p))
  const upd = (id: number, f: keyof Omit<Linea, "id">, v: string) =>
    setLineas((p) => p.map((l) => (l.id === id ? { ...l, [f]: v } : l)))

  const itemsValidos = lineas
    .map((l) => ({ concepto: l.concepto.trim(), cantidad: Number(l.cantidad) || 0, precio: Number(l.precio) || 0 }))
    .filter((l) => l.concepto && l.cantidad > 0)

  const subtotal = itemsValidos.reduce((s, l) => s + l.cantidad * l.precio, 0)
  const desc = Number(descuento) || 0
  const total = Math.max(0, subtotal - desc)

  const itemsJson = JSON.stringify(
    itemsValidos.map((l) => ({
      producto_id: null,
      concepto: l.concepto,
      cantidad: l.cantidad,
      precio_unitario: l.precio,
      subtotal: l.cantidad * l.precio,
    }))
  )

  const triggerBtn =
    variant === "editar" ? (
      <button title="Editar movimiento"
        className="text-muted-foreground hover:text-primary transition-colors flex justify-center">
        <Pencil className="w-3.5 h-3.5" />
      </button>
    ) : variant === "venta" ? (
      <button className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors flex items-center gap-1.5">
        <Plus className="w-4 h-4" /> Nueva venta
      </button>
    ) : variant === "gasto" ? (
      <button className="px-3 py-2 bg-card border border-border text-foreground text-sm font-medium rounded-lg hover:bg-card transition-colors flex items-center gap-1.5">
        <Truck className="w-4 h-4" /> Registrar gasto
      </button>
    ) : (
      <button className="px-3 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors flex items-center gap-1.5">
        <Plus className="w-4 h-4" /> Nuevo movimiento
      </button>
    )

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset() }}>
      <DialogTrigger render={triggerBtn} />
      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-3xl bg-card border-border max-h-[92vh] overflow-x-hidden overflow-y-auto p-0">
        <DialogHeader className="px-4 sm:px-6 pt-5 pb-3">
          <DialogTitle className="text-foreground text-lg">{editando ? "Editar movimiento" : "Registrar movimiento"}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {editando && movimiento.comprobante_numero
              ? `Comprobante ${movimiento.comprobante_clase ?? ""} N° ${movimiento.comprobante_numero}`
              : "Cooperadora · economato · queda asentado en caja y comprobantes"}
          </p>
        </DialogHeader>

        <form key={formKey} action={action} className="px-4 sm:px-6 pb-6">
          {editando && <input type="hidden" name="movimiento_id" value={movimiento.id} />}
          <input type="hidden" name="tipo" value={tipo} />
          <input type="hidden" name="comprobante_clase" value={clase} />
          <input type="hidden" name="medio_pago" value={medio} />
          <input type="hidden" name="estado" value={estado} />
          <input type="hidden" name="descuento" value={desc || 0} />
          <input type="hidden" name="items" value={itemsJson} />

          {/* Selector de tipo */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
            {TIPOS.map((t) => {
              const Icon = t.icon
              const activo = tipo === t.value
              const acento = ACENTO[t.value]
              return (
                <button key={t.value} type="button" onClick={() => cambiarTipo(t.value)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-all ${
                    activo ? "bg-card shadow-sm" : "border-border hover:bg-card"}`}
                  style={activo ? { borderColor: acento } : undefined}>
                  <Icon className={`size-4 shrink-0 ${activo ? "" : "text-muted-foreground"}`} style={activo ? { color: acento } : undefined} />
                  <div>
                    <p className={`text-sm font-medium ${activo ? "text-foreground" : "text-muted-foreground"}`}>{t.label}</p>
                    <p className={`text-[10px] ${activo ? "" : "text-muted-foreground"}`} style={activo ? { color: acento } : undefined}>{t.dir}</p>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
            {/* Columna izquierda */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Fecha</label>
                  <input type="date" name="fecha" defaultValue={movimiento?.fecha ?? new Date().toISOString().split("T")[0]}
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Comprobante</label>
                  <div className="flex rounded-lg border border-border overflow-hidden text-xs">
                    {["remito", "factura", "recibo"].map((c) => (
                      <button key={c} type="button" onClick={() => setClase(c)}
                        className={`flex-1 py-1.5 capitalize transition-colors ${clase === c ? "bg-foreground text-white font-medium" : "text-muted-foreground hover:bg-card"}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ítems */}
              <div className="space-y-2">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                  {ITEMS_LABEL[tipo]} <span className="text-muted-foreground">{itemsValidos.length}</span>
                </p>
                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="grid grid-cols-[1fr_52px_72px_72px_24px] gap-1 px-2 sm:px-2.5 py-1.5 bg-card text-[9px] font-semibold text-muted-foreground uppercase tracking-wide">
                    <span>Concepto</span><span className="text-center">Cant.</span><span className="text-right">Precio u.</span><span className="text-right">Subtotal</span><span />
                  </div>
                  {lineas.map((l) => {
                    const sub = (Number(l.cantidad) || 0) * (Number(l.precio) || 0)
                    const unidad = unidadPorProducto.get(l.concepto.trim().toLowerCase())
                    return (
                      <div key={l.id} className="grid grid-cols-[1fr_52px_72px_72px_24px] gap-1 px-2 sm:px-2.5 py-1.5 items-center border-t border-border">
                        <div className="relative">
                          <input value={l.concepto} onChange={(e) => upd(l.id, "concepto", e.target.value)}
                            list="caja-productos"
                            placeholder="Producto / concepto…"
                            className="w-full rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30"
                            style={unidad ? { paddingRight: 34 } : undefined} />
                          {unidad && (
                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-medium text-muted-foreground bg-muted rounded px-1 py-0.5 pointer-events-none">
                              {unidad}
                            </span>
                          )}
                        </div>
                        <input type="number" min={0} step="0.01" value={l.cantidad} onChange={(e) => upd(l.id, "cantidad", e.target.value)}
                          className="rounded border border-border bg-card px-1.5 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-ring/30" />
                        <input type="number" min={0} step="0.01" value={l.precio} onChange={(e) => upd(l.id, "precio", e.target.value)} placeholder="0"
                          className="rounded border border-border bg-card px-1.5 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-ring/30" />
                        <span className="text-xs font-semibold text-right text-foreground tabular-nums">{ARS.format(sub)}</span>
                        <button type="button" onClick={() => remove(l.id)} className="text-muted-foreground hover:text-red-500 transition-colors flex justify-center">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
                <datalist id="caja-productos">
                  {productos.map((p) => <option key={p.id} value={p.nombre} />)}
                </datalist>
                <button type="button" onClick={add}
                  className="flex items-center gap-1 text-xs font-medium transition-colors" style={{ color: acento }}>
                  <Plus className="w-3.5 h-3.5" /> Agregar concepto
                </button>
              </div>

              {/* Contraparte */}
              <details className="group" open>
                <summary className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide cursor-pointer">
                  Datos de {esEntra ? "cliente" : "proveedor"} <span className="text-muted-foreground normal-case font-normal">· opcional</span>
                </summary>
                <div className="space-y-3 mt-2">
                  {esEntra ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground uppercase">Nombre</label>
                        <input name="contraparte_nombre" placeholder="Ej: María" defaultValue={movimiento?.contraparte_nombre ?? ""}
                          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground uppercase">Apellido</label>
                        <input name="contraparte_apellido" placeholder="Ej: Pérez" defaultValue={movimiento?.contraparte_apellido ?? ""}
                          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">Razón social</label>
                      <input name="contraparte_nombre" placeholder="Ej: Agropecuaria del Centro S.A." defaultValue={movimiento?.contraparte_nombre ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">CUIT / CUIL</label>
                      <input name="contraparte_cuit" placeholder="20-12345678-9" defaultValue={movimiento?.contraparte_cuit ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">Contacto</label>
                      <input name="contraparte_contacto" placeholder="Teléfono o email" defaultValue={movimiento?.contraparte_contacto ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase">Observaciones</label>
                    <input name="observaciones" placeholder="Opcional" defaultValue={movimiento?.observaciones ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                </div>
              </details>
            </div>

            {/* Columna derecha */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Medio de pago</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {MEDIOS.map((m) => (
                    <button key={m.value} type="button" onClick={() => setMedio(m.value)}
                      style={medio === m.value ? { borderColor: acento, color: acento, background: `${acento}14` } : undefined}
                      className={`px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                        medio === m.value ? "font-medium" : "border-border text-muted-foreground hover:bg-card"}`}>
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {medio === "cheque" && (
                <div className="space-y-2 rounded-lg border border-border bg-card p-2.5">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Datos del cheque</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input name="cheque_numero" defaultValue={movimiento?.cheque_numero ?? ""} placeholder="N° cheque"
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    <input name="cheque_banco" defaultValue={movimiento?.cheque_banco ?? ""} placeholder="Banco"
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase">Fecha de cobro <span className="normal-case font-normal">(diferido)</span></label>
                    <input type="date" name="cheque_fecha_cobro" defaultValue={movimiento?.cheque_fecha_cobro ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Estado</label>
                <div className="flex rounded-lg border border-border overflow-hidden text-xs">
                  {(esEntra ? ["cobrado", "pendiente"] : ["pagado", "pendiente"]).map((s) => (
                    <button key={s} type="button" onClick={() => setEstado(s)}
                      className={`flex-1 py-1.5 capitalize transition-colors ${estado === s ? "bg-foreground text-white font-medium" : "text-muted-foreground hover:bg-card"}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-card border border-border p-3 space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Subtotal · {itemsValidos.length} ítem{itemsValidos.length !== 1 ? "s" : ""}</span>
                  <span className="font-mono text-foreground">{ARS.format(subtotal)}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-muted-foreground">
                  <span>Descuento</span>
                  <div className="flex items-center gap-1">
                    <span className="text-muted-foreground">$</span>
                    <input type="number" min={0} value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="0"
                      className="w-16 rounded border border-border bg-card px-1.5 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-ring/30" />
                  </div>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-border">
                  <span className="text-xs font-semibold text-foreground uppercase">Total</span>
                  <span className="text-2xl font-bold font-mono" style={{ color: acento }}>{ARS.format(total)}</span>
                </div>
              </div>

              {result?.error && (
                <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
              )}

              <button type="submit" disabled={pending || itemsValidos.length === 0}
                className="w-full py-2.5 rounded-lg text-white text-sm font-semibold transition-colors disabled:opacity-50"
                style={{ background: acento }}>
                {pending ? "Guardando…" : editando ? "Guardar cambios" : `Confirmar ${TIPOS.find((t) => t.value === tipo)!.label.toLowerCase()}`}
              </button>
              <p className="text-[10px] text-muted-foreground text-center">
                {editando
                  ? "No se reasigna el número de comprobante"
                  : `Se generará comprobante ${clase} N° ${proximoNumero}`}
              </p>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
