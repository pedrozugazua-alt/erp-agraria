"use client"

import { useEffect, useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarPosturaProduccion, eliminarPosturaProduccion } from "@/lib/actions/postura"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { InlineDistribucionForm } from "@/components/ef/inline-distribucion-form"
import { SaldoHuevosBanner, type SaldoInfo } from "@/components/ef/postura/saldo-huevos-banner"
import { getSaldoHuevosEntorno, getUltimoPrecioHuevo, existePosturaEnFecha } from "@/lib/actions/ef-compartido"
import { Trash2, ChevronRight } from "lucide-react"
import type { PosturaProduccion } from "@/lib/queries/postura"
import type { Distribucion } from "@/lib/queries/distribuciones"
import { fechaLocal } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const DESTINO_STYLE: Record<string, string> = {
  comedor:     "bg-success-muted text-success",
  kiosco:      "bg-info-muted text-info",
  cooperadora: "bg-success-muted text-success",
  stock:       "bg-muted text-muted-foreground",
  entorno:     "bg-info-muted text-info",
  descarte:    "bg-danger-muted text-danger",
  ajuste:      "bg-muted text-muted-foreground italic",
  otro:        "bg-muted text-muted-foreground",
}

const EMBALAJE_HUEVOS: Record<string, number> = { huevo: 1, media_docena: 6, docena: 12, maple: 30 }

function NuevoRegistroDialog({ entornoId, cicloId, gallinasActivas, clientes, entornos }: {
  entornoId: string
  cicloId: string
  gallinasActivas: number
  clientes: { id: string; nombre: string }[]
  entornos: { id: string; nombre: string }[]
}) {
  const [result, action, pending] = useActionState(registrarPosturaProduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Postura registrada")
  const [precioEmbalaje, setPrecioEmbalaje] = useState<string>("maple")
  const [precioInput, setPrecioInput] = useState<string>("")
  const [huevos, setHuevos] = useState(0)
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0])
  const [saldo, setSaldo] = useState<SaldoInfo | null>(null)
  const [salida, setSalida] = useState(0)
  const [yaCargada, setYaCargada] = useState(false)

  // Al abrir, arrancar de cero: si no, quedan los valores de la carga anterior.
  useEffect(() => {
    if (!open) return
    setHuevos(0)
    setSalida(0)
    setSaldo(null)
    setFecha(new Date().toISOString().split("T")[0])
    // El precio casi no cambia de un día al otro: se prellena con el último.
    setPrecioEmbalaje("maple")
    getUltimoPrecioHuevo(entornoId).then((p) =>
      setPrecioInput(p ? String(Math.round(p * 30)) : ""))
  }, [open, entornoId])

  useEffect(() => {
    if (!open || !fecha) return
    const d = new Date(fecha + "T12:00:00Z")
    d.setUTCDate(d.getUTCDate() - 1)
    getSaldoHuevosEntorno(entornoId, d.toISOString().split("T")[0]).then(setSaldo)
    existePosturaEnFecha(entornoId, fecha).then(setYaCargada)
  }, [open, fecha, entornoId])
  const precioHuevo = precioInput ? (Number(precioInput) / EMBALAJE_HUEVOS[precioEmbalaje]).toFixed(6) : ""

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar postura
        </button>
      } />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro diario de postura</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" value={fecha} max={new Date().toISOString().split("T")[0]}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              {yaCargada && (
                <p className="text-[11px] text-amber-700">Ese día ya está cargado. Editalo desde la tabla en vez de cargarlo otra vez.</p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Huevos recolectados <span className="text-red-500">*</span></label>
              <input type="number" name="huevos_totales" required min={0} placeholder="0"
                onChange={(e) => setHuevos(Number(e.target.value))}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Gallinas en postura</label>
              <input type="number" name="gallinas_activas" min={1}
                defaultValue={gallinasActivas > 0 ? gallinasActivas : undefined}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Precio</label>
            <input type="hidden" name="precio_unidad" value={precioHuevo} />
            <div className="flex gap-2">
              <input
                type="number" step="0.01" min={0} placeholder="0.00" value={precioInput}
                onChange={(e) => setPrecioInput(e.target.value)}
                className="flex-1 rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
              <select value={precioEmbalaje} onChange={(e) => setPrecioEmbalaje(e.target.value)}
                className="rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="huevo">$/huevo</option>
                <option value="media_docena">$/½ doc.</option>
                <option value="docena">$/docena</option>
                <option value="maple">$/maple</option>
              </select>
            </div>
            {precioHuevo && precioEmbalaje !== "huevo" && (
              <p className="text-[10px] text-muted-foreground">
                = ${Number(precioHuevo).toFixed(4)} por huevo
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <SaldoHuevosBanner saldo={saldo} huevosHoy={huevos} entregados={salida} />
          <InlineDistribucionForm key={formKey} clientes={clientes} entornos={entornos} unidad="huevos" modoHuevos
            // Se reparte lo DISPONIBLE (lo que venía de antes + lo recolectado hoy),
            // no solo lo de hoy: si no, "Restan" ignoraba el saldo del gallinero.
            totalUnidades={(saldo?.saldo ?? 0) + huevos || undefined} onSalidaChange={setSalida} />

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending || yaCargada}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : yaCargada ? "Ese día ya está cargado" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  produccion: PosturaProduccion[]
  entornoId: string
  cicloId: string
  gallinasActivas: number
  clientes: { id: string; nombre: string }[]
  distribuciones?: Distribucion[]
  entornos?: { id: string; nombre: string }[]
}

