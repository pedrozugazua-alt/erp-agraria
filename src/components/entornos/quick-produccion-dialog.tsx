"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Zap } from "lucide-react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { InlineDistribucionForm } from "@/components/ef/inline-distribucion-form"
import { SaldoHuevosBanner, type SaldoInfo } from "@/components/ef/postura/saldo-huevos-banner"
import { registrarProduccion } from "@/lib/actions/tambo"
import { registrarPosturaProduccion } from "@/lib/actions/postura"
import { registrarBaja, getLotesActivosParrillero } from "@/lib/actions/parrillero"
import { registrarReproduccion, getMadresActivas, getPadresActivos } from "@/lib/actions/porcinos"
import { registrarCosecha, getCultivosActivosHuerta } from "@/lib/actions/huerta"
import { registrarRevision, getColmenasEntorno } from "@/lib/actions/apicola"
import { registrarLaborAgricola } from "@/lib/actions/agricola"
import { getCicloActivoId, getClientesActivos, getEntornosDestino, getGallinasActivas, getSaldoHuevosEntorno, getUltimoPrecioHuevo, existePosturaEnFecha } from "@/lib/actions/ef-compartido"

const TODAY = new Date().toISOString().slice(0, 10)

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

function triggerBtn(label: string, variant: "card" | "row" = "card", accent?: string) {
  if (variant === "row") {
    return (
      <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary rounded-lg transition-colors">
        <Zap className="w-3 h-3" />
        {label}
      </button>
    )
  }
  return (
    <button
      className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
      style={{ background: accent ?? "#16803c" }}
    >
      <Zap className="w-3.5 h-3.5" />
      {label}
    </button>
  )
}

