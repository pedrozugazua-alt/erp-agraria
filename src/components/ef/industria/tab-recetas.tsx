"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearReceta, editarReceta, eliminarReceta } from "@/lib/actions/industria"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { EmptyState } from "@/components/ui/empty-state"
import { Plus, X, Pencil, Trash2 } from "lucide-react"
import type { Receta } from "@/lib/queries/industria"
import { cn } from "@/lib/utils"

const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
const CHICO = "h-10 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:border-primary"

/** Unidad con la que se guardan en la receta los insumos que van uno por frasco (frasco, tapa, etiqueta). */
export const POR_ENVASE = "por envase"

export interface StockItem { producto_id: string; nombre: string; unidad: string; cantidad: number }

type InsumoLine = { id: number; nombre: string; producto_id: string | null; cantidad: string; unidad: string }
let nid = 1
const nuevaLinea = (unidad = "kg", cantidad = ""): InsumoLine => ({ id: nid++, nombre: "", producto_id: null, cantidad, unidad })

/** Lista editable de insumos (ingredientes por tanda o envases por frasco). */
function Lineas({ lineas, setLineas, stock, envase }: { lineas: InsumoLine[]; setLineas: (f: (p: InsumoLine[]) => InsumoLine[]) => void; stock: StockItem[]; envase: boolean }) {
  const set = (id: number, k: keyof InsumoLine, v: string) => setLineas((p) => p.map((x) => (x.id === id ? { ...x, [k]: v } : x)))
  return (
    <div className="flex flex-col gap-2">
      {lineas.map((l) => (
        <div key={l.id} className="flex items-center gap-2">
          <input list="insumos-stock" value={l.nombre} placeholder={envase ? "ej. Frasco 330 ml, Tapa, Etiqueta" : "ej. Leche, Azúcar"}
            onChange={(e) => {
              const s = stock.find((x) => x.nombre.toLowerCase() === e.target.value.toLowerCase())
              setLineas((p) => p.map((x) => (x.id === l.id ? { ...x, nombre: e.target.value, producto_id: s?.producto_id ?? null, unidad: envase ? POR_ENVASE : s?.unidad ?? x.unidad } : x)))
            }}
            className={cn(CHICO, "min-w-0 flex-1")} aria-label="Insumo" />
          <input inputMode="decimal" value={l.cantidad} onChange={(e) => set(l.id, "cantidad", e.target.value)} placeholder="cant." className={cn(CHICO, "w-20")} aria-label="Cantidad" />
          {envase
            ? <span className="w-20 text-xs text-muted-foreground">x frasco</span>
            : <input value={l.unidad} onChange={(e) => set(l.id, "unidad", e.target.value)} placeholder="kg, L…" className={cn(CHICO, "w-20")} aria-label="Unidad" />}
          <button type="button" onClick={() => setLineas((p) => p.filter((x) => x.id !== l.id))} aria-label="Quitar" className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger"><X className="size-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => setLineas((p) => [...p, nuevaLinea(envase ? POR_ENVASE : "kg", envase ? "1" : "")])}
        className="flex w-fit items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> {envase ? "Agregar envase / etiqueta" : "Agregar ingrediente"}</button>
    </div>
  )
}

function RecetaForm({ entornoId, stock, receta, onDone }: { entornoId: string; stock: StockItem[]; receta?: Receta; onDone: () => void }) {
  const action = receta ? editarReceta : crearReceta
  const [result, formAction, pending] = useActionState(action, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, receta ? "Receta actualizada" : "Receta creada")
  const router = useRouter()

  const desde = (envase: boolean) => (receta?.insumos ?? []).filter((i) => (i.unidad === POR_ENVASE) === envase)
    .map((i) => ({ id: nid++, nombre: i.insumo_nombre, producto_id: i.producto_id, cantidad: String(i.cantidad), unidad: i.unidad }))
  const [ingredientes, setIngredientes] = useState<InsumoLine[]>(() => (desde(false).length ? desde(false) : [nuevaLinea()]))
  const [envases, setEnvases] = useState<InsumoLine[]>(() => desde(true))

  const insumosJSON = JSON.stringify([...ingredientes, ...envases]
    .filter((l) => l.nombre.trim() && Number(l.cantidad.replace(",", ".")) > 0)
    .map((l) => ({ insumo_nombre: l.nombre.trim(), producto_id: l.producto_id, cantidad: Number(l.cantidad.replace(",", ".")), unidad: l.unidad })))

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { onDone(); router.refresh() } }}>
      <DialogTrigger render={
        receta
          ? <button type="button" className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" title="Editar" aria-label="Editar receta"><Pencil className="size-4" /></button>
          : <button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Nueva receta</button>
      } />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{receta ? "Editar receta" : "Nueva receta"}</DialogTitle></DialogHeader>
        <datalist id="insumos-stock">{stock.map((s) => <option key={s.producto_id} value={s.nombre} />)}</datalist>
        <form key={formKey} action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {receta && <input type="hidden" name="receta_id" value={receta.id} />}
          <input type="hidden" name="insumos" value={insumosJSON} />

          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Nombre de la receta</span>
            <input name="nombre" required defaultValue={receta?.nombre} placeholder="ej. Dulce de leche" className={CAMPO} /></label>

          <section className="flex flex-col gap-2 rounded-2xl border border-border p-3">
            <p className="text-sm font-bold">Una tanda rinde…</p>
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-1 flex flex-col gap-1"><span className="text-xs text-muted-foreground">Cantidad</span>
                <input name="rinde" inputMode="decimal" defaultValue={receta?.rinde ?? 1} className={CAMPO} /></label>
              <label className="col-span-1 flex flex-col gap-1"><span className="text-xs text-muted-foreground">Unidad</span>
                <select name="unidad_resultante" defaultValue={receta?.unidad_resultante ?? "kg"} className={CAMPO}>
                  <option value="kg">kg</option><option value="L">litros</option><option value="unidades">unidades</option>
                </select></label>
              <label className="col-span-1 flex flex-col gap-1"><span className="text-xs text-muted-foreground">de</span>
                <input name="producto_resultante" required defaultValue={receta?.producto_resultante} placeholder="Dulce de leche" className={CAMPO} /></label>
            </div>
          </section>

          <section className="flex flex-col gap-2 rounded-2xl border border-border p-3">
            <p className="text-sm font-bold">Ingredientes por tanda</p>
            <p className="-mt-1 text-xs text-muted-foreground">ej. 10 L de leche y 1 kg de azúcar para 1 kg de dulce de leche.</p>
            <Lineas lineas={ingredientes} setLineas={setIngredientes} stock={stock} envase={false} />
          </section>

          <section className="flex flex-col gap-2 rounded-2xl border border-border p-3">
            <p className="text-sm font-bold">Por cada frasco <span className="font-normal text-muted-foreground">(opcional)</span></p>
            <p className="-mt-1 text-xs text-muted-foreground">Frasco, tapa, etiqueta… se descuenta uno por cada frasco que se llena.</p>
            <Lineas lineas={envases} setLineas={setEnvases} stock={stock} envase />
          </section>

          <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Observaciones (opcional)</span>
            <input name="observaciones" defaultValue={receta?.observaciones ?? ""} className={CAMPO} /></label>

          {result?.error && <p className="rounded-xl bg-danger-muted px-3 py-2 text-sm font-semibold text-danger">{result.error}</p>}
          <button type="submit" disabled={pending} className={cn(BOTON_PRINCIPAL, "h-12 text-base")}>
            {pending ? "Guardando…" : receta ? "Guardar cambios" : "Crear receta"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RecetaCard({ receta, entornoId, stock }: { receta: Receta; entornoId: string; stock: StockItem[] }) {
  const [editing, setEditing] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()
  const ingredientes = receta.insumos.filter((i) => i.unidad !== POR_ENVASE)
  const envases = receta.insumos.filter((i) => i.unidad === POR_ENVASE)

  function borrar() {
    if (!confirm(`¿Borrar la receta "${receta.nombre}"?`)) return
    const fd = new FormData()
    fd.set("receta_id", receta.id); fd.set("entorno_id", entornoId)
    start(async () => { await eliminarReceta(fd); router.refresh() })
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-foreground">{receta.nombre}</p>
          <p className="text-[13px] text-muted-foreground">Una tanda rinde {receta.rinde} {receta.unidad_resultante} de {receta.producto_resultante}</p>
        </div>
        <div className="flex shrink-0 items-center">
          {editing
            ? <RecetaForm entornoId={entornoId} stock={stock} receta={receta} onDone={() => setEditing(false)} />
            : <button type="button" onClick={() => setEditing(true)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" title="Editar" aria-label="Editar receta"><Pencil className="size-4" /></button>}
          <button type="button" onClick={borrar} disabled={pending} className="rounded-lg p-2 text-muted-foreground hover:bg-danger-muted hover:text-danger" title="Eliminar" aria-label="Eliminar receta"><Trash2 className="size-4" /></button>
        </div>
      </div>
      {ingredientes.length > 0 && (
        <p className="text-[13px] text-foreground"><span className="text-muted-foreground">Por tanda: </span>{ingredientes.map((i) => `${i.insumo_nombre} ${i.cantidad} ${i.unidad}`).join(" · ")}</p>
      )}
      {envases.length > 0 && (
        <p className="text-[13px] text-foreground"><span className="text-muted-foreground">Por frasco: </span>{envases.map((i) => `${i.cantidad} ${i.insumo_nombre}`).join(" · ")}</p>
      )}
    </div>
  )
}

export function TabRecetas({ recetas, entornoId, stock }: { recetas: Receta[]; entornoId: string; stock: StockItem[] }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{recetas.length} receta{recetas.length !== 1 ? "s" : ""}</p>
        <RecetaForm entornoId={entornoId} stock={stock} onDone={() => {}} />
      </div>
      {recetas.length === 0 ? (
        <EmptyState emoji="📋" title="Sin recetas" subtitle="Creá una receta (ej. Dulce de leche) con sus ingredientes y lo que lleva cada frasco." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recetas.map((r) => <RecetaCard key={r.id} receta={r} entornoId={entornoId} stock={stock} />)}
        </div>
      )}
    </div>
  )
}
