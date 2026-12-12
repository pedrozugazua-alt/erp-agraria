"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowDownToLine, Check, Pencil, Plus, Trash2, Undo2, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusChip, type StatusTono } from "@/components/ui/status-chip"
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import type { CategoriaPanol, ItemPanol, MovPanol, PanolData, PedidoPanol } from "@/lib/queries/panol"
import {
  guardarItemPanol, bajaItemPanol, ajustarItemPanol, registrarRetiro, registrarDevolucion, borrarMovimientoPanol,
  registrarCompraPanol, crearPedidoPanol, resolverPedidoPanol, entregarPedidoPanol, cancelarPedidoPanol,
} from "@/lib/actions/panol"
import { cn, fmtFecha, hoyISO } from "@/lib/utils"

export type TabPanol = "inventario" | "retiros" | "compras" | "pedidos"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const CHICO = "h-10 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:border-primary"
const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")))

export const CATEGORIAS: Record<CategoriaPanol, { label: string; plural: string; unidad: string }> = {
  herramienta: { label: "Herramienta", plural: "Herramientas", unidad: "unidades" },
  insumo: { label: "Insumo", plural: "Insumos", unidad: "unidades" },
  limpieza: { label: "Limpieza", plural: "Limpieza", unidad: "unidades" },
  combustible: { label: "Combustible", plural: "Combustible", unidad: "litros" },
}
export const ESTADOS: { id: string; label: string; tono: StatusTono }[] = [
  { id: "muy_bueno", label: "Muy bueno", tono: "exito" },
  { id: "bueno", label: "Bueno", tono: "exito" },
  { id: "regular", label: "Regular", tono: "atencion" },
  { id: "malo", label: "Malo", tono: "riesgo" },
]
const estadoDe = (id: string | null) => ESTADOS.find((e) => e.id === id)
const fechaHoraCorta = (iso: string) => new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })

function Campo({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={cn("flex flex-col gap-1.5", className)}><span className="text-sm font-semibold text-foreground">{label}</span>{children}</label>
}

function useAccion() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const correr = (fn: () => Promise<{ error?: string }>, ok: string, despues?: () => void) => start(async () => {
    const r = await fn()
    if (r.error) { toast.error(r.error); return }
    toast.success(ok); despues?.(); router.refresh()
  })
  return { pending, correr }
}

export function PanolVista({ data, tab, admin, userId }: { data: PanolData; tab: TabPanol; admin: boolean; userId: string }) {
  if (tab === "retiros" && admin) return <Retiros data={data} />
  if (tab === "compras" && admin) return <Compras data={data} />
  if (tab === "pedidos") return <Pedidos data={data} admin={admin} userId={userId} />
  return <Inventario data={data} admin={admin} />
}

