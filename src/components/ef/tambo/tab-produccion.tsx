"use client"

import { useState, useTransition, useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarProduccion, eliminarTamboProduccion, editarTamboProduccion } from "@/lib/actions/tambo"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { InlineDistribucionForm } from "@/components/ef/inline-distribucion-form"
import { Pencil, Trash2, ChevronRight, X } from "lucide-react"
import { editarDistribucion, eliminarDistribucion, agregarDistribucion } from "@/lib/actions/distribuciones"
import type { TamboProduccion } from "@/lib/queries/tambo"
import type { Distribucion } from "@/lib/queries/distribuciones"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const DESTINO_STYLE: Record<string, string> = {
  comedor:     "bg-success-muted text-success",
  kiosco:      "bg-info-muted text-info",
  cooperadora: "bg-success-muted text-success",
  stock:       "bg-muted text-muted-foreground",
  entorno:     "bg-info-muted text-info",
  descarte:    "bg-danger-muted text-danger",
  otro:        "bg-muted text-muted-foreground",
}

const ENTORNO_PREFIX = "__entorno__"

const TURNO_STYLE: Record<string, string> = {
  mañana: "bg-warning-muted text-warning",
  tarde:  "bg-info-muted text-info",
  total:  "bg-muted text-muted-foreground",
}

const DESTINO_LABEL: Record<string, string> = {
  consumo:   "Consumo",
  venta:     "Venta",
  industria: "Industria",
}

interface Props {
  produccion: TamboProduccion[]
  entornoId: string
  cicloId: string
  vacasOrdeño: number
  clientes: { id: string; nombre: string }[]
  distribuciones?: Distribucion[]
  entornos?: { id: string; nombre: string }[]
}

function NuevoRegistroDialog({ entornoId, cicloId, clientes, entornos }: { entornoId: string; cicloId: string; clientes: { id: string; nombre: string }[]; entornos: { id: string; nombre: string }[] }) {
  const [result, action, pending] = useActionState(registrarProduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Ordeña registrada")
  const [litros, setLitros] = useState(0)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar ordeña
        </button>
      } />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro de producción láctea</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <ProduccionFormFields showDestino={false} onLitrosChange={setLitros} />
          {(clientes.length > 0 || entornos.length > 0) && <InlineDistribucionForm clientes={clientes} entornos={entornos} unidad="L" totalUnidades={litros || undefined} />}
          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ProduccionFormFields({ p, showDestino = true, onLitrosChange }: {
  p?: TamboProduccion
  showDestino?: boolean
  onLitrosChange?: (v: number) => void
}) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Fecha</label>
          <input type="date" name="fecha" defaultValue={p?.fecha ?? new Date().toISOString().split("T")[0]}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Turno</label>
          <select name="turno" defaultValue={p?.turno ?? "mañana"}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
            <option value="mañana">Mañana</option>
            <option value="tarde">Tarde</option>
            <option value="total">Total del día</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Litros <span className="text-red-500">*</span></label>
          <input type="number" name="litros" step="0.1" min={0} required placeholder="0.0"
            defaultValue={p?.litros ?? ""}
            onChange={(e) => onLitrosChange?.(Number(e.target.value))}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Vacas en ordeño</label>
          <input type="number" name="vacas_en_ordeño" min={0} placeholder="0"
            defaultValue={p?.vacas_en_ordeño ?? ""}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
      </div>
      {showDestino && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Destino</label>
            <select name="destino" defaultValue={p?.destino ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Sin especificar —</option>
              <option value="consumo">Consumo interno</option>
              <option value="venta">Venta</option>
              <option value="industria">Industria</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Precio ($/litro)</label>
            <input type="number" name="precio_litro" step="0.0001" min={0} placeholder="0.00"
              defaultValue={p?.precio_litro ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
        </div>
      )}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Observaciones</label>
        <input name="observaciones" placeholder="Opcional" defaultValue={p?.observaciones ?? ""}
          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
      </div>
    </>
  )
}

