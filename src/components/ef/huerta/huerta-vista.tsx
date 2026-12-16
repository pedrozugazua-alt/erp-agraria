"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pencil, Plus, Trash2, Undo2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DestinosEditor, lineasAPayload, type LineaDestinoUI } from "@/components/carga/destinos-editor"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusChip } from "@/components/ui/status-chip"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { TEXTOS_HUERTA, LABORES_HUERTA, aniosDesde } from "@/lib/huerta-variante"
import type { HuertaVistaData, ItemHuerta } from "@/lib/queries/huerta-vista"
import {
  guardarItemHuerta, borrarItemHuerta, cambiarEstadoItemHuerta, cosecharHuerta, borrarCosechaHuerta,
  venderPlantas, deshacerVentaPlantas, guardarLaborHuerta, borrarLaborHuerta, guardarSuperficieHuerta,
} from "@/lib/actions/huerta-vista"
import { cn, fmtFecha, hoyISO } from "@/lib/utils"

export type SeccionHuerta = "items" | "cosechas" | "ventas" | "labores" | "superficie"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")))

function Campo({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={cn("flex flex-col gap-1.5", className)}><span className="text-sm font-semibold text-foreground">{label}</span>{children}</label>
}

/** Ejecuta una acción del servidor con aviso y refresco. */
function useAccion() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const correr = (fn: () => Promise<{ error?: string }>, ok: string, despues?: () => void) => start(async () => {
    const r = await fn()
    if (r.error) { toast.error(r.error); return }
    toast.success(ok)
    despues?.()
    router.refresh()
  })
  return { pending, correr }
}

const activo = (i: ItemHuerta) => i.estado === "en_crecimiento" || i.estado === "en_vivero"

export function HuertaVista({ data, entornoId, seccion, puedeEditar }: {
  data: HuertaVistaData
  entornoId: string
  seccion: SeccionHuerta
  puedeEditar: boolean
}) {
  if (seccion === "superficie") return <Superficie data={data} entornoId={entornoId} puedeEditar={puedeEditar} />
  if (seccion === "cosechas") return <Cosechas data={data} entornoId={entornoId} puedeEditar={puedeEditar} />
  if (seccion === "ventas") return <Ventas data={data} entornoId={entornoId} puedeEditar={puedeEditar} />
  if (seccion === "labores") return <Labores data={data} entornoId={entornoId} puedeEditar={puedeEditar} />
  return <Items data={data} entornoId={entornoId} puedeEditar={puedeEditar} />
}