function PosturaProduccionRow({ p, gallinasActivas, entornoId, destinos }: {
  p: PosturaProduccion; gallinasActivas: number; entornoId: string; destinos: Distribucion[]
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()

  const pct = p.gallinas_activas && p.gallinas_activas > 0
    ? (p.huevos_totales / p.gallinas_activas) * 100
    : gallinasActivas > 0 ? (p.huevos_totales / gallinasActivas) * 100 : null
  const monto = p.precio_unidad ? p.huevos_totales * p.precio_unidad : null
  const tieneDestinos = destinos.length > 0

  function handleDelete() {
    const fd = new FormData()
    fd.set("produccion_id", p.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarPosturaProduccion(fd); router.refresh() })
  }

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
          {fechaLocal(p.fecha).toLocaleDateString("es-AR")}
        </span>
      </TableCell>
      <TableCell className="text-sm font-mono font-semibold text-right text-foreground">
        {p.huevos_totales.toLocaleString("es-AR")}
      </TableCell>
      <TableCell className="text-center hidden sm:table-cell">
        {pct != null ? (
          <span className={`text-xs font-mono font-semibold ${pct >= 85 ? "text-success" : pct >= 70 ? "text-amber-600" : "text-red-600"}`}>
            {pct.toFixed(1)}%
          </span>
        ) : "—"}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
        {p.observaciones || "—"}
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
        ) : "—"}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-success hidden lg:table-cell">
        {monto != null ? ARS.format(monto) : "—"}
      </TableCell>
      <TableCell className="w-16 text-right" onClick={(e) => e.stopPropagation()}>
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
            <span className="text-label text-red-700">¿Eliminar?</span>
            <button onClick={handleDelete} disabled={delPending}
              className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
              {delPending ? "…" : "Sí"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-label text-muted-foreground hover:text-foreground ml-0.5">No</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </TableCell>
    </TableRow>
    {expanded && tieneDestinos && (
      <TableRow className="bg-card hover:bg-card">
        <TableCell colSpan={7} className="py-2">
          <div className="pl-5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Destinos de la postura</p>
            <div className="flex flex-col gap-1">
              {destinos.map((d) => {
                const total = d.precio_unitario ? d.cantidad * d.precio_unitario : null
                return (
                  <div key={d.id} className="flex items-center gap-2 text-xs">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${DESTINO_STYLE[d.destino_tipo] ?? DESTINO_STYLE.otro}`}>
                      {d.destino_label}
                    </span>
                    <span className="font-mono font-semibold text-foreground">
                      {d.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 0 })} {d.unidad}
                    </span>
                    {total != null && <span className="text-success font-mono">{ARS.format(total)}</span>}
                  </div>
                )
              })}
            </div>
          </div>
        </TableCell>
      </TableRow>
    )}
    </>
  )
}

export function TabPosturaProduccion({ produccion, entornoId, cicloId, gallinasActivas, clientes, distribuciones = [], entornos = [] }: Props) {
  // Destinos por fecha: las salidas de huevos se vinculan a la postura por fecha
  // (no hay FK producción↔distribución).
  const destinosPorFecha = new Map<string, Distribucion[]>()
  for (const d of distribuciones) {
    if (!/huevo/i.test(d.producto)) continue
    const list = destinosPorFecha.get(d.fecha) ?? []
    list.push(d)
    destinosPorFecha.set(d.fecha, list)
  }
  const totalHuevos  = produccion.reduce((s, p) => s + p.huevos_totales, 0)
  const diasConDatos = produccion.length
  const promDiario   = diasConDatos > 0 ? totalHuevos / diasConDatos : 0

  const conGallinas  = produccion.filter((p) => p.gallinas_activas && p.gallinas_activas > 0)
  const promPostura  = conGallinas.length > 0
    ? conGallinas.reduce((s, p) => s + (p.huevos_totales / p.gallinas_activas!) * 100, 0) / conGallinas.length
    : gallinasActivas > 0 && promDiario > 0
      ? (promDiario / gallinasActivas) * 100
      : 0

  const totalMonto = produccion.reduce((s, p) => {
    if (p.precio_unidad) return s + p.huevos_totales * p.precio_unidad
    return s
  }, 0)

  // Saldo en mano: lo recolectado menos lo que salió del gallinero.
  // Las líneas "a stock" no son salidas — los huevos se quedan acá.
  const entregado = distribuciones
    .filter((d) => /huevo/i.test(d.producto) && !d.es_stock)
    .reduce((s, d) => s + d.cantidad, 0)
  const saldo = totalHuevos - entregado
  const saldoMaples = Math.floor(Math.max(saldo, 0) / 30)
  const saldoSueltos = Math.max(saldo, 0) % 30

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">
            {totalHuevos.toLocaleString("es-AR")}
          </p>
          <p className="text-xs text-muted-foreground mt-1">huevos totales</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">
            {promDiario.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-muted-foreground mt-1">huevos/día prom.</p>
        </div>
        <div className={`rounded-xl border p-4 text-center ${promPostura >= 85 ? "bg-success-muted border-border" : promPostura >= 70 ? "bg-warning-muted border-[#f0d890]" : "bg-card border-border"}`}>
          <p className={`text-3xl font-mono font-semibold ${promPostura >= 85 ? "text-success" : promPostura >= 70 ? "text-amber-600" : "text-foreground"}`}>
            {promPostura > 0 ? `${promPostura.toFixed(1)}%` : "—"}
          </p>
          <p className={`text-xs mt-1 ${promPostura >= 85 ? "text-success" : "text-muted-foreground"}`}>% postura</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-3xl font-mono font-semibold text-foreground">
            {saldoMaples}<span className="text-lg text-muted-foreground"> + {saldoSueltos}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            en stock <span className="text-muted-foreground">({saldo.toLocaleString("es-AR")} huevos)</span>
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {produccion.length} registro{produccion.length !== 1 ? "s" : ""}
          {totalMonto > 0 && <span className="text-success font-medium ml-2">{ARS.format(totalMonto)}</span>}
        </p>
        <NuevoRegistroDialog entornoId={entornoId} cicloId={cicloId} gallinasActivas={gallinasActivas} clientes={clientes} entornos={entornos} />
      </div>

      {produccion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🥚</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin registros de postura</h3>
          <p className="text-xs text-muted-foreground">Registrá la recolección diaria de huevos del plantel.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Huevos</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-center hidden sm:table-cell">% Postura</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Observaciones</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Destino</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden lg:table-cell">Monto</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {produccion.map((p) => (
                <PosturaProduccionRow key={p.id} p={p} gallinasActivas={gallinasActivas} entornoId={entornoId} destinos={destinosPorFecha.get(p.fecha) ?? []} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