function ProduccionRow({ p, entornoId, destinos, clientes, entornos }: { p: TamboProduccion; entornoId: string; destinos: Distribucion[]; clientes: { id: string; nombre: string }[]; entornos: { id: string; nombre: string }[] }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarTamboProduccion, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Ordeña actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("produccion_id", p.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarTamboProduccion(fd); router.refresh() })
  }

  const lPorVaca = p.vacas_en_ordeño && p.vacas_en_ordeño > 0 ? p.litros / p.vacas_en_ordeño : null
  const monto = p.precio_litro ? p.litros * p.precio_litro : null
  const tieneDestinos = destinos.length > 0

  return (
    <>
    <TableRow
      className={`hover:bg-background ${tieneDestinos ? "cursor-pointer" : ""}`}
      onClick={tieneDestinos ? () => setExpanded((v) => !v) : undefined}
    >
      <TableCell className="text-xs font-mono text-foreground">
        <span className="inline-flex items-center gap-1">
          {tieneDestinos && (
            <ChevronRight className={`w-3 h-3 text-muted-foreground transition-transform ${expanded ? "rotate-90" : ""}`} />
          )}
          {new Date(p.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
        </span>
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize ${TURNO_STYLE[p.turno] ?? "bg-muted text-muted-foreground"}`}>
          {p.turno}
        </span>
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {p.litros.toLocaleString("es-AR", { maximumFractionDigits: 1 })} L
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-muted-foreground hidden sm:table-cell">
        {lPorVaca != null ? `${lPorVaca.toLocaleString("es-AR", { maximumFractionDigits: 1 })} L` : "—"}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {tieneDestinos ? (
          <span className="inline-flex flex-wrap gap-1">
            {destinos.slice(0, 3).map((d) => (
              <span key={d.id} className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${DESTINO_STYLE[d.destino_tipo] ?? DESTINO_STYLE.otro}`}>
                {d.destino_label}
              </span>
            ))}
            {destinos.length > 3 && <span className="text-[10px] text-muted-foreground">+{destinos.length - 3}</span>}
          </span>
        ) : p.destino ? (DESTINO_LABEL[p.destino] ?? p.destino) : "—"}
        {p.observaciones && <p className="text-muted-foreground">{p.observaciones}</p>}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success hidden md:table-cell">
        {monto != null ? ARS.format(monto) : "—"}
      </TableCell>
      <TableCell className="w-20 text-right" onClick={(e) => e.stopPropagation()}>
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
            <span className="text-label text-red-700">¿Eliminar?</span>
            <button onClick={handleDelete} disabled={delPending}
              className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
              {delPending ? "…" : "Sí"}
            </button>
            <button onClick={() => setConfirmDelete(false)}
              className="text-label text-muted-foreground hover:text-foreground ml-0.5">No</button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-0.5">
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger render={
                <button type="button" className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-success-muted transition-colors" title="Editar">
                  <Pencil className="w-3 h-3" />
                </button>
              } />
              <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-foreground">Editar ordeña</DialogTitle>
                </DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="produccion_id" value={p.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <ProduccionFormFields p={p} />
                  {editResult?.error && (
                    <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{editResult.error}</p>
                  )}
                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={editPending}
                      className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
                      {editPending ? "Guardando…" : "Guardar cambios"}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            <button type="button" onClick={() => setConfirmDelete(true)}
              className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </TableCell>
    </TableRow>
    {expanded && tieneDestinos && (
      <TableRow className="bg-card hover:bg-card">
        <TableCell colSpan={7} className="py-2">
          <div className="pl-5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Destinos de la ordeña</p>
            <div className="flex flex-col gap-1">
              {destinos.map((d) => (
                <DestinoRow key={d.id} d={d} entornoId={entornoId} clientes={clientes} entornos={entornos} />
              ))}
            </div>
          </div>
        </TableCell>
      </TableRow>
    )}
    </>
  )
}

/** Devuelve el valor del selector de destino a partir de los flags de la salida. */
function destinoSelectValue(d: Distribucion): string {
  if (d.es_descarte) return "__descarte__"
  if (d.entorno_destino_id) return `${ENTORNO_PREFIX}${d.entorno_destino_id}`
  if (d.es_comedor) return "__comedor__"
  if (d.destino_especial === "kiosco") return "__kiosco__"
  if (d.destino_especial === "cooperadora") return "__cooperadora__"
  if (d.destino_especial === "proyecto") return "__proyecto__"
  if (d.cliente_id) return d.cliente_id
  return "__stock__"
}

