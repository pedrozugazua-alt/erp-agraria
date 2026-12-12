"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { ajustarStockManual } from "@/lib/actions/huerta-vista"
import { cn } from "@/lib/utils"

const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const UNIDADES = ["kg", "unidades", "docenas", "cajones", "bolsas", "litros"]

/** Agregar (o descontar) stock a mano desde el entorno: semillas, abono, lo cosechado guardado… */
export function StockAgregar({ entornoId, productos }: { entornoId: string; productos: { nombre: string; unidad: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [producto, setProducto] = useState("")
  const [unidad, setUnidad] = useState("kg")
  const [cantidad, setCantidad] = useState("")
  const [restar, setRestar] = useState(false)
  const [pending, start] = useTransition()
  const guardar = () => start(async () => {
    const r = await ajustarStockManual({ entornoId, producto, unidad, cantidad: Number(cantidad.replace(",", ".")), restar })
    if (r.error) { toast.error(r.error); return }
    toast.success(restar ? "Stock descontado" : "Stock agregado")
    setOpen(false); setProducto(""); setCantidad(""); setRestar(false)
    router.refresh()
  })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Agregar al stock</button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{restar ? "Descontar del stock" : "Agregar al stock"}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div role="group" aria-label="Movimiento" className="grid grid-cols-2 gap-2">
            {[false, true].map((r) => (
              <button key={String(r)} type="button" aria-pressed={restar === r} onClick={() => setRestar(r)}
                className={cn("h-11 rounded-xl border-2 text-sm font-bold", restar === r ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>
                {r ? "Sacar" : "Sumar"}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Producto</span>
            <input list="stock-productos" value={producto} onChange={(e) => {
              setProducto(e.target.value)
              const p = productos.find((x) => x.nombre.toLowerCase() === e.target.value.toLowerCase())
              if (p) setUnidad(p.unidad === "litros" || UNIDADES.includes(p.unidad) ? p.unidad : "unidades")
            }} placeholder="ej. Semillas de lechuga, Abono" className={CAMPO} />
            <datalist id="stock-productos">{productos.map((p) => <option key={p.nombre} value={p.nombre} />)}</datalist>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Cantidad</span>
              <input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Unidad</span>
              <select value={unidad} onChange={(e) => setUnidad(e.target.value)} className={CAMPO}>
                {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
              </select></label>
          </div>
          <button type="button" disabled={pending} onClick={guardar} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