/* ── Tambo ─────────────────────────────────────────────── */
function TamboDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarProduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Ordeño registrado")
  const [cicloId, setCicloId] = useState<string | null>(null)
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([])
  const [entornos, setEntornos] = useState<{ id: string; nombre: string }[]>([])
  const [litros, setLitros] = useState(0)

  useEffect(() => {
    if (!open) return
    if (!cicloId) getCicloActivoId().then(setCicloId)
    if (clientes.length === 0) getClientesActivos().then(setClientes)
    if (entornos.length === 0) getEntornosDestino(entornoId).then(setEntornos)
  }, [open, cicloId, clientes.length, entornos.length, entornoId])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar ordeño", variant, accent)} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Registrar ordeño</DialogTitle></DialogHeader>
        {!cicloId && open && (
          <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mt-2">
            No hay ciclo lectivo activo. Configurá uno en Configuración antes de registrar producción.
          </p>
        )}
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId ?? ""} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 col-span-2">
              <Label htmlFor="t-litros" className="text-xs">Litros *</Label>
              <Input id="t-litros" name="litros" type="number" min="0" step="0.1" placeholder="0" required className="h-9"
                onChange={(e) => setLitros(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Turno</Label>
              <Select name="turno" defaultValue="mañana">
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mañana">Mañana</SelectItem>
                  <SelectItem value="tarde">Tarde</SelectItem>
                  <SelectItem value="total">Total</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="t-vacas" className="text-xs">Vacas en ordeño</Label>
              <Input id="t-vacas" name="vacas_en_ordeño" type="number" min="0" placeholder="—" className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-fecha" className="text-xs">Fecha</Label>
              <Input id="t-fecha" name="fecha" type="date" defaultValue={TODAY} className="h-9" />
            </div>
          </div>
          <InlineDistribucionForm clientes={clientes} entornos={entornos} unidad="L" totalUnidades={litros || undefined} />
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          <Button type="submit" disabled={pending || !cicloId} size="sm" className="w-full">
            {pending ? "Guardando..." : "Guardar ordeño"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Postura ────────────────────────────────────────────── */
const EMBALAJE_HUEVOS: Record<string, number> = { huevo: 1, media_docena: 6, docena: 12, maple: 30 }

function PosturaDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarPosturaProduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Postura registrada")
  const [cicloId, setCicloId] = useState<string | null>(null)
  const [clientes, setClientes] = useState<{ id: string; nombre: string }[]>([])
  const [entornos, setEntornos] = useState<{ id: string; nombre: string }[]>([])
  const [gallinas, setGallinas] = useState<number | null>(null)
  const [huevos, setHuevos] = useState(0)
  const [precioEmbalaje, setPrecioEmbalaje] = useState("maple")
  const [precioInput, setPrecioInput] = useState("")
  const [fecha, setFecha] = useState(TODAY)
  const [saldo, setSaldo] = useState<SaldoInfo | null>(null)
  const [salida, setSalida] = useState(0)
  const [yaCargada, setYaCargada] = useState(false)
  const precioHuevo = precioInput ? (Number(precioInput) / EMBALAJE_HUEVOS[precioEmbalaje]).toFixed(6) : ""

  useEffect(() => {
    if (!open) return
    if (!cicloId) getCicloActivoId().then(setCicloId)
    if (clientes.length === 0) getClientesActivos().then(setClientes)
    if (entornos.length === 0) getEntornosDestino(entornoId).then(setEntornos)
    if (gallinas === null) getGallinasActivas(entornoId).then(setGallinas)
  }, [open, cicloId, clientes.length, entornos.length, gallinas, entornoId])

  // Al abrir, arrancar de cero: si no, quedan los valores de la carga anterior.
  useEffect(() => {
    if (!open) return
    setHuevos(0)
    setSalida(0)
    setSaldo(null)
    setFecha(TODAY)
    // El precio casi no cambia de un día al otro: se prellena con el último.
    setPrecioEmbalaje("maple")
    getUltimoPrecioHuevo(entornoId).then((p) =>
      setPrecioInput(p ? String(Math.round(p * 30)) : ""))
  }, [open, entornoId])

  // El saldo previo es el que viene de ANTES de la fecha que se está cargando.
  useEffect(() => {
    if (!open || !fecha) return
    const d = new Date(fecha + "T12:00:00Z")
    d.setUTCDate(d.getUTCDate() - 1)
    getSaldoHuevosEntorno(entornoId, d.toISOString().split("T")[0]).then(setSaldo)
    existePosturaEnFecha(entornoId, fecha).then(setYaCargada)
  }, [open, fecha, entornoId])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar postura", variant, accent)} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Registro diario de postura</DialogTitle></DialogHeader>
        {!cicloId && open && (
          <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mt-2">
            No hay ciclo lectivo activo. Configurá uno en Configuración antes de registrar producción.
          </p>
        )}
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId ?? ""} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-fecha" className="text-xs">Fecha</Label>
              <Input id="p-fecha" name="fecha" type="date" value={fecha} max={TODAY}
                onChange={(e) => setFecha(e.target.value)} className="h-9" />
              {yaCargada && (
                <p className="text-[11px] text-amber-700">Ese día ya está cargado.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-total" className="text-xs">Huevos recolectados *</Label>
              <Input id="p-total" name="huevos_totales" type="number" min="0" placeholder="0" required className="h-9"
                onChange={(e) => setHuevos(Number(e.target.value))} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-gallinas" className="text-xs">Gallinas en postura</Label>
              <Input id="p-gallinas" name="gallinas_activas" type="number" min="0" placeholder="—" className="h-9"
                key={`g-${gallinas ?? "x"}`} defaultValue={gallinas && gallinas > 0 ? gallinas : undefined} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Precio</Label>
            <input type="hidden" name="precio_unidad" value={precioHuevo} />
            <div className="flex gap-2">
              <Input type="number" step="0.01" min="0" placeholder="0.00" value={precioInput}
                onChange={(e) => setPrecioInput(e.target.value)} className="h-9 flex-1" />
              <select value={precioEmbalaje} onChange={(e) => setPrecioEmbalaje(e.target.value)}
                className="rounded border border-border bg-card px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 h-9">
                <option value="huevo">$/huevo</option>
                <option value="media_docena">$/½ doc.</option>
                <option value="docena">$/docena</option>
                <option value="maple">$/maple</option>
              </select>
            </div>
            {precioHuevo && precioEmbalaje !== "huevo" && (
              <p className="text-[10px] text-muted-foreground">= ${Number(precioHuevo).toFixed(4)} por huevo</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-obs" className="text-xs">Observaciones</Label>
            <Input id="p-obs" name="observaciones" placeholder="Opcional" className="h-9" />
          </div>

          <SaldoHuevosBanner saldo={saldo} huevosHoy={huevos} entregados={salida} />
          <InlineDistribucionForm key={formKey} clientes={clientes} entornos={entornos} unidad="huevos" modoHuevos
            totalUnidades={huevos || undefined} onSalidaChange={setSalida} />
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          <Button type="submit" disabled={pending || !cicloId || yaCargada} size="sm" className="w-full">
            {pending ? "Guardando..." : yaCargada ? "Ese día ya está cargado" : "Registrar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Parrillero ─────────────────────────────────────────── */
function ParrilleroDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarBaja, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Baja registrada")
  const [lotes, setLotes] = useState<{ id: string; nombre: string }[]>([])

  useEffect(() => {
    if (open && lotes.length === 0) {
      getLotesActivosParrillero(entornoId).then(setLotes)
    }
  }, [open, entornoId, lotes.length])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar mortandad", variant, accent)} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Mortandad diaria</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {lotes.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No hay lotes activos. Creá un lote desde el detalle del entorno.</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Lote *</Label>
                <Select name="lote_id" required>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar lote" /></SelectTrigger>
                  <SelectContent>
                    {lotes.map((l) => (
                      <SelectItem key={l.id} value={l.id} label={l.nombre}>{l.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pr-cant" className="text-xs">Cantidad *</Label>
                  <Input id="pr-cant" name="cantidad" type="number" min="1" placeholder="0" required className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pr-fecha" className="text-xs">Fecha</Label>
                  <Input id="pr-fecha" name="fecha" type="date" defaultValue={TODAY} className="h-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pr-causa" className="text-xs">Causa</Label>
                <Input id="pr-causa" name="causa" placeholder="Ej. enfermedad, accidente…" className="h-9" />
              </div>
            </>
          )}
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          {lotes.length > 0 && (
            <Button type="submit" disabled={pending} size="sm" className="w-full">
              {pending ? "Guardando..." : "Guardar baja"}
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Porcinos ───────────────────────────────────────────── */
function PorcinosServicioDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Servicio registrado")
  const [cicloId, setCicloId] = useState<string | null>(null)
  const [madres, setMadres] = useState<{ id: string; caravana: string; nombre: string | null }[]>([])
  const [padres, setPadres] = useState<{ id: string; caravana: string; nombre: string | null }[]>([])
  const partoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    if (!cicloId) getCicloActivoId().then(setCicloId)
    if (madres.length === 0) getMadresActivas(entornoId).then(setMadres)
    if (padres.length === 0) getPadresActivos(entornoId).then(setPadres)
  }, [open, entornoId, cicloId, madres.length, padres.length])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar servicio", variant, accent)} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Registrar servicio</DialogTitle></DialogHeader>
        {madres.length === 0 && open && (
          <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mt-2">
            No hay madres activas registradas. Cargá las cerdas desde el detalle del entorno.
          </p>
        )}
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId ?? ""} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Madre *</Label>
              <select name="madre_id" required
                className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 h-9">
                <option value="">— Seleccioná —</option>
                {madres.map((m) => (
                  <option key={m.id} value={m.id}>{m.caravana}{m.nombre ? ` (${m.nombre})` : ""}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo de servicio</Label>
              <select name="tipo_servicio"
                className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 h-9">
                <option value="natural">Natural</option>
                <option value="inseminacion_artificial">Inseminación artificial (IA)</option>
              </select>
            </div>
          </div>
          {padres.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs">Padre / Semen</Label>
              <select name="padre_id"
                className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 h-9">
                <option value="">— Sin asignar —</option>
                {padres.map((p) => (
                  <option key={p.id} value={p.id}>{p.caravana}{p.nombre ? ` (${p.nombre})` : ""}</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ps-fecha" className="text-xs">Fecha de servicio</Label>
              <Input id="ps-fecha" name="fecha_servicio" type="date" defaultValue={TODAY} className="h-9"
                onChange={(e) => { if (partoRef.current) partoRef.current.value = addDays(e.target.value, 114) }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ps-parto" className="text-xs">Parto esperado <span className="text-muted-foreground font-normal">· ~114 días</span></Label>
              <Input id="ps-parto" name="fecha_parto_esperada" type="date" ref={partoRef}
                defaultValue={addDays(TODAY, 114)} className="h-9" />
            </div>
          </div>
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          <Button type="submit" disabled={pending || madres.length === 0} size="sm" className="w-full">
            {pending ? "Guardando..." : "Registrar servicio"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Huerta ─────────────────────────────────────────────── */
function HuertaDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarCosecha, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cosecha registrada")
  const [cultivos, setCultivos] = useState<{ id: string; especie: string; variedad: string | null }[]>([])

  useEffect(() => {
    if (open && cultivos.length === 0) {
      getCultivosActivosHuerta(entornoId).then(setCultivos)
    }
  }, [open, entornoId, cultivos.length])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar cosecha", variant, accent)} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Cosecha del día</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {cultivos.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No hay cultivos cargados. Creá un cultivo desde el detalle del entorno.</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Cultivo *</Label>
                <Select name="cultivo_id" required>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar cultivo" /></SelectTrigger>
                  <SelectContent>
                    {cultivos.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.especie}{c.variedad ? ` (${c.variedad})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="h-kg" className="text-xs">Kg cosechados *</Label>
                  <Input id="h-kg" name="kg_cosechados" type="number" min="0" step="0.1" placeholder="0" required className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-fecha" className="text-xs">Fecha</Label>
                  <Input id="h-fecha" name="fecha" type="date" defaultValue={TODAY} className="h-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="h-destino" className="text-xs">Destino</Label>
                <Input id="h-destino" name="destino" placeholder="Ej. Comedor, venta…" className="h-9" />
              </div>
            </>
          )}
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          {cultivos.length > 0 && (
            <Button type="submit" disabled={pending} size="sm" className="w-full">
              {pending ? "Guardando..." : "Guardar cosecha"}
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Apícola ────────────────────────────────────────────── */
function ApicolaDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarRevision, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Revisión registrada")
  const [colmenas, setColmenas] = useState<{ id: string; codigo: string }[]>([])

  useEffect(() => {
    if (open && colmenas.length === 0) {
      getColmenasEntorno(entornoId).then(setColmenas)
    }
  }, [open, entornoId, colmenas.length])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar revisión", variant, accent)} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Revisión de colmena</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {colmenas.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No hay colmenas cargadas. Creá una desde el detalle del entorno.</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Colmena *</Label>
                <Select name="colmena_id" required>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar colmena" /></SelectTrigger>
                  <SelectContent>
                    {colmenas.map((c) => (
                      <SelectItem key={c.id} value={c.id} label={c.codigo}>{c.codigo}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="a-cria" className="text-xs">Cuadros cría</Label>
                  <Input id="a-cria" name="cuadros_cria" type="number" min="0" placeholder="—" className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="a-miel" className="text-xs">Cuadros miel</Label>
                  <Input id="a-miel" name="cuadros_miel" type="number" min="0" placeholder="—" className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="a-fecha" className="text-xs">Fecha</Label>
                  <Input id="a-fecha" name="fecha" type="date" defaultValue={TODAY} className="h-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Estado reina</Label>
                <Select name="estado_reina">
                  <SelectTrigger className="h-9"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="presente">Presente</SelectItem>
                    <SelectItem value="huerfana">Huérfana</SelectItem>
                    <SelectItem value="reemplazada">Reemplazada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          {colmenas.length > 0 && (
            <Button type="submit" disabled={pending} size="sm" className="w-full">
              {pending ? "Guardando..." : "Guardar revisión"}
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Agricultura ────────────────────────────────────────── */
function AgricolaDialog({ entornoId, variant, accent }: { entornoId: string; variant: "card" | "row"; accent?: string }) {
  const [result, action, pending] = useActionState(registrarLaborAgricola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Labor registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerBtn("Registrar labor", variant, accent)} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Labor del día</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-1">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo de labor *</Label>
            <Select name="tipo" required>
              <SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="riego">Riego</SelectItem>
                <SelectItem value="fumigacion">Fumigación</SelectItem>
                <SelectItem value="fertilizacion">Fertilización</SelectItem>
                <SelectItem value="preparacion_suelo">Preparación de suelo</SelectItem>
                <SelectItem value="siembra">Siembra</SelectItem>
                <SelectItem value="cosecha">Cosecha</SelectItem>
                <SelectItem value="control_malezas">Control de malezas</SelectItem>
                <SelectItem value="otro">Otro</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ag-desc" className="text-xs">Descripción *</Label>
            <Input id="ag-desc" name="descripcion" placeholder="Detalle de la labor realizada" required className="h-9" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ag-fecha" className="text-xs">Fecha</Label>
            <Input id="ag-fecha" name="fecha" type="date" defaultValue={TODAY} className="h-9" />
          </div>
          {result?.error && <p className="text-xs text-red-500">{result.error}</p>}
          <Button type="submit" disabled={pending} size="sm" className="w-full">
            {pending ? "Guardando..." : "Guardar labor"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ── Dispatcher ─────────────────────────────────────────── */
export function QuickProduccionDialog({ tipo, entornoId, variant = "card", accent }: { tipo: string; entornoId: string; variant?: "card" | "row"; accent?: string }) {
  switch (tipo) {
    case "tambo":              return <TamboDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "avicola_postura":    return <PosturaDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "avicola_parrillero": return <ParrilleroDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "porcinos":           return <PorcinosServicioDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "huerta":             return <HuertaDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "apicola":            return <ApicolaDialog entornoId={entornoId} variant={variant} accent={accent} />
    case "agricultura":        return <AgricolaDialog entornoId={entornoId} variant={variant} accent={accent} />
    default:                   return null
  }
}
