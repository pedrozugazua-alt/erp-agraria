"use client"

import { useState, useActionState, useTransition } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarCompraInsumo, editarCompraInsumo, eliminarCompraInsumo } from "@/lib/actions/industria"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, X, Pencil, Trash2 } from "lucide-react"
import type { CompraInsumo } from "@/lib/queries/industria"
import type { StockItem } from "./tab-recetas"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { cn, hoyISO } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const CHICO = "h-10 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:border-primary"

type Item = { id: number; concepto: string; cantidad: string; unidad: string; precio: string }
let nid = 1
const emptyItem = (): Item => ({ id: nid++, concepto: "", cantidad: "", unidad: "unidades", precio: "" })

function NuevaCompraDialog({ entornoId, compra }: { entornoId: string; compra?: CompraInsumo }) {
  const [result, action, pending] = useActionState(compra ? editarCompraInsumo : registrarCompraInsumo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, compra ? "Compra corregida" : "Compra registrada")
  const router = useRouter()
  const desdeCompra = (): Item[] => compra?.items.length
    ? compra.items.map((i) => ({ id: nid++, concepto: i.concepto, cantidad: String(i.cantidad), unidad: i.unidad ?? "unidades", precio: i.precio_unitario ? String(i.precio_unitario) : "" }))
    : [emptyItem()]
  const [items, setItems] = useState<Item[]>(desdeCompra)
  const set = (id: number, k: keyof Item, v: string) => setItems((p) => p.map((x) => (x.id === id ? { ...x, [k]: v } : x)))

  const itemsJSON = JSON.stringify(
    items.filter((i) => i.concepto.trim() && Number(i.cantidad.replace(",", ".")) > 0)
      .map((i) => ({ concepto: i.concepto.trim(), cantidad: Number(i.cantidad.replace(",", ".")), unidad: i.unidad, precio_unitario: Number(i.precio.replace(",", ".")) || 0 }))
  )
  const total = items.reduce((s, i) => s + (Number(i.cantidad.replace(",", ".")) || 0) * (Number(i.precio.replace(",", ".")) || 0), 0)

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setItems(desdeCompra()); router.refresh() } }}>
      <DialogTrigger render={compra
        ? <button type="button" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="Corregir compra" aria-label="Corregir compra"><Pencil className="size-4" /></button>
        : <button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Registrar compra</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{compra ? "Corregir compra de insumos" : "Compra de insumos"}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="flex flex-col gap-4">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {compra && <input type="hidden" name="compra_id" value={compra.id} />}
          <input type="hidden" name="items" value={itemsJSON} />

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Fecha</span>
              <input type="date" name="fecha" defaultValue={compra?.fecha ?? hoyISO()} max={hoyISO()} className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Proveedor <span className="font-normal text-muted-foreground">(opcional)</span></span>
              <input name="proveedor_nombre" defaultValue={compra?.contraparte_nombre ?? ""} className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Medio de pago</span>
              <select name="medio_pago" defaultValue={compra?.medio_pago ?? "efectivo"} className={CAMPO}>
                <option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option>
                <option value="cheque">Cheque</option><option value="tarjeta">Tarjeta</option>
              </select></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Estado</span>
              <select name="estado" defaultValue={compra?.estado ?? "pagado"} className={CAMPO}><option value="pagado">Pagado</option><option value="pendiente">Pendiente</option></select></label>
          </div>

          <section className="flex flex-col gap-2">
            <p className="text-sm font-bold">¿Qué se compró? <span className="font-normal text-muted-foreground">(entra al stock de la sala)</span></p>
            {items.map((it) => (
              <div key={it.id} className="flex flex-col gap-2 rounded-xl border border-border p-2">
                <div className="flex items-center gap-2">
                  <input value={it.concepto} onChange={(e) => set(it.id, "concepto", e.target.value)} placeholder="ej. Frascos 330 ml, Tapas, Etiquetas, Azúcar" className={cn(CHICO, "min-w-0 flex-1")} aria-label="Insumo" />
                  <button type="button" onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><X className="size-4" /></button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input inputMode="decimal" value={it.cantidad} onChange={(e) => set(it.id, "cantidad", e.target.value)} placeholder="Cantidad" className={CHICO} aria-label="Cantidad" />
                  <input value={it.unidad} onChange={(e) => set(it.id, "unidad", e.target.value)} placeholder="unidades, kg…" className={CHICO} aria-label="Unidad" />
                  <input inputMode="decimal" value={it.precio} onChange={(e) => set(it.id, "precio", e.target.value)} placeholder="$ c/u" className={CHICO} aria-label="Precio unitario" />
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setItems((p) => [...p, emptyItem()])} className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Agregar otro insumo</button>
          </section>

          {total > 0 && <p className="rounded-xl bg-muted px-3 py-2 text-sm">Total: <b>{ARS.format(total)}</b></p>}

          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Observaciones <span className="font-normal text-muted-foreground">(opcional)</span></span>
            <input name="observaciones" defaultValue={compra?.observaciones && compra.observaciones !== "Compra de insumos" ? compra.observaciones : ""} className={CAMPO} /></label>

          {result?.error && <p className="rounded-xl bg-danger-muted px-3 py-2 text-sm font-semibold text-danger">{result.error}</p>}
          <button type="submit" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>{pending ? "Guardando…" : compra ? "Guardar corrección" : "Registrar compra"}</button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function BorrarCompra({ id }: { id: string }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <button type="button" disabled={pending} title="Borrar compra" aria-label="Borrar compra"
      onClick={() => {
        if (!confirm("¿Borrar esta compra? Se saca del stock lo que había entrado y se quita de la caja.")) return
        start(async () => { const r = await eliminarCompraInsumo(id); if (r?.error) toast.error(r.error); else { toast.success("Compra borrada"); router.refresh() } })
      }}
      className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
  )
}

export function TabInsumos({ compras, stock, entornoId, precios = {} }: { compras: CompraInsumo[]; stock: StockItem[]; entornoId: string; precios?: Record<string, number> }) {
  const valor = stock.reduce((s, x) => s + (precios[x.producto_id] ?? 0) * Math.max(0, x.cantidad), 0)
  return (
    <div className="space-y-6">
      {/* Stock de insumos disponible */}
      <div>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-bold text-foreground">Lo que hay en la sala</p>
          {valor > 0 && <p className="text-sm text-muted-foreground">Valor a precio de compra: <b className="text-foreground">{ARS.format(valor)}</b></p>}
        </div>
        {stock.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay insumos en stock. Registrá una compra o recibí materia prima de otro entorno.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {stock.map((s) => {
              const p = precios[s.producto_id]
              return (
                <li key={s.producto_id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{s.nombre}</span>
                  <span className="text-xs text-muted-foreground">{p != null ? `${ARS.format(p)} c/u` : "sin precio de compra"}</span>
                  <span className={`w-28 text-right text-sm font-bold tabular ${s.cantidad < 0 ? "text-danger" : "text-foreground"}`}>{s.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })} <span className="text-xs font-normal text-muted-foreground">{s.unidad}</span></span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{compras.length} compra{compras.length !== 1 ? "s" : ""}</p>
        <NuevaCompraDialog entornoId={entornoId} />
      </div>

      {compras.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="text-4xl mb-3">🧾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin compras registradas</h3>
          <p className="text-xs text-muted-foreground">Las compras entran al stock y se registran como gasto en la caja de cooperadora.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-info-muted hover:bg-info-muted">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Insumos</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Proveedor</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Total</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {compras.map((c) => (
                <TableRow key={c.id} className="hover:bg-info-muted">
                  <TableCell className="text-xs font-mono text-foreground">{new Date(c.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</TableCell>
                  <TableCell className="text-sm text-foreground">{c.items.map((i) => i.concepto).join(", ") || "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">{c.contraparte_nombre ?? "—"}</TableCell>
                  <TableCell className="text-sm font-mono font-semibold text-right text-info">{ARS.format(c.total)}</TableCell>
                  <TableCell className="text-right"><span className="inline-flex items-center gap-0.5"><NuevaCompraDialog entornoId={entornoId} compra={c} /><BorrarCompra id={c.id} /></span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