// ── Inventario ──────────────────────────────────────────────────────────
function Inventario({ data, admin }: { data: PanolData; admin: boolean }) {
  const [cat, setCat] = useState<CategoriaPanol | "">("")
  const [q, setQ] = useState("")
  const { pending, correr } = useAccion()
  const activos = data.items.filter((i) => i.activo)
  const bajas = data.items.filter((i) => !i.activo)
  const visibles = activos.filter((i) => (!cat || i.categoria === cat) && (!q || i.nombre.toLowerCase().includes(q.toLowerCase())))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-2">
        <div role="group" aria-label="Categoría" className="flex flex-wrap rounded-[10px] bg-muted p-[3px]">
          {([["", "Todo"], ...Object.entries(CATEGORIAS).map(([k, v]) => [k, v.plural])] as [string, string][]).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k as CategoriaPanol | "")}
              className={cn("h-9 rounded-lg px-3 text-[13px]", cat === k ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {l} <span className="text-xs opacity-60">{k ? activos.filter((i) => i.categoria === k).length : activos.length}</span>
            </button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" aria-label="Buscar" className={cn(CHICO, "min-w-0 flex-1 sm:max-w-xs")} />
        {admin && <div className="ml-auto"><ItemDialog /></div>}
      </div>

      {activos.length === 0 ? (
        <EmptyState emoji="🧰" title="El pañol todavía está vacío" subtitle={admin ? "Dá de alta las herramientas, insumos, artículos de limpieza y el combustible." : "Todavía no se cargó el inventario."} />
      ) : visibles.length === 0 ? (
        <EmptyState motivo="filtro" title="No hay nada con ese filtro" />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {visibles.map((i) => {
            const est = estadoDe(i.estado)
            const bajo = i.stockMinimo != null && i.disponible <= i.stockMinimo
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-foreground">{i.nombre}</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {[CATEGORIAS[i.categoria].label, i.ubicacion, i.precio != null ? `${ARS.format(i.precio)} c/u` : null, i.categoria === "combustible" ? "se descuentan las cargas a vehículos" : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {est && <StatusChip tono={est.tono}>{est.label}</StatusChip>}
                {bajo && <StatusChip tono="riesgo">Stock bajo</StatusChip>}
                <div className="w-32 text-right">
                  <p className={cn("text-base font-extrabold tabular", i.disponible < 0 ? "text-danger" : "text-foreground")}>{NUM.format(i.disponible)} <span className="text-xs font-normal text-muted-foreground">{i.unidad}</span></p>
                  {i.prestado > 0 && <p className="text-xs font-semibold text-warning">{NUM.format(i.prestado)} prestad{i.prestado === 1 ? "a" : "as"}</p>}
                </div>
                {admin && (
                  <div className="flex items-center">
                    <ItemDialog item={i} />
                    <AjusteDialog item={i} />
                    <button type="button" disabled={pending} title="Dar de baja" aria-label={`Dar de baja ${i.nombre}`}
                      onClick={() => { const m = prompt(`¿Dar de baja "${i.nombre}"? Motivo (se rompió, se perdió…):`); if (m !== null) correr(() => bajaItemPanol(i.id, m), "Dado de baja") }}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {bajas.length > 0 && (
        <details className="rounded-2xl border border-border bg-card">
          <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-muted-foreground">Dados de baja · {bajas.length}</summary>
          <ul className="divide-y divide-border border-t border-border">
            {bajas.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <span className="flex-1 text-muted-foreground line-through">{i.nombre}</span>
                <span className="text-xs text-muted-foreground">{i.motivoBaja ?? ""}</span>
                {admin && <button type="button" disabled={pending} onClick={() => correr(() => bajaItemPanol(i.id, "", true), "Reactivado")} className="text-xs font-semibold text-primary">Reactivar</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function ItemDialog({ item }: { item?: ItemPanol }) {
  const [open, setOpen] = useState(false)
  const [nombre, setNombre] = useState(item?.nombre ?? "")
  const [categoria, setCategoria] = useState<CategoriaPanol>(item?.categoria ?? "herramienta")
  const [unidad, setUnidad] = useState(item?.unidad ?? "unidades")
  const [estado, setEstado] = useState(item?.estado ?? "muy_bueno")
  const [cantidad, setCantidad] = useState("")
  const [minimo, setMinimo] = useState(item?.stockMinimo != null ? String(item.stockMinimo) : "")
  const [ubicacion, setUbicacion] = useState(item?.ubicacion ?? "")
  const [obs, setObs] = useState(item?.observaciones ?? "")
  const { pending, correr } = useAccion()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={item
        ? <button type="button" title="Editar" aria-label={`Editar ${item.nombre}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="size-4" /></button>
        : <button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Dar de alta</button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{item ? "Editar" : "Dar de alta en el pañol"}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div role="group" aria-label="Categoría" className="grid grid-cols-2 gap-2">
            {(Object.keys(CATEGORIAS) as CategoriaPanol[]).map((k) => (
              <button key={k} type="button" aria-pressed={categoria === k} onClick={() => { setCategoria(k); if (!item) setUnidad(CATEGORIAS[k].unidad) }}
                className={cn("h-11 rounded-xl border-2 text-sm font-bold", categoria === k ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>{CATEGORIAS[k].label}</button>
            ))}
          </div>
          <Campo label="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={categoria === "combustible" ? "Nafta o Gasoil" : categoria === "herramienta" ? "ej. Pala ancha" : "ej. Clavos 2\""} className={CAMPO} autoFocus /></Campo>
          <div className="grid grid-cols-2 gap-3">
            {!item && <Campo label="Cantidad que hay"><input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></Campo>}
            <Campo label="Unidad"><input value={unidad} onChange={(e) => setUnidad(e.target.value)} className={CAMPO} /></Campo>
            {categoria === "herramienta" && (
              <Campo label="Estado">
                <select value={estado} onChange={(e) => setEstado(e.target.value)} className={CAMPO}>{ESTADOS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select>
              </Campo>
            )}
            {categoria !== "herramienta" && <Campo label="Avisar si quedan menos de"><input inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} className={CAMPO} /></Campo>}
            <Campo label="Ubicación (opcional)"><input value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder="ej. Estante 2" className={CAMPO} /></Campo>
          </div>
          <Campo label="Observaciones (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => guardarItemPanol({ id: item?.id ?? null, nombre, categoria, unidad, estado: categoria === "herramienta" ? estado : null, stockMinimo: num(minimo), ubicacion, observaciones: obs, cantidadInicial: num(cantidad) }),
              item ? "Guardado" : "Dado de alta", () => { setOpen(false); if (!item) { setNombre(""); setCantidad("") } })}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AjusteDialog({ item }: { item: ItemPanol }) {
  const [open, setOpen] = useState(false)
  const [contado, setContado] = useState(String(item.disponible))
  const [motivo, setMotivo] = useState("")
  const { pending, correr } = useAccion()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button type="button" title="Contar / ajustar" className="rounded-lg px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">Contar</button>} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Contar {item.nombre}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">El sistema dice que hay <b className="text-foreground">{NUM.format(item.disponible)} {item.unidad}</b> en el pañol.</p>
          <Campo label="¿Cuántos hay realmente?"><input inputMode="decimal" value={contado} onChange={(e) => setContado(e.target.value)} className={CAMPO} autoFocus /></Campo>
          <Campo label="Motivo (opcional)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ej. Conteo de fin de mes" className={CAMPO} /></Campo>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => ajustarItemPanol(item.id, num(contado) ?? -1, item.disponible, motivo), "Ajustado", () => setOpen(false))}>Guardar</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Retiros ─────────────────────────────────────────────────────────────
function Retiros({ data }: { data: PanolData }) {
  const { pending, correr } = useAccion()
  const prestados = data.movimientos.filter((m) => m.tipo === "retiro" && m.pendiente > 0)
  const historial = data.movimientos.filter((m) => m.tipo === "retiro" || m.tipo === "devolucion").slice(0, 150)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Quién retira, cuándo y qué. Las herramientas quedan como prestadas hasta que vuelven; los insumos y la limpieza no vuelven.</p>
        <RetiroDialog data={data} />
      </div>

      <section>
        <h2 className="mb-2 text-[15px] font-bold text-foreground">Prestado ahora <span className="font-normal text-muted-foreground">· {prestados.length}</span></h2>
        {prestados.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">No hay herramientas afuera.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-warning/30 bg-card">
            {prestados.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-foreground">{NUM.format(m.pendiente)} × {m.itemNombre}</p>
                  <p className="text-[13px] text-muted-foreground">{[m.persona, m.entornoNombre, `desde ${fechaHoraCorta(m.fecha)}`].filter(Boolean).join(" · ")}</p>
                </div>
                <DevolucionDialog mov={m} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-[15px] font-bold text-foreground">Historial</h2>
        {historial.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay retiros.</p> : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {historial.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-5">
                <StatusChip tono={m.tipo === "retiro" ? "atencion" : "exito"}>{m.tipo === "retiro" ? "Retiró" : "Devolvió"}</StatusChip>
                <div className="min-w-0 flex-1 text-sm">
                  <b>{NUM.format(m.cantidad)} {m.unidad === "unidades" ? "×" : m.unidad} {m.itemNombre}</b>
                  <span className="text-muted-foreground"> · {[m.persona, m.entornoNombre, m.estadoDevolucion ? `volvió ${estadoDe(m.estadoDevolucion)?.label.toLowerCase()}` : null, m.observaciones].filter(Boolean).join(" · ")}</span>
                </div>
                <span className="text-xs text-muted-foreground">{fechaHoraCorta(m.fecha)}</span>
                <button type="button" disabled={pending} title="Deshacer" aria-label="Deshacer"
                  onClick={() => { if (confirm(m.tipo === "retiro" ? "¿Deshacer este retiro (y sus devoluciones)?" : "¿Deshacer esta devolución?")) correr(() => borrarMovimientoPanol(m.id), "Deshecho") }}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Undo2 className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

type LineaRetiro = { id: number; itemId: string; cantidad: string }
let nid = 1

function RetiroDialog({ data }: { data: PanolData }) {
  const disponibles = data.items.filter((i) => i.activo)
  const [open, setOpen] = useState(false)
  const [persona, setPersona] = useState("")
  const [entornoId, setEntornoId] = useState("")
  const [fecha, setFecha] = useState(hoyISO())
  const [obs, setObs] = useState("")
  const [lineas, setLineas] = useState<LineaRetiro[]>([{ id: nid++, itemId: "", cantidad: "1" }])
  const { pending, correr } = useAccion()
  const reset = () => { setPersona(""); setEntornoId(""); setFecha(hoyISO()); setObs(""); setLineas([{ id: nid++, itemId: "", cantidad: "1" }]) }
  const userId = data.personas.find((p) => p.nombre.toLowerCase() === persona.trim().toLowerCase())?.id ?? null
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Registrar retiro</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Registrar retiro</DialogTitle></DialogHeader>
        <datalist id="panol-personas">{data.personas.map((p) => <option key={p.id} value={p.nombre} />)}</datalist>
        <div className="flex flex-col gap-3">
          <Campo label="¿Quién retira?"><input list="panol-personas" value={persona} onChange={(e) => setPersona(e.target.value)} placeholder="Buscá o escribí el nombre" className={CAMPO} autoFocus /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Para (opcional)">
              <select value={entornoId} onChange={(e) => setEntornoId(e.target.value)} className={CAMPO}>
                <option value="">—</option>{data.entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </Campo>
            <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">¿Qué retira?</span>
            {lineas.map((l) => {
              const it = disponibles.find((i) => i.id === l.itemId)
              return (
                <div key={l.id} className="flex items-center gap-2">
                  <select value={l.itemId} onChange={(e) => setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, itemId: e.target.value } : x)))} className={cn(CHICO, "min-w-0 flex-1")} aria-label="Ítem">
                    <option value="">Elegí…</option>
                    {disponibles.map((i) => <option key={i.id} value={i.id}>{i.nombre} (hay {NUM.format(i.disponible)})</option>)}
                  </select>
                  <input inputMode="decimal" value={l.cantidad} onChange={(e) => setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, cantidad: e.target.value } : x)))} className={cn(CHICO, "w-20 text-right")} aria-label="Cantidad" />
                  <span className="w-14 truncate text-xs text-muted-foreground">{it?.unidad ?? ""}</span>
                  <button type="button" onClick={() => setLineas((p) => p.filter((x) => x.id !== l.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:text-danger"><X className="size-4" /></button>
                </div>
              )
            })}
            <button type="button" onClick={() => setLineas((p) => [...p, { id: nid++, itemId: "", cantidad: "1" }])} className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Agregar otra cosa</button>
          </div>
          <Campo label="Observaciones (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => registrarRetiro({ persona, personaUserId: userId, entornoId: entornoId || null, fecha, observaciones: obs, lineas: lineas.map((l) => ({ itemId: l.itemId, cantidad: num(l.cantidad) ?? 0 })) }), "Retiro registrado", () => { setOpen(false); reset() })}>
            {pending ? "Guardando…" : "Guardar retiro"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DevolucionDialog({ mov }: { mov: MovPanol }) {
  const [open, setOpen] = useState(false)
  const [cantidad, setCantidad] = useState(String(mov.pendiente))
  const [estado, setEstado] = useState("bueno")
  const [fecha, setFecha] = useState(hoyISO())
  const [obs, setObs] = useState("")
  const { pending, correr } = useAccion()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button type="button" className={BOTON_SECUNDARIO}><ArrowDownToLine className="size-4" /> Volvió</button>} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Devolución de {mov.itemNombre}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Retiró {mov.persona ?? "—"} · faltan {NUM.format(mov.pendiente)}</p>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="¿Cuántas volvieron?"><input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></Campo>
            <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">¿Cómo volvió?</span>
            <div className="grid grid-cols-2 gap-2">
              {ESTADOS.map((e) => (
                <button key={e.id} type="button" aria-pressed={estado === e.id} onClick={() => setEstado(e.id)}
                  className={cn("h-11 rounded-xl border-2 text-sm font-bold", estado === e.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>{e.label}</button>
              ))}
            </div>
          </div>
          <Campo label="Observaciones (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => registrarDevolucion({ retiroId: mov.id, cantidad: num(cantidad) ?? 0, estado, fecha, observaciones: obs }), "Devolución registrada", () => setOpen(false))}>Guardar</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Compras ─────────────────────────────────────────────────────────────
function Compras({ data }: { data: PanolData }) {
  const { pending, correr } = useAccion()
  const compras = data.movimientos.filter((m) => m.tipo === "compra")
  const total = compras.reduce((s, m) => s + (m.precio ?? 0) * m.cantidad, 0)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{compras.length} compras{total ? ` · ${ARS.format(total)}` : ""}. Lo comprado entra al stock del pañol (también el combustible).</p>
        <CompraDialog data={data} />
      </div>
      {compras.length === 0 ? (
        <EmptyState emoji="🧾" title="Sin compras" subtitle="Clavos, tornillos, artículos de limpieza, nafta, gasoil…" />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {compras.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-5">
              <div className="min-w-0 flex-1 text-sm">
                <b>{NUM.format(m.cantidad)} {m.unidad} · {m.itemNombre}</b>
                <span className="text-muted-foreground"> · {[fmtFecha(m.fecha.slice(0, 10)), m.proveedor, m.precio != null ? `${ARS.format(m.precio)} c/u` : null].filter(Boolean).join(" · ")}</span>
              </div>
              {m.precio != null && <span className="text-sm font-bold tabular">{ARS.format(m.precio * m.cantidad)}</span>}
              <button type="button" disabled={pending} title="Deshacer" aria-label="Deshacer compra"
                onClick={() => { if (confirm("¿Deshacer esta compra? (si se anotó en la caja, anulala también en Cooperadora)")) correr(() => borrarMovimientoPanol(m.id), "Compra deshecha") }}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Undo2 className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type LineaCompra = { id: number; itemId: string; nombreNuevo: string; categoria: CategoriaPanol; unidad: string; cantidad: string; precio: string }
const nuevaCompra = (): LineaCompra => ({ id: nid++, itemId: "", nombreNuevo: "", categoria: "insumo", unidad: "unidades", cantidad: "", precio: "" })

function CompraDialog({ data }: { data: PanolData }) {
  const items = data.items.filter((i) => i.activo)
  const [open, setOpen] = useState(false)
  const [fecha, setFecha] = useState(hoyISO())
  const [proveedor, setProveedor] = useState("")
  const [medio, setMedio] = useState("efectivo")
  const [enCaja, setEnCaja] = useState(true)
  const [lineas, setLineas] = useState<LineaCompra[]>([nuevaCompra()])
  const { pending, correr } = useAccion()
  const set = (id: number, k: keyof LineaCompra, v: string) => setLineas((p) => p.map((x) => (x.id === id ? { ...x, [k]: v } : x)))
  const total = lineas.reduce((s, l) => s + (num(l.cantidad) ?? 0) * (num(l.precio) ?? 0), 0)
  const reset = () => { setLineas([nuevaCompra()]); setProveedor(""); setFecha(hoyISO()) }
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Registrar compra</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>Compra para el pañol</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
            <Campo label="Proveedor (opcional)"><input value={proveedor} onChange={(e) => setProveedor(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">¿Qué se compró?</span>
            {lineas.map((l) => (
              <div key={l.id} className="flex flex-col gap-2 rounded-xl border border-border p-2">
                <div className="flex items-center gap-2">
                  <select value={l.itemId} onChange={(e) => { const it = items.find((i) => i.id === e.target.value); setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, itemId: e.target.value, unidad: it?.unidad ?? x.unidad } : x))) }} className={cn(CHICO, "min-w-0 flex-1")} aria-label="Ítem">
                    <option value="">+ Algo nuevo…</option>
                    {items.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                  </select>
                  <button type="button" onClick={() => setLineas((p) => p.filter((x) => x.id !== l.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:text-danger"><X className="size-4" /></button>
                </div>
                {!l.itemId && (
                  <div className="grid grid-cols-2 gap-2">
                    <input value={l.nombreNuevo} onChange={(e) => set(l.id, "nombreNuevo", e.target.value)} placeholder="Nombre (ej. Tornillos 6x40)" className={CHICO} aria-label="Nombre nuevo" />
                    <select value={l.categoria} onChange={(e) => { const c = e.target.value as CategoriaPanol; setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, categoria: c, unidad: CATEGORIAS[c].unidad } : x))) }} className={CHICO} aria-label="Categoría">
                      {(Object.keys(CATEGORIAS) as CategoriaPanol[]).map((k) => <option key={k} value={k}>{CATEGORIAS[k].label}</option>)}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <input inputMode="decimal" value={l.cantidad} onChange={(e) => set(l.id, "cantidad", e.target.value)} placeholder="Cantidad" className={CHICO} aria-label="Cantidad" />
                  <input value={l.unidad} onChange={(e) => set(l.id, "unidad", e.target.value)} disabled={!!l.itemId} className={CHICO} aria-label="Unidad" />
                  <input inputMode="decimal" value={l.precio} onChange={(e) => set(l.id, "precio", e.target.value)} placeholder="$ c/u" className={CHICO} aria-label="Precio unitario" />
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setLineas((p) => [...p, nuevaCompra()])} className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Agregar otra cosa</button>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enCaja} onChange={(e) => setEnCaja(e.target.checked)} className="size-5 accent-[var(--primary)]" /> Anotar el gasto en la caja de la cooperadora</label>
          {enCaja && (
            <Campo label="Medio de pago">
              <select value={medio} onChange={(e) => setMedio(e.target.value)} className={CAMPO}><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="cheque">Cheque</option></select>
            </Campo>
          )}
          {total > 0 && <p className="rounded-xl bg-muted px-3 py-2 text-sm">Total: <b>{ARS.format(total)}</b></p>}
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => registrarCompraPanol({ fecha, proveedor, medioPago: medio, enCaja, lineas: lineas.map((l) => ({ itemId: l.itemId || null, nombreNuevo: l.nombreNuevo, categoria: l.categoria, unidad: l.unidad, cantidad: num(l.cantidad) ?? 0, precio: num(l.precio) })) }), "Compra registrada", () => { setOpen(false); reset() })}>
            {pending ? "Guardando…" : "Guardar compra"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Pedidos ─────────────────────────────────────────────────────────────
const ESTADO_PEDIDO: Record<PedidoPanol["estado"], { label: string; tono: StatusTono }> = {
  pendiente: { label: "Pendiente", tono: "atencion" },
  aprobado: { label: "Aprobado", tono: "info" },
  rechazado: { label: "Rechazado", tono: "riesgo" },
  entregado: { label: "Entregado", tono: "exito" },
}

function Pedidos({ data, admin, userId }: { data: PanolData; admin: boolean; userId: string }) {
  const { pending, correr } = useAccion()
  const [filtro, setFiltro] = useState<"abiertos" | "todos">("abiertos")
  const mios = admin ? data.pedidos : data.pedidos.filter((p) => p.solicitanteId === userId)
  const visibles = useMemo(() => (filtro === "abiertos" ? mios.filter((p) => p.estado === "pendiente" || p.estado === "aprobado") : mios), [mios, filtro])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtro" className="flex rounded-[10px] bg-muted p-[3px]">
          {(["abiertos", "todos"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)}
              className={cn("h-9 rounded-lg px-3 text-[13px]", filtro === f ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground")}>
              {f === "abiertos" ? "Pendientes y aprobados" : "Todos"}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{admin ? "Los pedidos de todos los entornos." : "Tus pedidos al pañol."}</p>
        <div className="ml-auto"><PedidoDialog data={data} /></div>
      </div>

      {visibles.length === 0 ? (
        <EmptyState emoji="📦" title={filtro === "abiertos" ? "No hay pedidos abiertos" : "Todavía no hay pedidos"} subtitle="Pedí al pañol lo que necesita tu entorno: herramientas, insumos, limpieza…" />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {visibles.map((p) => {
            const e = ESTADO_PEDIDO[p.estado]
            return (
              <li key={p.id} className="flex flex-col gap-2 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip tono={e.tono}>{e.label}</StatusChip>
                  <p className="min-w-0 flex-1 text-[15px] font-bold text-foreground">{p.items.map((x) => `${NUM.format(x.cantidad)} ${x.descripcion}`).join(" · ")}</p>
                </div>
                <p className="text-[13px] text-muted-foreground">
                  {[p.solicitante, p.entornoNombre, `pedido el ${fmtFecha(p.creado.slice(0, 10))}`, p.fechaNecesaria ? `lo necesita el ${fmtFecha(p.fechaNecesaria)}` : null].filter(Boolean).join(" · ")}
                </p>
                {p.motivo && <p className="text-sm text-foreground">{p.motivo}</p>}
                {p.respuesta && <p className="rounded-lg bg-muted px-3 py-1.5 text-sm"><b>Respuesta:</b> {p.respuesta}</p>}
                <div className="flex flex-wrap gap-2">
                  {admin && p.estado === "pendiente" && (
                    <>
                      <button type="button" disabled={pending} onClick={() => correr(() => resolverPedidoPanol(p.id, "aprobado", ""), "Pedido aprobado")} className={BOTON_SECUNDARIO}><Check className="size-4" /> Aprobar</button>
                      <button type="button" disabled={pending} onClick={() => { const r = prompt("¿Por qué se rechaza?"); if (r !== null) correr(() => resolverPedidoPanol(p.id, "rechazado", r), "Pedido rechazado") }} className={cn(BOTON_SECUNDARIO, "text-danger")}><X className="size-4" /> Rechazar</button>
                    </>
                  )}
                  {admin && (p.estado === "pendiente" || p.estado === "aprobado") && (
                    <button type="button" disabled={pending} onClick={() => { if (confirm("¿Entregar? Lo que está en el inventario sale como retiro a nombre de quien lo pidió.")) correr(() => entregarPedidoPanol(p.id), "Pedido entregado") }} className={BOTON_PRINCIPAL}><ArrowDownToLine className="size-4" /> Entregar</button>
                  )}
                  {(admin || (p.solicitanteId === userId && p.estado === "pendiente")) && p.estado !== "entregado" && (
                    <button type="button" disabled={pending} onClick={() => { if (confirm("¿Borrar este pedido?")) correr(() => cancelarPedidoPanol(p.id), "Pedido borrado") }} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-danger-muted hover:text-danger">Cancelar</button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

type LineaPedido = { id: number; descripcion: string; cantidad: string }

function PedidoDialog({ data }: { data: PanolData }) {
  const [open, setOpen] = useState(false)
  const [entornoId, setEntornoId] = useState("")
  const [fecha, setFecha] = useState("")
  const [motivo, setMotivo] = useState("")
  const [lineas, setLineas] = useState<LineaPedido[]>([{ id: nid++, descripcion: "", cantidad: "1" }])
  const { pending, correr } = useAccion()
  const reset = () => { setEntornoId(""); setFecha(""); setMotivo(""); setLineas([{ id: nid++, descripcion: "", cantidad: "1" }]) }
  const itemPorNombre = (s: string) => data.items.find((i) => i.activo && i.nombre.toLowerCase() === s.trim().toLowerCase())
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Hacer un pedido</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Pedido al pañol</DialogTitle></DialogHeader>
        <datalist id="panol-items">{data.items.filter((i) => i.activo).map((i) => <option key={i.id} value={i.nombre} />)}</datalist>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">¿Qué necesitás?</span>
            {lineas.map((l) => (
              <div key={l.id} className="flex items-center gap-2">
                <input list="panol-items" value={l.descripcion} onChange={(e) => setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, descripcion: e.target.value } : x)))} placeholder="ej. Pala, Clavos, Lavandina" className={cn(CHICO, "min-w-0 flex-1")} aria-label="Qué necesitás" />
                <input inputMode="decimal" value={l.cantidad} onChange={(e) => setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, cantidad: e.target.value } : x)))} className={cn(CHICO, "w-20 text-right")} aria-label="Cantidad" />
                <button type="button" onClick={() => setLineas((p) => p.filter((x) => x.id !== l.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:text-danger"><X className="size-4" /></button>
              </div>
            ))}
            <button type="button" onClick={() => setLineas((p) => [...p, { id: nid++, descripcion: "", cantidad: "1" }])} className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Agregar otra cosa</button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Para qué entorno">
              <select value={entornoId} onChange={(e) => setEntornoId(e.target.value)} className={CAMPO}><option value="">—</option>{data.entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
            </Campo>
            <Campo label="¿Para cuándo? (opcional)"><input type="date" min={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <Campo label="Para qué / comentario (opcional)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => crearPedidoPanol({ entornoId: entornoId || null, fechaNecesaria: fecha || null, motivo, lineas: lineas.map((l) => { const it = itemPorNombre(l.descripcion); return { itemId: it?.id ?? null, descripcion: it?.nombre ?? l.descripcion, cantidad: num(l.cantidad) ?? 0, unidad: it?.unidad ?? null } }) }), "Pedido enviado", () => { setOpen(false); reset() })}>
            {pending ? "Enviando…" : "Enviar pedido"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
