"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"
import { crearOperacionEF, eliminarOperacionEF } from "@/lib/actions/ef-compartido"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { KpiStrip, KpiCell, BOTON_PRINCIPAL } from "@/components/ui/molde"
import { EmptyState } from "@/components/ui/empty-state"
import type { OperacionEFRow } from "@/lib/queries/ef-compartido"
import { cn, fmtFecha, hoyISO } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })
const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"

const CATEGORIAS: Record<"ingreso" | "egreso", { id: string; label: string }[]> = {
  ingreso: [
    { id: "venta", label: "Venta" }, { id: "aporte", label: "Aporte / subsidio" },
    { id: "donacion", label: "Donación" }, { id: "otro", label: "Otro ingreso" },
  ],
  egreso: [
    { id: "insumos", label: "Insumos" }, { id: "semillas", label: "Semillas / plantines" },
    { id: "herramientas", label: "Herramientas" }, { id: "servicios", label: "Servicios" },
    { id: "mano_de_obra", label: "Mano de obra" }, { id: "otro", label: "Otro gasto" },
  ],
}
const labelCategoria = (tipo: "ingreso" | "egreso", id: string) => CATEGORIAS[tipo].find((c) => c.id === id)?.label ?? id

function NuevaOperacionDialog({ entornoId, cicloId, soloIngresos }: { entornoId: string; cicloId: string; soloIngresos: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [tipo, setTipo] = useState<"ingreso" | "egreso">("ingreso")
  const [cantidad, setCantidad] = useState("")
  const [precio, setPrecio] = useState("")
  const [pending, start] = useTransition()
  const calculado = Number(cantidad.replace(",", ".")) * Number(precio.replace(",", "."))
  const guardar = (fd: FormData) => start(async () => {
    const r = await crearOperacionEF(null, fd)
    if (r?.error) { toast.error(r.error); return }
    toast.success("Operación guardada")
    setOpen(false); setCantidad(""); setPrecio("")
    router.refresh()
  })

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setCantidad(""); setPrecio("") } }}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> {soloIngresos ? "Anotar ingreso" : "Anotar operación"}</button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{soloIngresos ? "Nuevo ingreso" : "Nueva operación"}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); guardar(new FormData(e.currentTarget)) }} className="flex flex-col gap-3">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="tipo" value={soloIngresos ? "ingreso" : tipo} />
          {!soloIngresos && (
            <div role="group" aria-label="Tipo" className="grid grid-cols-2 gap-2">
              {(["ingreso", "egreso"] as const).map((t) => (
                <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}
                  className={cn("h-11 rounded-xl border-2 text-sm font-bold", tipo === t ? (t === "ingreso" ? "border-success bg-success-muted text-success" : "border-danger bg-danger-muted text-danger") : "border-border bg-card text-foreground")}>
                  {t === "ingreso" ? "Entró plata" : "Salió plata"}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Fecha</span>
              <input type="date" name="fecha" defaultValue={hoyISO()} max={hoyISO()} className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Categoría</span>
              <select name="categoria" className={CAMPO}>
                {CATEGORIAS[soloIngresos ? "ingreso" : tipo].map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select></label>
          </div>
          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Detalle</span>
            <input name="articulo" required placeholder={tipo === "egreso" && !soloIngresos ? "ej. Bolsa de abono" : "ej. Venta en la feria"} className={CAMPO} /></label>
          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Cantidad</span>
              <input name="cantidad" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Unidad</span>
              <input name="unidad" placeholder="kg, u…" className={CAMPO} /></label>
            <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">$ c/u</span>
              <input name="costo_unitario" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} className={CAMPO} /></label>
          </div>
          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Total ($)</span>
            <input name="total" inputMode="decimal" placeholder={calculado > 0 ? `${NUM.format(calculado)} (cantidad × precio)` : "Monto total"} className={CAMPO} /></label>
          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Observación (opcional)</span>
            <input name="observacion" className={CAMPO} /></label>
          <button type="submit" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>{pending ? "Guardando…" : "Guardar"}</button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  operaciones: OperacionEFRow[]
  entornoId: string
  cicloId: string
  /** Vivero y Monte frutal: acá solo se anotan ingresos (lo vendido sale de la cosecha / venta). */
  soloIngresos?: boolean
  puedeEditar?: boolean
}

export function TabOperaciones({ operaciones, entornoId, cicloId, soloIngresos = false, puedeEditar = true }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const visibles = soloIngresos ? operaciones.filter((o) => o.tipo === "ingreso") : operaciones
  const ingresos = visibles.filter((o) => o.tipo === "ingreso").reduce((s, o) => s + (o.total ?? 0), 0)
  const egresos = visibles.filter((o) => o.tipo === "egreso").reduce((s, o) => s + (o.total ?? 0), 0)

  const borrar = (o: OperacionEFRow) => {
    if (!confirm(`¿Borrar "${o.articulo}"?`)) return
    start(async () => {
      const r = await eliminarOperacionEF(entornoId, o.id)
      if (r.error) toast.error(r.error); else { toast.success("Borrada"); router.refresh() }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {soloIngresos ? "Ingresos del entorno en el ciclo. Lo que se vende de la cosecha se anota con su destino." : "Lo que entró y salió de plata en el entorno, en el ciclo."}
        </p>
        {puedeEditar && <NuevaOperacionDialog entornoId={entornoId} cicloId={cicloId} soloIngresos={soloIngresos} />}
      </div>

      {visibles.length > 0 && (
        soloIngresos ? (
          <KpiStrip className="lg:grid-cols-2">
            <KpiCell label="Ingresos" valor={ARS.format(ingresos)} tono="exito" />
            <KpiCell label="Operaciones" valor={visibles.length} />
          </KpiStrip>
        ) : (
          <KpiStrip className="lg:grid-cols-3">
            <KpiCell label="Ingresos" valor={ARS.format(ingresos)} tono="exito" />
            <KpiCell label="Egresos" valor={ARS.format(egresos)} tono="riesgo" />
            <KpiCell label="Saldo" valor={ARS.format(ingresos - egresos)} tono={ingresos - egresos >= 0 ? "exito" : "riesgo"} />
          </KpiStrip>
        )
      )}

      {visibles.length === 0 ? (
        <EmptyState emoji="💰" title={soloIngresos ? "Sin ingresos anotados" : "Sin operaciones anotadas"}
          subtitle={soloIngresos ? "Anotá lo que entró de plata en el entorno." : "Anotá lo que entra (ventas, aportes) y lo que se gasta (insumos, herramientas…)."} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {visibles.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-foreground">{o.articulo}</p>
                <p className="truncate text-[13px] text-muted-foreground">
                  {[fmtFecha(o.fecha), labelCategoria(o.tipo, o.categoria), o.cantidad != null ? `${NUM.format(o.cantidad)} ${o.unidad ?? ""}`.trim() : null, o.observacion].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className={cn("text-base font-extrabold tabular", o.tipo === "ingreso" ? "text-success" : "text-danger")}>
                {o.tipo === "ingreso" ? "+" : "−"}{ARS.format(o.total ?? 0)}
              </span>
              {puedeEditar && (
                <button type="button" disabled={pending} onClick={() => borrar(o)} aria-label={`Borrar ${o.articulo}`}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