/** Una salida en el desplegable: se puede editar (destino + cantidad) o borrar. */
function DestinoRow({ d, entornoId, clientes, entornos }: { d: Distribucion; entornoId: string; clientes: { id: string; nombre: string }[]; entornos: { id: string; nombre: string }[] }) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)
  const [result, action, pending] = useActionState(editarDistribucion, null)
  const [delPending, startDel] = useTransition()
  const total = d.precio_unitario ? d.cantidad * d.precio_unitario : null

  const wasPending = useRef(false)
  useEffect(() => {
    if (pending) { wasPending.current = true; return }
    if (!wasPending.current) return
    wasPending.current = false
    if (!result?.error) { setEditando(false); router.refresh() }
  }, [pending, result, router])

  function borrar() {
    const fd = new FormData()
    fd.set("distribucion_id", d.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarDistribucion(fd); router.refresh() })
  }

  if (editando) {
    return (
      <form action={action} className="flex items-center gap-1.5 bg-card rounded-lg px-2 py-1.5">
        <input type="hidden" name="distribucion_id" value={d.id} />
        <input type="hidden" name="entorno_id" value={entornoId} />
        <select name="destino" defaultValue={destinoSelectValue(d)}
          className="rounded border border-border bg-card px-1.5 py-1 text-xs">
          <optgroup label="Consumo interno">
            <option value="__comedor__">Comedor</option>
            <option value="__kiosco__">Kiosco</option>
            <option value="__cooperadora__">Cooperadora</option>
            <option value="__proyecto__">Proyecto</option>
            <option value="__stock__">A stock</option>
          </optgroup>
          {entornos.length > 0 && (
            <optgroup label="Otro entorno">
              {entornos.map((e) => <option key={e.id} value={`${ENTORNO_PREFIX}${e.id}`}>{e.nombre}</option>)}
            </optgroup>
          )}
          <optgroup label="Venta / Distribución">
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </optgroup>
          <option value="__descarte__">Descarte</option>
        </select>
        <input type="number" name="cantidad" min={0} step="0.1" defaultValue={d.cantidad}
          className="rounded border border-border bg-card px-1.5 py-1 text-xs w-16" />
        <input type="number" name="precio_unitario" min={0} step="0.01" defaultValue={d.precio_unitario ?? ""} placeholder="$/u"
          className="rounded border border-border bg-card px-1.5 py-1 text-xs w-16" />
        <button type="submit" disabled={pending} className="text-label font-semibold text-success disabled:opacity-50">{pending ? "…" : "OK"}</button>
        <button type="button" onClick={() => setEditando(false)} className="text-muted-foreground"><X className="w-3.5 h-3.5" /></button>
      </form>
    )
  }

  return (
    <div className="flex items-center gap-2 text-xs group/destino">
      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${DESTINO_STYLE[d.destino_tipo] ?? DESTINO_STYLE.otro}`}>
        {d.destino_label}
      </span>
      <span className="font-mono font-semibold text-foreground">
        {d.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 1 })} {d.unidad}
      </span>
      {total != null && <span className="text-success font-mono">{ARS.format(total)}</span>}
      <button type="button" onClick={() => setEditando(true)} title="Editar destino"
        className="p-0.5 rounded text-muted-foreground hover:text-primary hover:bg-success-muted"><Pencil className="w-3 h-3" /></button>
      <button type="button" onClick={borrar} disabled={delPending} title="Eliminar"
        className="p-0.5 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 className="w-3 h-3" /></button>
    </div>
  )
}

export function TabProduccion({ produccion, entornoId, cicloId, vacasOrdeño, clientes, distribuciones = [], entornos = [] }: Props) {
  // Destinos por fecha: las salidas de leche se vinculan a la ordeña por fecha
  // (no hay FK producción↔distribución; con turnos mañana/tarde se muestran juntos).
  const destinosPorFecha = new Map<string, Distribucion[]>()
  for (const d of distribuciones) {
    if (!/leche/i.test(d.producto)) continue
    const list = destinosPorFecha.get(d.fecha) ?? []
    list.push(d)
    destinosPorFecha.set(d.fecha, list)
  }
  const totalLitros = produccion.reduce((s, p) => s + p.litros, 0)
  const diasConDatos = new Set(produccion.map((p) => p.fecha)).size
  const promDiario = diasConDatos > 0 ? totalLitros / diasConDatos : 0

  const conVacas = produccion.filter((p) => p.vacas_en_ordeño && p.vacas_en_ordeño > 0)
  const promPorVaca = conVacas.length > 0
    ? conVacas.reduce((s, p) => s + p.litros / p.vacas_en_ordeño!, 0) / conVacas.length
    : vacasOrdeño > 0 && promDiario > 0 ? promDiario / vacasOrdeño : 0

  const totalMonto = produccion.reduce((s, p) => {
    if (p.precio_litro) return s + p.litros * p.precio_litro
    return s
  }, 0)

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">
            {totalLitros.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-muted-foreground mt-1">litros totales</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">
            {promDiario.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-muted-foreground mt-1">litros/día promedio</p>
        </div>
        <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-success">
            {promPorVaca > 0 ? promPorVaca.toLocaleString("es-AR", { maximumFractionDigits: 1 }) : "—"}
          </p>
          <p className="text-xs text-success mt-1">litros/vaca/día</p>
        </div>
        {totalMonto > 0 ? (
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-2xl font-mono font-semibold text-success">{ARS.format(totalMonto)}</p>
            <p className="text-xs text-muted-foreground mt-1">monto total</p>
          </div>
        ) : (
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-3xl font-mono font-semibold text-foreground">{diasConDatos}</p>
            <p className="text-xs text-muted-foreground mt-1">días registrados</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{produccion.length} registro{produccion.length !== 1 ? "s" : ""}</p>
        <NuevoRegistroDialog entornoId={entornoId} cicloId={cicloId} clientes={clientes} entornos={entornos} />
      </div>

      {produccion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🥛</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros de producción</h3>
          <p className="text-xs text-muted-foreground">Registrá la producción diaria de leche por turno.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Turno</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Litros</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">L/vaca</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Monto</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {produccion.map((p) => (
                <ProduccionRow key={p.id} p={p} entornoId={entornoId} destinos={destinosPorFecha.get(p.fecha) ?? []} clientes={clientes} entornos={entornos} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