// ── Cultivos / Plantas / Especies ──────────────────────────────────────
function Items({ data, entornoId, puedeEditar }: { data: HuertaVistaData; entornoId: string; puedeEditar: boolean }) {
  const t = TEXTOS_HUERTA[data.variante]
  const { pending, correr } = useAccion()
  const vivos = data.items.filter(activo)
  const terminados = data.items.filter((i) => !activo(i))

  const fila = (i: ItemHuerta) => {
    const anios = data.variante === "frutal" ? aniosDesde(i.fecha) : null
    const detalle = [
      i.variedad,
      i.cantidad != null ? `${NUM.format(i.cantidad)} planta${i.cantidad === 1 ? "" : "s"}` : null,
      i.superficieM2 != null ? `${NUM.format(i.superficieM2)} m²` : null,
      anios != null ? `${anios} año${anios === 1 ? "" : "s"}` : i.fecha ? `desde ${fmtFecha(i.fecha)}` : null,
    ].filter(Boolean).join(" · ")
    return (
      <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-foreground">{i.especie}</p>
          <p className="truncate text-[13px] text-muted-foreground">{detalle || "—"}</p>
        </div>
        {activo(i)
          ? <StatusChip tono="exito">{data.variante === "vivero" ? "En el vivero" : data.variante === "frutal" ? "En producción" : "Creciendo"}</StatusChip>
          : <StatusChip tono={i.estado === "perdido" ? "riesgo" : "neutral"}>{i.estado === "perdido" ? "Se perdió" : "Terminado"}{i.fechaCierre ? ` · ${fmtFecha(i.fechaCierre)}` : ""}</StatusChip>}
        {puedeEditar && (
          <div className="flex items-center gap-1">
            <ItemDialog data={data} entornoId={entornoId} item={i} />
            {activo(i) ? (
              <>
                {data.variante !== "frutal" && (
                  <button type="button" disabled={pending} onClick={() => correr(() => cambiarEstadoItemHuerta(entornoId, i.id, "cosechado", data.variante), "Marcado como terminado")}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">Terminó</button>
                )}
                <button type="button" disabled={pending} onClick={() => correr(() => cambiarEstadoItemHuerta(entornoId, i.id, "perdido", data.variante), "Marcado como perdido")}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-danger-muted hover:text-danger">Se perdió</button>
              </>
            ) : (
              <button type="button" disabled={pending} onClick={() => correr(() => cambiarEstadoItemHuerta(entornoId, i.id, "activo", data.variante), "Volvió a estar activo")}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">Reactivar</button>
            )}
            <button type="button" disabled={pending} title="Borrar" aria-label={`Borrar ${i.especie}`}
              onClick={() => { if (confirm(`¿Borrar ${i.especie}?`)) correr(() => borrarItemHuerta(entornoId, i.id), "Borrado") }}
              className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{vivos.length} {t.items.toLowerCase()} activ{t.item === "Cultivo" ? "os" : "as"}</p>
        {puedeEditar && <ItemDialog data={data} entornoId={entornoId} />}
      </div>
      {data.items.length === 0 ? (
        <EmptyState emoji="🌱" title={`Todavía no hay ${t.items.toLowerCase()}`} subtitle={`Agregá ${t.item === "Cultivo" ? "el primer cultivo" : `la primera ${t.item.toLowerCase()}`} con el botón de arriba.`} />
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{vivos.map(fila)}</ul>
          {terminados.length > 0 && (
            <details className="rounded-2xl border border-border bg-card">
              <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-muted-foreground">Terminados · {terminados.length}</summary>
              <ul className="divide-y divide-border border-t border-border">{terminados.map(fila)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  )
}

function ItemDialog({ data, entornoId, item }: { data: HuertaVistaData; entornoId: string; item?: ItemHuerta }) {
  const t = TEXTOS_HUERTA[data.variante]
  const frutal = data.variante === "frutal"
  const [open, setOpen] = useState(false)
  const [especie, setEspecie] = useState(item?.especie ?? "")
  const [variedad, setVariedad] = useState(item?.variedad ?? "")
  const [cantidad, setCantidad] = useState(item?.cantidad != null ? String(item.cantidad) : "")
  const [superficie, setSuperficie] = useState(item?.superficieM2 != null ? String(item.superficieM2) : "")
  const conSuperficie = data.variante === "huerta"
  const [anios, setAnios] = useState(item ? String(aniosDesde(item.fecha) ?? "") : "")
  const [fecha, setFecha] = useState(item?.fecha ?? (frutal ? "" : hoyISO()))
  const [obs, setObs] = useState(item?.observaciones ?? "")
  const { pending, correr } = useAccion()
  const guardar = () => correr(() => guardarItemHuerta({
    entornoId, variante: data.variante, id: item?.id ?? null, especie, variedad, cantidad: num(cantidad),
    superficieM2: conSuperficie ? num(superficie) : undefined,
    // Monte frutal: si cambian los años, se recalcula la fecha de plantación
    fecha: frutal ? (item && String(aniosDesde(item.fecha) ?? "") === anios ? item.fecha : null) : fecha || null,
    anios: frutal ? num(anios) : null, observaciones: obs,
  }), item ? "Guardado" : `${t.item} agregad${t.item === "Cultivo" ? "o" : "a"}`, () => setOpen(false))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={item
        ? <button type="button" title="Editar" aria-label={`Editar ${item.especie}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="size-4" /></button>
        : <button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Nuev{t.item === "Cultivo" ? "o" : "a"} {t.item.toLowerCase()}</button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{item ? `Editar ${t.item.toLowerCase()}` : `Nuev${t.item === "Cultivo" ? "o" : "a"} ${t.item.toLowerCase()}`}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <Campo label={frutal ? "Especie (ej. durazno, ciruelo)" : data.variante === "vivero" ? "Planta (ej. lavanda, ceibo)" : "Cultivo (ej. lechuga, tomate)"}>
            <input value={especie} onChange={(e) => setEspecie(e.target.value)} className={CAMPO} autoFocus />
          </Campo>
          <Campo label="Variedad (opcional)"><input value={variedad} onChange={(e) => setVariedad(e.target.value)} className={CAMPO} /></Campo>
          <div className="grid grid-cols-2 items-end gap-3">
            <Campo label={t.cantidad}><input inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} /></Campo>
            {conSuperficie && <Campo label="Superficie (m²)"><input inputMode="decimal" value={superficie} onChange={(e) => setSuperficie(e.target.value)} className={CAMPO} /></Campo>}
            {frutal
              ? <Campo label="Años de la planta"><input inputMode="numeric" value={anios} onChange={(e) => setAnios(e.target.value)} className={CAMPO} /></Campo>
              : <Campo label={t.fecha} className={conSuperficie ? "col-span-2" : undefined}><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>}
          </div>
          <Campo label="Observaciones (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={pending} onClick={guardar} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Cosechas (huerta y monte frutal) ───────────────────────────────────
function Cosechas({ data, entornoId, puedeEditar }: { data: HuertaVistaData; entornoId: string; puedeEditar: boolean }) {
  const t = TEXTOS_HUERTA[data.variante]
  const { pending, correr } = useAccion()
  const totalKg = data.cosechas.reduce((s, k) => s + k.kg, 0)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{data.cosechas.length} cosechas · {NUM.format(totalKg)} kg en total</p>
        {puedeEditar && <CosechaDialog data={data} entornoId={entornoId} />}
      </div>
      {data.cosechas.length === 0 ? (
        <EmptyState emoji="🧺" title="Todavía no hay cosechas" subtitle={`Anotá qué se cosechó, cuánto y a dónde fue (comedor, kiosco, clientes…). Primero tiene que estar cargad${t.item === "Cultivo" ? "o el cultivo" : `a la ${t.item.toLowerCase()}`}.`} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {data.cosechas.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-foreground">{k.especie} · {NUM.format(k.kg)} kg{k.precioKg != null && <span className="ml-1 text-[13px] font-semibold text-muted-foreground">· {ARS.format(k.precioKg)}/kg = {ARS.format(k.precioKg * k.kg)}</span>}</p>
                <p className="text-[13px] text-muted-foreground">
                  {fmtFecha(k.fecha)}{k.destinos.length ? " · " + k.destinos.map((d) => `${d.label} ${NUM.format(d.cantidad)} kg${d.precio ? ` (${ARS.format(d.precio * d.cantidad)})` : ""}`).join(" · ") : " · sin destino"}
                </p>
              </div>
              {puedeEditar && (
                <button type="button" disabled={pending} onClick={() => { if (confirm("¿Deshacer esta cosecha y sus destinos?")) correr(() => borrarCosechaHuerta(entornoId, data.variante, k.id), "Cosecha deshecha") }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-danger-muted hover:text-danger"><Undo2 className="size-3.5" /> Deshacer</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CosechaDialog({ data, entornoId }: { data: HuertaVistaData; entornoId: string }) {
  const t = TEXTOS_HUERTA[data.variante]
  const vivos = data.items.filter(activo)
  const [open, setOpen] = useState(false)
  const [cultivoId, setCultivoId] = useState(vivos[0]?.id ?? "")
  const [fecha, setFecha] = useState(hoyISO())
  const [kg, setKg] = useState("")
  const [precio, setPrecio] = useState("")
  const [lineas, setLineas] = useState<LineaDestinoUI[]>([])
  const { pending, correr } = useAccion()
  const reset = () => { setKg(""); setPrecio(""); setLineas([]); setFecha(hoyISO()) }
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={<button type="button" disabled={!vivos.length} className={BOTON_PRINCIPAL}><Plus className="size-4" /> Anotar cosecha</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Anotar cosecha</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <Campo label={`¿Qué se cosechó? (${t.item.toLowerCase()})`}>
            <select value={cultivoId} onChange={(e) => setCultivoId(e.target.value)} className={CAMPO}>
              {vivos.map((i) => <option key={i.id} value={i.id}>{i.especie}{i.variedad ? ` · ${i.variedad}` : ""}</option>)}
            </select>
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
            <Campo label="¿Cuántos kg?"><input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <Campo label="Precio por kg (opcional)">
            <input inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="$ por kg" className={CAMPO} />
          </Campo>
          {(num(precio) ?? 0) > 0 && (num(kg) ?? 0) > 0 && <p className="-mt-1 text-xs text-muted-foreground">Vale {ARS.format((num(precio) ?? 0) * (num(kg) ?? 0))} en total. Los destinos sin precio toman este.</p>}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">¿A dónde fue?</span>
            <DestinosEditor opciones={data.destinos} lineas={lineas} onChange={setLineas} total={num(kg) ?? 0} unidad="kg" etiquetaPrecio="$ por kg" />
          </div>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => cosecharHuerta({ entornoId, variante: data.variante, cultivoId, fecha, kg: num(kg) ?? 0, precioKg: num(precio), destinos: lineasAPayload(lineas) }), "Cosecha anotada", () => { setOpen(false); reset() })}>
            {pending ? "Guardando…" : "Guardar cosecha"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Venta / salida de plantas (vivero) ─────────────────────────────────
function Ventas({ data, entornoId, puedeEditar }: { data: HuertaVistaData; entornoId: string; puedeEditar: boolean }) {
  const { pending, correr } = useAccion()
  const total = data.ventas.reduce((s, v) => s + v.cantidad, 0)
  const plata = data.ventas.reduce((s, v) => s + v.destinos.reduce((a, d) => a + (d.precio ?? 0) * d.cantidad, 0), 0)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{NUM.format(total)} plantas salieron{plata ? ` · ${ARS.format(plata)} vendidos` : ""}</p>
        {puedeEditar && <VentaDialog data={data} entornoId={entornoId} />}
      </div>
      {data.ventas.length === 0 ? (
        <EmptyState emoji="🪴" title="Todavía no salieron plantas" subtitle="Anotá qué plantas se vendieron o entregaron, cuántas y a dónde fueron." />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {data.ventas.map((v) => (
            <li key={v.grupo} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-foreground">{v.especie} · {NUM.format(v.cantidad)} planta{v.cantidad === 1 ? "" : "s"}</p>
                <p className="text-[13px] text-muted-foreground">{fmtFecha(v.fecha)} · {v.destinos.map((d) => `${d.label} ${NUM.format(d.cantidad)}${d.precio ? ` (${ARS.format(d.precio * d.cantidad)})` : ""}`).join(" · ")}</p>
              </div>
              {puedeEditar && (
                <button type="button" disabled={pending} onClick={() => { if (confirm("¿Deshacer esta salida de plantas?")) correr(() => deshacerVentaPlantas(entornoId, v.grupo), "Deshecho") }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-danger-muted hover:text-danger"><Undo2 className="size-3.5" /> Deshacer</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function VentaDialog({ data, entornoId }: { data: HuertaVistaData; entornoId: string }) {
  const vivos = data.items.filter(activo)
  const [open, setOpen] = useState(false)
  const [cultivoId, setCultivoId] = useState(vivos[0]?.id ?? "")
  const [fecha, setFecha] = useState(hoyISO())
  const [lineas, setLineas] = useState<LineaDestinoUI[]>([])
  const { pending, correr } = useAccion()
  const planta = vivos.find((i) => i.id === cultivoId)
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setLineas([]); setFecha(hoyISO()) } }}>
      <DialogTrigger render={<button type="button" disabled={!vivos.length} className={BOTON_PRINCIPAL}><Plus className="size-4" /> Salieron plantas</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Salieron plantas</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <Campo label="¿Qué planta?">
            <select value={cultivoId} onChange={(e) => setCultivoId(e.target.value)} className={CAMPO}>
              {vivos.map((i) => <option key={i.id} value={i.id}>{i.especie}{i.cantidad != null ? ` · quedan ${i.cantidad}` : ""}</option>)}
            </select>
          </Campo>
          <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-foreground">¿A dónde fueron y cuántas?</span>
            <DestinosEditor opciones={data.destinos} lineas={lineas} onChange={setLineas} total={planta?.cantidad ?? 0} unidad="plantas" etiquetaPrecio="$ por planta" />
          </div>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => venderPlantas({ entornoId, cultivoId, fecha, destinos: lineasAPayload(lineas) }), "Anotado", () => { setOpen(false); setLineas([]) })}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Labores ────────────────────────────────────────────────────────────
function Labores({ data, entornoId, puedeEditar }: { data: HuertaVistaData; entornoId: string; puedeEditar: boolean }) {
  const { pending, correr } = useAccion()
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{data.labores.length} labores anotadas</p>
        {puedeEditar && <LaborDialog data={data} entornoId={entornoId} />}
      </div>
      {data.labores.length === 0 ? (
        <EmptyState emoji="🧑‍🌾" title="Todavía no hay labores" subtitle="Riego, poda, desmalezado, curaciones… y a qué se le hizo." />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {data.labores.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-foreground">{LABORES_HUERTA[l.tipo] ?? l.tipo}{l.especie ? ` · ${l.especie}` : ""}</p>
                <p className="text-[13px] text-muted-foreground">{[fmtFecha(l.fecha), l.descripcion !== l.tipo ? l.descripcion : null, l.insumo ? `${l.insumo}${l.cantidad ? ` ${l.cantidad}` : ""}` : null].filter(Boolean).join(" · ")}</p>
              </div>
              {puedeEditar && (
                <button type="button" disabled={pending} title="Borrar" aria-label="Borrar labor"
                  onClick={() => { if (confirm("¿Borrar esta labor?")) correr(() => borrarLaborHuerta(entornoId, l.id), "Labor borrada") }}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><Trash2 className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function LaborDialog({ data, entornoId }: { data: HuertaVistaData; entornoId: string }) {
  const t = TEXTOS_HUERTA[data.variante]
  const vivos = data.items.filter(activo)
  const [open, setOpen] = useState(false)
  const [fecha, setFecha] = useState(hoyISO())
  const [tipo, setTipo] = useState("riego")
  const [descripcion, setDescripcion] = useState("")
  const [insumo, setInsumo] = useState("")
  const [cantidad, setCantidad] = useState("")
  const [sel, setSel] = useState<string[]>([])
  const { pending, correr } = useAccion()
  const reset = () => { setDescripcion(""); setInsumo(""); setCantidad(""); setSel([]); setFecha(hoyISO()) }
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Anotar labor</button>} />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Anotar labor</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Campo label="¿Qué se hizo?">
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={CAMPO}>
                {Object.entries(LABORES_HUERTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Campo>
            <Campo label="Fecha"><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
          </div>
          {vivos.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-foreground">¿A qué {t.items.toLowerCase()}? <span className="font-normal text-muted-foreground">(ninguno = a todo)</span></span>
              <div className="flex flex-wrap gap-2">
                {vivos.map((i) => {
                  const on = sel.includes(i.id)
                  return (
                    <button key={i.id} type="button" aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== i.id) : [...sel, i.id])}
                      className={cn("min-h-10 rounded-xl border-2 px-3 text-sm font-semibold", on ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground")}>
                      {on ? "✓ " : ""}{i.especie}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          <Campo label="Detalle (opcional)"><input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={CAMPO} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Insumo (opcional)"><input value={insumo} onChange={(e) => setInsumo(e.target.value)} placeholder="ej. abono" className={CAMPO} /></Campo>
            <Campo label="Cantidad"><input value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="ej. 5 kg" className={CAMPO} /></Campo>
          </div>
          <button type="button" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}
            onClick={() => correr(() => guardarLaborHuerta({ entornoId, cultivoIds: sel, fecha, tipo, descripcion, insumo, cantidad }), "Labor anotada", () => { setOpen(false); reset() })}>
            {pending ? "Guardando…" : "Guardar labor"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Superficie (huerta): solo los m², sin popup ────────────────────────
function Superficie({ data, entornoId, puedeEditar }: { data: HuertaVistaData; entornoId: string; puedeEditar: boolean }) {
  const [m2, setM2] = useState(data.superficieM2 != null ? String(data.superficieM2) : "")
  const { pending, correr } = useAccion()
  const valor = num(m2)
  return (
    <section className="max-w-md space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-[15px] font-bold text-foreground">Superficie de la huerta</h2>
      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">Metros cuadrados (m²)</span>
          <input inputMode="decimal" value={m2} onChange={(e) => setM2(e.target.value)} disabled={!puedeEditar} className={CAMPO} />
        </label>
        {puedeEditar && (
          <button type="button" disabled={pending || valor === data.superficieM2} className={cn(BOTON_PRINCIPAL, "h-11")}
            onClick={() => correr(() => guardarSuperficieHuerta(entornoId, valor), "Superficie guardada")}>Guardar</button>
        )}
      </div>
      {valor != null && valor > 0 && <p className="text-sm text-muted-foreground">= {NUM.format(valor / 10000)} ha</p>}
    </section>
  )
}

