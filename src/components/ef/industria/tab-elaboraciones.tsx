"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarElaboracion, editarElaboracion, eliminarElaboracion } from "@/lib/actions/industria"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, X, Trash2, Pencil, ChevronRight } from "lucide-react"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { POR_ENVASE } from "./tab-recetas"
import { cn, hoyISO } from "@/lib/utils"
import type { Distribucion } from "@/lib/queries/distribuciones"
import type { Elaboracion, Receta } from "@/lib/queries/industria"
import type { StockItem } from "./tab-recetas"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

type Line = { id: number; nombre: string; producto_id: string | null; cantidad: string; unidad: string; envase: boolean }
let nid = 1
const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const CHICO = "h-10 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:border-primary"
const n = (s: string) => Number(String(s).replace(",", ".")) || 0
const r3 = (x: number) => String(+x.toFixed(3))

/**
 * Elaboración: elegís la receta y cuántos frascos de qué tamaño. Se calculan las
 * tandas, lo que se usa de cada ingrediente y los envases (frasco, tapa,
 * etiqueta) — todo editable — y el costo con el último precio de compra.
 */
function ElaboracionDialog({ entornoId, cicloId, recetas, stock, precios, elab }: {
  entornoId: string; cicloId: string; recetas: Receta[]; stock: StockItem[]; precios: Record<string, number>; elab?: Elaboracion
}) {
  const esEdicion = !!elab
  const [result, action, pending] = useActionState(esEdicion ? editarElaboracion : registrarElaboracion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, esEdicion ? "Elaboración actualizada" : "Elaboración registrada")
  const router = useRouter()

  const [recetaId, setRecetaId] = useState(elab?.receta_id ?? "")
  const [modo, setModo] = useState<"frascos" | "granel">("frascos")
  const [frascos, setFrascos] = useState("")
  const [tamano, setTamano] = useState("330")
  const [tamUnidad, setTamUnidad] = useState<"ml" | "g">("ml")
  const [granel, setGranel] = useState("")
  // Manual / edición
  const [producto, setProducto] = useState(elab?.producto_resultante ?? "")
  const [unidad, setUnidad] = useState(elab?.unidad ?? "unidades")
  const [cantidad, setCantidad] = useState(elab ? String(elab.cantidad_producida) : "")
  const [lineas, setLineas] = useState<Line[]>(
    elab ? elab.insumos.map((i) => ({ id: nid++, nombre: i.insumo_nombre, producto_id: i.producto_id, cantidad: String(i.cantidad), unidad: i.unidad, envase: false })) : []
  )
  const receta = recetas.find((r) => r.id === recetaId)

  /** Recalcula producto, cantidad e insumos a partir de la receta y lo que se envasó. */
  function recalcular(p: { rid?: string; modo?: "frascos" | "granel"; frascos?: string; tamano?: string; tamUnidad?: "ml" | "g"; granel?: string }) {
    const r = recetas.find((x) => x.id === (p.rid ?? recetaId))
    if (!r) return
    const m = p.modo ?? modo, nf = n(p.frascos ?? frascos), tam = n(p.tamano ?? tamano), tu = p.tamUnidad ?? tamUnidad, g = n(p.granel ?? granel)
    const porPeso = r.unidad_resultante === "kg" || r.unidad_resultante === "L"
    const producido = m === "frascos" ? (porPeso ? (nf * tam) / 1000 : nf) : g
    const tandas = r.rinde > 0 ? producido / r.rinde : 0
    setLineas(r.insumos.map((i) => {
      const env = i.unidad === POR_ENVASE
      return { id: nid++, nombre: i.insumo_nombre, producto_id: i.producto_id ?? stock.find((s) => s.nombre.toLowerCase() === i.insumo_nombre.toLowerCase())?.producto_id ?? null,
        cantidad: r3(env ? (m === "frascos" ? i.cantidad * nf : 0) : i.cantidad * tandas), unidad: env ? "unidades" : i.unidad, envase: env }
    }).filter((l) => !(l.envase && m !== "frascos")))
    if (m === "frascos") { setProducto(`${r.producto_resultante} ${tam ? `${tam} ${tu}` : ""}`.trim()); setUnidad("unidades"); setCantidad(String(nf || "")) }
    else { setProducto(r.producto_resultante); setUnidad(r.unidad_resultante); setCantidad(String(g || "")) }
  }

  const precioDe = (l: Line) => {
    const pid = l.producto_id ?? stock.find((s) => s.nombre.toLowerCase() === l.nombre.toLowerCase())?.producto_id
    return pid ? precios[pid] ?? null : null
  }
  const stockDe = (l: Line) => stock.find((s) => (l.producto_id ? s.producto_id === l.producto_id : s.nombre.toLowerCase() === l.nombre.toLowerCase()))
  const validas = lineas.filter((l) => l.nombre.trim() && n(l.cantidad) > 0)
  const costoTotal = validas.reduce((s, l) => s + (precioDe(l) ?? 0) * n(l.cantidad), 0)
  const insumosJSON = JSON.stringify(validas.map((l) => {
    const p = precioDe(l)
    return { insumo_nombre: l.nombre.trim(), producto_id: l.producto_id, cantidad: n(l.cantidad), unidad: l.unidad, costo: p != null ? +(p * n(l.cantidad)).toFixed(2) : null }
  }))
  const set = (id: number, k: "nombre" | "cantidad" | "unidad", v: string) => setLineas((p) => p.map((x) => (x.id === id ? { ...x, [k]: v } : x)))

  function reset() {
    if (esEdicion) return
    setRecetaId(""); setModo("frascos"); setFrascos(""); setTamano("330"); setGranel(""); setProducto(""); setUnidad("unidades"); setCantidad(""); setLineas([])
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { reset(); router.refresh() } }}>
      <DialogTrigger render={
        esEdicion
          ? <button type="button" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="Editar" aria-label="Editar elaboración"><Pencil className="size-3.5" /></button>
          : <button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Nueva elaboración</button>
      } />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{esEdicion ? "Editar elaboración" : "Nueva elaboración"}</DialogTitle></DialogHeader>
        <datalist id="elab-insumos">{stock.map((s) => <option key={s.producto_id} value={s.nombre} />)}</datalist>
        <form key={formKey} action={action} className="flex flex-col gap-4">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          {esEdicion && <input type="hidden" name="elaboracion_id" value={elab.id} />}
          <input type="hidden" name="receta_id" value={recetaId} />
          <input type="hidden" name="producto_resultante" value={producto} />
          <input type="hidden" name="unidad" value={unidad} />
          <input type="hidden" name="cantidad_producida" value={cantidad} />
          <input type="hidden" name="insumos" value={insumosJSON} />

          <div className="grid grid-cols-2 gap-3">
            {!esEdicion && (
              <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Receta</span>
                <select value={recetaId} onChange={(e) => { setRecetaId(e.target.value); if (e.target.value) recalcular({ rid: e.target.value }); else setLineas([]) }} className={CAMPO}>
                  <option value="">Sin receta (a mano)</option>
                  {recetas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select></label>
            )}
            <label className={cn("flex flex-col gap-1.5", esEdicion && "col-span-2")}><span className="text-sm font-semibold">Fecha</span>
              <input type="date" name="fecha" defaultValue={elab?.fecha ?? hoyISO()} max={hoyISO()} className={CAMPO} /></label>
          </div>

          {receta && !esEdicion ? (
            <section className="flex flex-col gap-3 rounded-2xl border border-border p-3">
              <div role="group" aria-label="Cómo se envasó" className="grid grid-cols-2 gap-2">
                {(["frascos", "granel"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={modo === m} onClick={() => { setModo(m); recalcular({ modo: m }) }}
                    className={cn("h-11 rounded-xl border-2 text-sm font-bold", modo === m ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>
                    {m === "frascos" ? "En frascos" : "A granel"}
                  </button>
                ))}
              </div>
              {modo === "frascos" ? (
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1"><span className="text-xs text-muted-foreground">¿Cuántos frascos?</span>
                    <input inputMode="numeric" value={frascos} onChange={(e) => { setFrascos(e.target.value); recalcular({ frascos: e.target.value }) }} className={CAMPO} autoFocus /></label>
                  <label className="flex flex-col gap-1"><span className="text-xs text-muted-foreground">De cuánto</span>
                    <input inputMode="decimal" value={tamano} onChange={(e) => { setTamano(e.target.value); recalcular({ tamano: e.target.value }) }} className={CAMPO} /></label>
                  <label className="flex flex-col gap-1"><span className="text-xs text-muted-foreground">Medida</span>
                    <select value={tamUnidad} onChange={(e) => { const v = e.target.value as "ml" | "g"; setTamUnidad(v); recalcular({ tamUnidad: v }) }} className={CAMPO}>
                      <option value="ml">ml</option><option value="g">gramos</option>
                    </select></label>
                </div>
              ) : (
                <label className="flex flex-col gap-1"><span className="text-xs text-muted-foreground">¿Cuánto salió? ({receta.unidad_resultante})</span>
                  <input inputMode="decimal" value={granel} onChange={(e) => { setGranel(e.target.value); recalcular({ granel: e.target.value }) }} className={CAMPO} /></label>
              )}
              {n(cantidad) > 0 && (
                <p className="text-sm text-muted-foreground">
                  Se va a guardar: <b className="text-foreground">{cantidad} {unidad === "unidades" ? "frascos" : unidad} de {producto}</b>
                  {receta.rinde > 0 && modo === "frascos" && (receta.unidad_resultante === "kg" || receta.unidad_resultante === "L") &&
                    <> · {r3((n(frascos) * n(tamano)) / 1000)} {receta.unidad_resultante} = {r3((n(frascos) * n(tamano)) / 1000 / receta.rinde)} tanda(s)</>}
                </p>
              )}
            </section>
          ) : (
            <section className="grid grid-cols-3 gap-2 rounded-2xl border border-border p-3">
              <label className="col-span-3 flex flex-col gap-1"><span className="text-xs text-muted-foreground">¿Qué se elaboró?</span>
                <input value={producto} onChange={(e) => setProducto(e.target.value)} placeholder="ej. Dulce de leche 330 ml" className={CAMPO} /></label>
              <label className="col-span-2 flex flex-col gap-1"><span className="text-xs text-muted-foreground">Cantidad</span>
                <input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></label>
              <label className="flex flex-col gap-1"><span className="text-xs text-muted-foreground">Unidad</span>
                <input value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="unidades" className={CAMPO} /></label>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <p className="text-sm font-bold">Se descuenta del stock</p>
            {lineas.length === 0 && <p className="text-sm text-muted-foreground">{receta ? "Poné cuántos frascos para calcular." : "Agregá lo que se usó."}</p>}
            {lineas.map((l) => {
              const st = stockDe(l)
              const falta = st && n(l.cantidad) > st.cantidad
              const precio = precioDe(l)
              return (
                <div key={l.id} className="flex flex-col gap-1 rounded-xl border border-border p-2">
                  <div className="flex items-center gap-2">
                    <input list="elab-insumos" value={l.nombre} onChange={(e) => set(l.id, "nombre", e.target.value)} placeholder="Insumo" className={cn(CHICO, "min-w-0 flex-1")} aria-label="Insumo" />
                    <input inputMode="decimal" value={l.cantidad} onChange={(e) => set(l.id, "cantidad", e.target.value)} className={cn(CHICO, "w-20 text-right")} aria-label="Cantidad" />
                    <input value={l.unidad} onChange={(e) => set(l.id, "unidad", e.target.value)} className={cn(CHICO, "w-16")} aria-label="Unidad" />
                    <button type="button" onClick={() => setLineas((p) => p.filter((x) => x.id !== l.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><X className="size-4" /></button>
                  </div>
                  <p className="flex flex-wrap justify-between gap-x-3 px-1 text-xs">
                    <span className={falta ? "font-semibold text-danger" : "text-muted-foreground"}>
                      {st ? `Hay ${st.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })} ${st.unidad}${falta ? " — no alcanza" : ""}` : "No está en el stock"}
                    </span>
                    <span className="text-muted-foreground">{precio != null ? `${ARS.format(precio)} c/u → ${ARS.format(precio * n(l.cantidad))}` : "sin precio de compra"}</span>
                  </p>
                </div>
              )
            })}
            <button type="button" onClick={() => setLineas((p) => [...p, { id: nid++, nombre: "", producto_id: null, cantidad: "", unidad: "unidades", envase: false }])}
              className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Agregar insumo</button>
          </section>

          {costoTotal > 0 && (
            <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
              <span>Costo de insumos: <b>{ARS.format(costoTotal)}</b></span>
              {n(cantidad) > 0 && <span>Por {unidad === "unidades" ? "frasco" : unidad}: <b>{ARS.format(costoTotal / n(cantidad))}</b></span>}
            </div>
          )}

          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Observaciones (opcional)</span>
            <input name="observaciones" defaultValue={elab?.observaciones ?? ""} className={CAMPO} /></label>

          {result?.error && <p className="rounded-xl bg-danger-muted px-3 py-2 text-sm font-semibold text-danger">{result.error}</p>}
          <button type="submit" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>
            {pending ? "Guardando…" : esEdicion ? "Guardar cambios" : "Registrar elaboración"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ElaboracionRow({ e, entornoId, cicloId, recetas, stock, precios }: { e: Elaboracion; entornoId: string; cicloId: string; recetas: Receta[]; stock: StockItem[]; precios: Record<string, number> }) {
  const [expanded, setExpanded] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()
  const tiene = e.insumos.length > 0
  const costoUnit = e.costo_total && e.cantidad_producida > 0 ? e.costo_total / e.cantidad_producida : null

  function borrar() {
    const fd = new FormData()
    fd.set("elaboracion_id", e.id); fd.set("entorno_id", entornoId)
    start(async () => { await eliminarElaboracion(fd); router.refresh() })
  }

  return (
    <>
      <TableRow className={`hover:bg-info-muted ${tiene ? "cursor-pointer" : ""}`} onClick={tiene ? () => setExpanded((v) => !v) : undefined}>
        <TableCell className="text-xs font-mono text-foreground">
          <span className="inline-flex items-center gap-1">
            {tiene && <ChevronRight className={`w-3 h-3 text-muted-foreground transition-transform ${expanded ? "rotate-90" : ""}`} />}
            {new Date(e.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
          </span>
        </TableCell>
        <TableCell className="text-sm font-medium text-foreground">{e.producto_resultante}</TableCell>
        <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
          {e.cantidad_producida.toLocaleString("es-AR", { maximumFractionDigits: 2 })}
          <span className="text-xs text-muted-foreground ml-1">{e.unidad}</span>
        </TableCell>
        <TableCell className="text-xs font-mono text-right text-muted-foreground hidden sm:table-cell">
          {e.costo_total != null ? ARS.format(e.costo_total) : "—"}
        </TableCell>
        <TableCell className="text-xs font-mono text-right text-info hidden md:table-cell">
          {costoUnit != null ? `${ARS.format(costoUnit)}/u` : "—"}
        </TableCell>
        <TableCell className="w-16 text-right" onClick={(ev) => ev.stopPropagation()}>
          {confirm ? (
            <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
              <button onClick={borrar} disabled={pending} className="text-label font-semibold text-red-700 disabled:opacity-50">{pending ? "…" : "Sí"}</button>
              <button onClick={() => setConfirm(false)} className="text-label text-muted-foreground">No</button>
            </span>
          ) : (
            <div className="flex items-center justify-end gap-0.5">
              <ElaboracionDialog entornoId={entornoId} cicloId={cicloId} recetas={recetas} stock={stock} precios={precios} elab={e} />
              <button onClick={() => setConfirm(true)} className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50" title="Eliminar"><Trash2 className="w-3 h-3" /></button>
            </div>
          )}
        </TableCell>
      </TableRow>
      {expanded && tiene && (
        <TableRow className="bg-info-muted hover:bg-info-muted">
          <TableCell colSpan={6} className="py-2">
            <div className="pl-5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Insumos consumidos</p>
              <div className="flex flex-wrap gap-1.5">
                {e.insumos.map((i) => (
                  <span key={i.id} className="text-label px-2 py-0.5 rounded bg-[#f0edf7] text-info">
                    {i.insumo_nombre} · {i.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })} {i.unidad}
                    {i.costo != null ? ` · ${ARS.format(i.costo)}` : ""}
                  </span>
                ))}
              </div>
              {e.observaciones && <p className="text-xs text-muted-foreground mt-1.5">{e.observaciones}</p>}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

/** Rentabilidad por producto elaborado: cruza lo producido (costo) con lo vendido (Salidas). */
function CostosResumen({ elaboraciones, distribuciones }: { elaboraciones: Elaboracion[]; distribuciones: Distribucion[] }) {
  const norm = (s: string) => s.trim().toLowerCase()
  type Row = { producto: string; producido: number; costo: number; vendido: number; ingreso: number }
  const map = new Map<string, Row>()

  for (const e of elaboraciones) {
    const k = norm(e.producto_resultante)
    const r = map.get(k) ?? { producto: e.producto_resultante, producido: 0, costo: 0, vendido: 0, ingreso: 0 }
    r.producido += e.cantidad_producida
    r.costo += e.costo_total ?? 0
    map.set(k, r)
  }
  for (const d of distribuciones) {
    const k = norm(d.producto)
    if (!map.has(k)) continue  // solo productos que se elaboran acá
    const r = map.get(k)!
    r.vendido += d.cantidad
    if (d.precio_unitario) r.ingreso += d.cantidad * d.precio_unitario
  }

  const rows = [...map.values()].filter((r) => r.producido > 0)
  if (rows.length === 0) return null

  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Costos y rentabilidad</p>
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-info-muted hover:bg-info-muted">
              <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right">Producido</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Costo/u</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right">Vendido</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Ingreso</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right">Margen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const costoUnit = r.producido > 0 ? r.costo / r.producido : 0
              const costoVendido = costoUnit * r.vendido
              const margen = r.ingreso - costoVendido
              const tieneVenta = r.vendido > 0 && r.ingreso > 0
              return (
                <TableRow key={r.producto} className="hover:bg-info-muted">
                  <TableCell className="text-sm font-medium text-foreground">{r.producto}</TableCell>
                  <TableCell className="text-sm font-mono text-right text-foreground">{r.producido.toLocaleString("es-AR", { maximumFractionDigits: 2 })}</TableCell>
                  <TableCell className="text-xs font-mono text-right text-muted-foreground hidden sm:table-cell">{r.costo > 0 ? ARS.format(costoUnit) : "—"}</TableCell>
                  <TableCell className="text-sm font-mono text-right text-foreground">{r.vendido.toLocaleString("es-AR", { maximumFractionDigits: 2 })}</TableCell>
                  <TableCell className="text-xs font-mono text-right text-success hidden md:table-cell">{r.ingreso > 0 ? ARS.format(r.ingreso) : "—"}</TableCell>
                  <TableCell className={`text-sm font-mono text-right font-semibold ${!tieneVenta ? "text-muted-foreground" : margen >= 0 ? "text-success" : "text-red-600"}`}>
                    {tieneVenta && r.costo > 0 ? ARS.format(margen) : "—"}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-[10px] text-muted-foreground mt-1.5">Margen = ingreso de ventas − costo proporcional de lo vendido. Cargá el costo de los insumos y el precio en Salidas para verlo.</p>
    </div>
  )
}

export function TabElaboraciones({ elaboraciones, recetas, entornoId, cicloId, stock, precios = {}, distribuciones = [] }: {
  elaboraciones: Elaboracion[]; recetas: Receta[]; entornoId: string; cicloId: string; stock: StockItem[]; precios?: Record<string, number>; distribuciones?: Distribucion[]
}) {
  const totalProd = elaboraciones.length
  const costoTotal = elaboraciones.reduce((s, e) => s + (e.costo_total ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">{totalProd}</p>
          <p className="text-xs text-muted-foreground mt-1">elaboraciones</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">{recetas.length}</p>
          <p className="text-xs text-muted-foreground mt-1">recetas</p>
        </div>
        {costoTotal > 0 && (
          <div className="bg-info-muted rounded-xl border border-border p-4 text-center">
            <p className="text-2xl font-mono font-semibold text-info">{ARS.format(costoTotal)}</p>
            <p className="text-xs text-muted-foreground mt-1">costo en insumos</p>
          </div>
        )}
      </div>

      <CostosResumen elaboraciones={elaboraciones} distribuciones={distribuciones} />

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{elaboraciones.length} elaboración{elaboraciones.length !== 1 ? "es" : ""}</p>
        <ElaboracionDialog entornoId={entornoId} cicloId={cicloId} recetas={recetas} stock={stock} precios={precios} />
      </div>

      {elaboraciones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🫙</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin elaboraciones</h3>
          <p className="text-xs text-muted-foreground">Registrá una elaboración: consume insumos del stock y produce el elaborado.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-info-muted hover:bg-info-muted">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Costo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Costo/u</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {elaboraciones.map((e) => <ElaboracionRow key={e.id} e={e} entornoId={entornoId} cicloId={cicloId} recetas={recetas} stock={stock} precios={precios} />)}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
