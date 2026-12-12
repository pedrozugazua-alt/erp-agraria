"use client"

import { useState, useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearVenta } from "@/lib/actions/ventas"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Plus, X, ShoppingCart } from "lucide-react"
import type { KioscoStock } from "@/lib/queries/kiosco"

interface Producto {
  id: string
  nombre: string
  unidad_medida: string
  categoria: string | null
  entorno_nombre: string | null
}

interface CartItem {
  key:             number
  producto_id:     string | null
  producto_nombre: string
  descripcion:     string
  entorno_id:      string | null
  cantidad:        string
  unidad_medida:   string
  precio_unitario: string
}

const MEDIOS_PAGO = [
  { value: "efectivo",        label: "Efectivo" },
  { value: "debito",          label: "Débito" },
  { value: "credito",         label: "Crédito" },
  { value: "transferencia",   label: "Transferencia" },
  { value: "mercado_pago",    label: "MP / QR" },
  { value: "cuenta_corriente",label: "Cta. corriente" },
  { value: "otro",            label: "Otro" },
]

const ACENTO = "#16803c"
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

function subtotalItem(item: CartItem): number {
  const q = Number(item.cantidad) || 0
  const p = Number(item.precio_unitario) || 0
  return q * p
}

function emptyItem(): CartItem {
  return {
    key: Date.now() + Math.random(), producto_id: null, producto_nombre: "", descripcion: "",
    entorno_id: null, cantidad: "1", unidad_medida: "un", precio_unitario: "",
  }
}

