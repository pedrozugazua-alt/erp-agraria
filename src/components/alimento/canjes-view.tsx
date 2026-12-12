"use client"

import { useActionState, useMemo, useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DataList, type DataListColumn } from "@/components/ui/data-list"
import { EmptyState } from "@/components/ui/empty-state"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Plus, Trash2, ArrowRight, Repeat } from "lucide-react"
import { registrarCanje, eliminarCanje } from "@/lib/actions/canjes"
import type { Canje } from "@/lib/queries/canjes"
import { toast } from "sonner"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const USD = new Intl.NumberFormat("es-AR", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })

interface Entorno { id: string; nombre: string; tipo: string }
interface Producto { id: string; nombre: string; unidad_medida: string }

interface Props {
  canjes: Canje[]
  entornos: Entorno[]
  productos: Producto[]
  cicloId: string
}

const TIPOS_ALIMENTO = ["Iniciador", "Pre-iniciador", "Terminador", "Crecimiento", "Ponedora"]

export function CanjesView({ canjes, entornos, productos, cicloId }: Props) {
  const totalGranoUsd = canjes.reduce((s, c) => s + (c.grano_valor_unit_usd ?? 0) * c.grano_cantidad, 0)
  const totalGranoArs = canjes.reduce((s, c) => s + (c.grano_valor_unit_ars ?? 0) * c.grano_cantidad, 0)

  // Balanceado recibido por entorno destino + tipo
  const porDestino = useMemo(() => {
    const m = new Map<string, { nombre: string; tipos: Map<string, number> }>()
    for (const c of canjes) {
      const key = c.entorno_destino_id ?? "—"
      const nombre = c.entorno_destino_nombre ?? "Sin destino"
      if (!m.has(key)) m.set(key, { nombre, tipos: new Map() })
      const t = m.get(key)!.tipos
      t.set(c.alimento_tipo, (t.get(c.alimento_tipo) ?? 0) + c.alimento_cantidad)
    }
    return [...m.values()]
  }, [canjes])

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-semibold text-foreground">Canje de granos por alimento</h2>
          <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
            Agricultura entrega grano (maíz) a cambio de balanceado a una tasa de conversión. Trueque: no mueve caja,
            se valúa en USD y pesos para costeo. El balanceado va al stock del entorno destino.
          </p>
        </div>
        <NuevoCanjeDialog entornos={entornos} productos={productos} cicloId={cicloId} />
      </div>

      {/* Resumen de balanceado recibido por entorno */}
      {porDestino.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {porDestino.map((d, i) => (
            <div key={i} className="rounded-lg border border-border bg-card p-3">
              <p className="text-sm font-semibold text-foreground">{d.nombre}</p>
              <div className="mt-1.5 space-y-0.5">
                {[...d.tipos.entries()].map(([tipo, cant]) => (
                  <div key={tipo} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{tipo}</span>
                    <span className="font-medium text-success">{NUM.format(cant)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Listado. En mobile cada canje es una ficha: la tabla de 7 columnas
          obligaba a scrollear en horizontal y se perdía el origen→destino. */}
      <DataList
        rows={canjes}
        columns={COLUMNAS}
        rowKey={(c) => c.id}
        rowActions={(c) => <BorrarCanje canje={c} />}
        empty={
          <EmptyState
            icon={Repeat}
            title="Sin canjes registrados"
            subtitle="Tocá «Nuevo canje» para cargar el primero. El balanceado va al stock del entorno destino."
          />
        }
      />

      {canjes.length > 0 && (
        <div className="flex justify-end gap-6 text-sm">
          <span className="text-muted-foreground">Total grano entregado (valor): </span>
          <span className="font-semibold text-foreground">{USD.format(totalGranoUsd)} · {ARS.format(totalGranoArs)}</span>
        </div>
      )}
    </div>
  )
}

/**
 * Columnas del canje. La prioridad define el layout mobile:
 * el par origen→destino es el título, y el grano/balanceado van a la grilla.
 */
const COLUMNAS: DataListColumn<Canje>[] = [
  {
    id: "ruta",
    header: "Origen → Destino",
    prioridad: "primary",
    cell: (c) => (
      <span className="flex items-center gap-1">
        {c.entorno_origen_nombre ?? "—"}
        <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
        {c.entorno_destino_nombre ?? "—"}
      </span>
    ),
    exportValue: (c) => `${c.entorno_origen_nombre ?? "—"} → ${c.entorno_destino_nombre ?? "—"}`,
  },
  {
    id: "fecha",
    header: "Fecha",
    prioridad: "secondary",
    cell: (c) => {
      const f = fechaLocal(c.fecha).toLocaleDateString("es-AR")
      return c.proveedor ? `${f} · vía ${c.proveedor}` : f
    },
    exportValue: (c) => fechaLocal(c.fecha).toLocaleDateString("es-AR"),
  },
  {
    id: "grano",
    header: "Grano entregado",
    prioridad: "meta",
    cell: (c) => (
      <span className="font-medium">
        {NUM.format(c.grano_cantidad)} {c.grano_unidad} {c.grano}
      </span>
    ),
    exportValue: (c) => `${NUM.format(c.grano_cantidad)} ${c.grano_unidad} ${c.grano}`,
  },
  {
    id: "tasa",
    header: "Tasa",
    prioridad: "meta",
    numeric: true,
    cell: (c) => <span className="text-warning">{NUM.format(c.tasa_conversion)}:1</span>,
    exportValue: (c) => c.tasa_conversion,
  },
  {
    id: "balanceado",
    header: "Balanceado recibido",
    prioridad: "meta",
    cell: (c) => (
      <span>
        <span className="font-medium text-success">
          {NUM.format(c.alimento_cantidad)} {c.alimento_unidad}
        </span>
        <span className="text-muted-foreground"> · {c.alimento_tipo}</span>
      </span>
    ),
    exportValue: (c) => `${NUM.format(c.alimento_cantidad)} ${c.alimento_unidad} ${c.alimento_tipo}`,
  },
  {
    id: "valor",
    header: "Valor",
    prioridad: "meta",
    numeric: true,
    cell: (c) => {
      const usd = (c.grano_valor_unit_usd ?? 0) * c.grano_cantidad
      const ars = (c.grano_valor_unit_ars ?? 0) * c.grano_cantidad
      if (!usd && !ars) return <span className="text-muted-foreground">—</span>
      return (
        <span className="whitespace-nowrap">
          {usd ? <span>{USD.format(usd)}</span> : null}
          {ars ? <span className="block text-muted-foreground">{ARS.format(ars)}</span> : null}
        </span>
      )
    },
    exportValue: (c) => (c.grano_valor_unit_ars ?? 0) * c.grano_cantidad,
  },
]

/** Borrar un canje. Revierte el stock, así que pide confirmación. */
function BorrarCanje({ canje: c }: { canje: Canje }) {
  const [deleting, startDelete] = useTransition()
  const borrar = () => {
    if (!confirm(`¿Borrar el canje de ${NUM.format(c.grano_cantidad)} ${c.grano_unidad} de ${c.grano}? Revierte el stock.`)) return
    startDelete(async () => {
      const r = await eliminarCanje(c.id)
      if (r?.error) toast.error(r.error)
      else toast.success("Canje eliminado")
    })
  }
  return (
    <button
      onClick={borrar}
      disabled={deleting}
      title="Eliminar canje"
      className="rounded p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger disabled:opacity-50"
    >
      <Trash2 className="size-3.5" />
    </button>
  )
}

function NuevoCanjeDialog({ entornos, productos, cicloId }: { entornos: Entorno[]; productos: Producto[]; cicloId: string }) {
  const [result, action, pending] = useActionState(registrarCanje, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Canje registrado")

  // Cálculo en vivo del balanceado a partir de grano y tasa
  const [grano, setGrano] = useState("")
  const [tasa, setTasa] = useState("3")
  const [alimento, setAlimento] = useState("")
  const sugerido = useMemo(() => {
    const g = Number(grano.replace(",", ".")), t = Number(tasa.replace(",", "."))
    return g > 0 && t > 0 ? Math.round((g / t) * 100) / 100 : null
  }, [grano, tasa])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Repeat className="w-4 h-4" /> Nuevo canje
        </Button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border max-h-[88vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo canje de grano por alimento</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Fecha</Label>
              <Input name="fecha" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Proveedor de balanceado</Label>
              <Input name="proveedor" placeholder="Ej: Molino X" className="border-border" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Origen del grano</Label>
              <select name="entorno_origen_id" className="w-full text-sm rounded border border-border bg-card px-3 py-2 focus:outline-none">
                <option value="">— Entorno —</option>
                {entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Destino del balanceado</Label>
              <select name="entorno_destino_id" className="w-full text-sm rounded border border-border bg-card px-3 py-2 focus:outline-none">
                <option value="">— Entorno —</option>
                {entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>
          </div>

          {/* Grano entregado */}
          <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
            <p className="text-xs font-semibold text-warning">Grano entregado</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Grano</Label>
                <Input name="grano" defaultValue="Maíz" className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Cantidad</Label>
                <Input name="grano_cantidad" inputMode="decimal" value={grano} onChange={(e) => setGrano(e.target.value)} placeholder="20" className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Unidad</Label>
                <select name="grano_unidad" defaultValue="ton" className="w-full text-sm rounded border border-border bg-card px-2 py-2 focus:outline-none">
                  <option value="ton">ton</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Valor USD / unidad</Label>
                <Input name="grano_valor_unit_usd" inputMode="decimal" placeholder="1000" className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Valor ARS / unidad</Label>
                <Input name="grano_valor_unit_ars" inputMode="decimal" placeholder="1200000" className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Producto stock (opt.)</Label>
                <select name="grano_producto_id" className="w-full text-sm rounded border border-border bg-card px-2 py-2 focus:outline-none">
                  <option value="">—</option>
                  {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Conversión + balanceado */}
          <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-success">Balanceado recibido</p>
              <div className="flex items-center gap-1 text-label text-muted-foreground">
                Tasa
                <Input name="tasa_conversion" inputMode="decimal" value={tasa} onChange={(e) => setTasa(e.target.value)} className="w-14 h-7 border-border text-center" />
                : 1
              </div>
            </div>
            {sugerido != null && (
              <p className="text-label text-muted-foreground">A esa tasa serían ≈ <span className="font-medium text-success">{NUM.format(sugerido)}</span> de balanceado.{" "}
                <button type="button" className="text-primary hover:underline" onClick={() => setAlimento(String(sugerido))}>usar</button>
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Tipo</Label>
                <Input name="alimento_tipo" list="tipos-alimento" required placeholder="Iniciador" className="border-border" />
                <datalist id="tipos-alimento">{TIPOS_ALIMENTO.map((t) => <option key={t} value={t} />)}</datalist>
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Cantidad</Label>
                <Input name="alimento_cantidad" inputMode="decimal" value={alimento} onChange={(e) => setAlimento(e.target.value)} placeholder={sugerido != null ? String(sugerido) : "6.6"} className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-label text-muted-foreground">Unidad</Label>
                <select name="alimento_unidad" defaultValue="ton" className="w-full text-sm rounded border border-border bg-card px-2 py-2 focus:outline-none">
                  <option value="ton">ton</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-label text-muted-foreground">Producto stock destino (opt.)</Label>
              <select name="alimento_producto_id" className="w-full text-sm rounded border border-border bg-card px-2 py-2 focus:outline-none">
                <option value="">— No reflejar en stock —</option>
                {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Observaciones</Label>
            <Input name="observaciones" placeholder="Opcional" className="border-border" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white gap-2">
              <Plus className="w-4 h-4" /> {pending ? "Guardando..." : "Registrar canje"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