export function NuevaVentaDialog({ productos, stockKiosco = [] }: { productos: Producto[]; stockKiosco?: KioscoStock[] }) {
  const [result, action, pending] = useActionState(crearVenta, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Venta registrada")

  const [cart, setCart] = useState<CartItem[]>([emptyItem()])
  const [medio, setMedio] = useState("efectivo")
  const [descuento, setDescuento] = useState("")

  const addItem = () => setCart((prev) => [...prev, emptyItem()])

  const removeItem = (key: number) =>
    setCart((prev) => (prev.length > 1 ? prev.filter((i) => i.key !== key) : prev))

  const updateItem = (key: number, field: keyof Omit<CartItem, "key">, value: string) =>
    setCart((prev) => prev.map((i) => {
      if (i.key !== key) return i
      if (field === "producto_id" && value) {
        const prod = productos.find((p) => p.id === value)
        if (prod) return { ...i, producto_id: value, producto_nombre: prod.nombre, unidad_medida: prod.unidad_medida, entorno_id: null }
      }
      return { ...i, [field]: value }
    }))

  // Datalist handler: matchea por nombre case-insensitive, asigna producto_id si existe
  const setProductoByName = (key: number, nombre: string) =>
    setCart((prev) => prev.map((i) => {
      if (i.key !== key) return i
      const match = productos.find((p) => p.nombre.toLowerCase().trim() === nombre.toLowerCase().trim())
      if (match) {
        return { ...i, producto_id: match.id, producto_nombre: match.nombre, unidad_medida: i.unidad_medida || match.unidad_medida, entorno_id: null }
      }
      return { ...i, producto_id: null, producto_nombre: nombre }
    }))

  const itemsValidos = cart.filter((i) => i.producto_nombre.trim() && Number(i.cantidad) > 0)
  const subtotal = cart.reduce((s, i) => s + subtotalItem(i), 0)
  const descNum  = Number(descuento) || 0
  const total    = Math.max(0, subtotal - descNum)

  const itemsJson = JSON.stringify(
    itemsValidos.map((i) => ({
      producto_id:     i.producto_id,
      producto_nombre: i.producto_nombre,
      descripcion:     i.descripcion || null,
      entorno_id:      i.entorno_id || null,
      cantidad:        Number(i.cantidad),
      unidad_medida:   i.unidad_medida,
      precio_unitario: Number(i.precio_unitario) || 0,
      subtotal:        subtotalItem(i),
    }))
  )

  function reset() {
    setCart([emptyItem()]); setMedio("efectivo"); setDescuento("")
  }

  function getKioscoStock(nombre: string): KioscoStock | undefined {
    return stockKiosco.find((s) => s.producto.toLowerCase() === nombre.toLowerCase().trim())
  }

  function stockError(item: CartItem): string | null {
    if (!item.producto_nombre) return null
    const sk = getKioscoStock(item.producto_nombre)
    if (!sk) return null
    const qty = Number(item.cantidad) || 0
    if (qty > sk.disponible) return `Excede stock (${sk.disponible.toLocaleString("es-AR", { maximumFractionDigits: 2 })} ${sk.unidad} disp.)`
    return null
  }

  const hasStockError = cart.some((i) => stockError(i) !== null)

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset() }}>
      <DialogTrigger render={
        <button className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors">
          <ShoppingCart className="w-4 h-4" />
          Nueva venta
        </button>
      } />

      <DialogContent className="w-full sm:max-w-[calc(100%-1rem)] sm:max-w-3xl bg-card border-border max-h-[92vh] overflow-x-hidden overflow-y-auto p-0">
        <DialogHeader className="px-4 sm:px-6 pt-5 pb-3">
          <DialogTitle className="text-foreground text-lg">Registrar venta</DialogTitle>
          <p className="text-xs text-muted-foreground">Punto de venta · kiosco escolar · queda asentada al instante</p>
        </DialogHeader>

        <form key={formKey} action={action} className="px-4 sm:px-6 pb-6">
          <input type="hidden" name="items" value={itemsJson} />
          <input type="hidden" name="medio_pago" value={medio} />

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
            {/* Columna izquierda */}
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Fecha</label>
                <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                  className="w-full sm:w-44 rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>

              {/* Ítems */}
              <div className="space-y-2">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                  Productos vendidos <span className="text-muted-foreground">{itemsValidos.length}</span>
                </p>
                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="grid grid-cols-[1fr_46px_52px_64px_64px_22px] gap-1 px-2 sm:px-2.5 py-1.5 bg-card text-[9px] font-semibold text-muted-foreground uppercase tracking-wide">
                    <span>Producto</span><span className="text-center">Cant.</span><span className="text-center">Unidad</span><span className="text-right">Precio u.</span><span className="text-right">Subtotal</span><span />
                  </div>
                  {cart.map((item) => {
                    const sub = subtotalItem(item)
                    const sk = getKioscoStock(item.producto_nombre)
                    const err = stockError(item)
                    return (
                      <div key={item.key} className="border-t border-border">
                        <div className="grid grid-cols-[1fr_46px_52px_64px_64px_22px] gap-1 px-2 sm:px-2.5 py-1.5 items-center">
                          <input value={item.producto_nombre} onChange={(e) => setProductoByName(item.key, e.target.value)}
                            list={`prods-${item.key}`} placeholder="Leche, Huevos, Capón…"
                            className="w-full min-w-0 rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30" />
                          <datalist id={`prods-${item.key}`}>
                            {productos.map((p) => <option key={p.id} value={p.nombre}>{p.categoria ?? p.unidad_medida}</option>)}
                          </datalist>
                          <input type="number" min={0} step="0.001" value={item.cantidad} onChange={(e) => updateItem(item.key, "cantidad", e.target.value)}
                            className="rounded border border-border bg-card px-1 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-ring/30" />
                          <input value={item.unidad_medida} onChange={(e) => updateItem(item.key, "unidad_medida", e.target.value)} placeholder="un"
                            className="rounded border border-border bg-card px-1 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-ring/30" />
                          <input type="number" min={0} step="0.01" value={item.precio_unitario} onChange={(e) => updateItem(item.key, "precio_unitario", e.target.value)} placeholder="0"
                            className="rounded border border-border bg-card px-1 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-ring/30" />
                          <span className="text-xs font-semibold text-right text-foreground tabular-nums">{sub > 0 ? ARS.format(sub) : "—"}</span>
                          <button type="button" onClick={() => removeItem(item.key)} className="text-muted-foreground hover:text-red-500 transition-colors flex justify-center">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Sub-línea: badge existente/nuevo, stock kiosco y nota opcional */}
                        {item.producto_nombre && (
                          <div className="px-2 sm:px-2.5 pb-1.5 -mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {item.producto_id
                              ? <span className="text-[9px] bg-success-muted text-success px-1.5 py-0 rounded font-medium">existente</span>
                              : <span className="text-[9px] bg-warning-muted text-warning px-1.5 py-0 rounded font-medium">se creará nuevo</span>}
                            {(sk || err) && (
                              <span className={`text-[10px] font-medium ${err ? "text-red-600" : "text-success"}`}>
                                {err ?? `Stock kiosco: ${sk!.disponible.toLocaleString("es-AR", { maximumFractionDigits: 2 })} ${sk!.unidad} disp.`}
                              </span>
                            )}
                            <input value={item.descripcion} onChange={(e) => updateItem(item.key, "descripcion", e.target.value)}
                              placeholder="+ nota / variante (opcional)"
                              className="flex-1 min-w-[120px] rounded border border-transparent hover:border-border focus:border-border bg-transparent px-1.5 py-0.5 text-label text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring/20" />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
                <button type="button" onClick={addItem}
                  className="flex items-center gap-1 text-xs font-medium transition-colors" style={{ color: ACENTO }}>
                  <Plus className="w-3.5 h-3.5" /> Agregar producto
                </button>
              </div>

              {/* Cliente */}
              <details className="group">
                <summary className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide cursor-pointer">
                  Datos del cliente <span className="text-muted-foreground normal-case font-normal">· opcional</span>
                </summary>
                <div className="space-y-3 mt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">Nombre</label>
                      <input name="cliente_nombre" placeholder="Juan"
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">Apellido</label>
                      <input name="cliente_apellido" placeholder="Pérez"
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">CUIT / CUIL</label>
                      <input name="cliente_cuit_cuil" placeholder="20-12345678-9"
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-muted-foreground uppercase">Observaciones</label>
                      <input name="observaciones" placeholder="Opcional"
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                </div>
              </details>
            </div>

            {/* Columna derecha */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Medio de pago</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {MEDIOS_PAGO.map((m) => (
                    <button key={m.value} type="button" onClick={() => setMedio(m.value)}
                      style={medio === m.value ? { borderColor: ACENTO, color: ACENTO, background: `${ACENTO}14` } : undefined}
                      className={`px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                        medio === m.value ? "font-medium" : "border-border text-muted-foreground hover:bg-card"}`}>
                      {m.label}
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
                    <input type="number" min={0} name="descuento" value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="0"
                      className="w-16 rounded border border-border bg-card px-1.5 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-ring/30" />
                  </div>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-border">
                  <span className="text-xs font-semibold text-foreground uppercase">Total</span>
                  <span className="text-2xl font-bold font-mono" style={{ color: ACENTO }}>{ARS.format(total)}</span>
                </div>
              </div>

              {result?.error && (
                <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
              )}

              <button type="submit" disabled={pending || itemsValidos.length === 0 || hasStockError}
                className="w-full py-2.5 rounded-lg text-white text-sm font-semibold transition-colors disabled:opacity-50"
                style={{ background: ACENTO }}>
                {pending ? "Registrando…" : `Confirmar venta${total > 0 ? ` · ${ARS.format(total)}` : ""}`}
              </button>
              <p className="text-[10px] text-muted-foreground text-center">
                El comprobante electrónico se generará al activar ARCA / AFIP
              </p>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
