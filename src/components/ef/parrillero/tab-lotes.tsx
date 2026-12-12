"use client"

import { useActionState, useState, useTransition, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearLote, registrarBaja, registrarPesada, registrarAlimentacionParrillero, actualizarCostosLote, editarLote, eliminarLote, editarMortandad, eliminarMortandad } from "@/lib/actions/parrillero"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { ParrilleroLoteFichaSheet } from "@/components/ef/parrillero/lote-ficha-sheet"
import { LoteReporteDialog } from "@/components/ef/parrillero/lote-reporte-dialog"
import { Pencil, Trash2, X } from "lucide-react"
import type { ParrilleroLote, ParrilleroGalpon, ParrilleroSanidad, ParrilleroFaena, ParrilleroBaja } from "@/lib/queries/parrillero"
import type { TareaProgramada } from "@/lib/queries/tareas"
import { fechaLocal } from "@/lib/utils"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

const ESTADO_STYLE: Record<string, string> = {
  activo:  "bg-success-muted text-success",
  faenado: "bg-muted text-muted-foreground",
  vendido: "bg-info-muted text-info",
  cerrado: "bg-warning-muted text-muted-foreground",
}

function calcDias(fechaIngreso: string) {
  return Math.floor((Date.now() - new Date(fechaIngreso).getTime()) / 86400000)
}

function calcCA(lote: ParrilleroLote) {
  if (!lote.ultimo_peso_gr || !lote.peso_ingreso_gr || lote.total_alimento_kg <= 0 || lote.aves_actuales <= 0) return null
  const gananciaKg = ((lote.ultimo_peso_gr - lote.peso_ingreso_gr) / 1000) * lote.aves_actuales
  if (gananciaKg <= 0) return null
  return lote.total_alimento_kg / gananciaKg
}

function NuevoLoteDialog({ entornoId, cicloId, galpones }: { entornoId: string; cicloId: string; galpones: ParrilleroGalpon[] }) {
  const [result, action, pending] = useActionState(crearLote, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Lote creado")
  const today = new Date().toISOString().split("T")[0]
  const [fechaIngreso, setFechaIngreso] = useState(today)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo lote
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Ingresar lote de pollos</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre del lote <span className="text-red-500">*</span></label>
            <input name="nombre" required placeholder="Ej: Lote A — Mayo 2026"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de ingreso <span className="text-red-500">*</span></label>
              <input type="date" name="fecha_ingreso" required defaultValue={today}
                onChange={(e) => setFechaIngreso(e.target.value)}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              {fechaIngreso && (
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Faena estimada:{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {new Date(addDays(fechaIngreso, 45) + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  {" "}(~45 días)
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad inicial <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad_inicial" required min={1} placeholder="500"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza / Línea</label>
              <input name="raza" placeholder="Ej: Ross 308, Cobb 500"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso de ingreso (g/pollo)</label>
              <input type="number" name="peso_ingreso_gr" min={0} placeholder="45"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Galpón</label>
              <select name="galpon_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {galpones.map((g) => (
                  <option key={g.id} value={g.id}>{g.nombre}{g.capacidad ? ` (cap. ${g.capacidad})` : ""}</option>
                ))}
              </select>
              {galpones.length === 0 && (
                <p className="text-[10px] text-muted-foreground">⚠ Sin galpones cargados. Andá al tab <strong>Galpones</strong> para crear uno.</p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Proveedor</label>
              <input name="proveedor" placeholder="Ej: AviSur"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Costo pollitos ($)</label>
              <input type="number" name="costo_pollos_bb" min={0} step="0.01" placeholder="Total pagado por los BB"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              <p className="text-[10px] text-muted-foreground">Después podés cargar más costos (sanidad, transporte, etc.) desde la ficha.</p>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Observaciones</label>
              <input name="observaciones" placeholder="Opcional"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Ingresar lote"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function BajaDialog({ lote, entornoId, bajas = [] }: { lote: ParrilleroLote; entornoId: string; bajas?: ParrilleroBaja[] }) {
  const [result, action, pending] = useActionState(registrarBaja, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Baja registrada")
  const misBajas = bajas.filter((b) => b.lote_id === lote.id)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-danger-muted hover:text-red-600 hover:border-red-200 transition-colors">
          Baja
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Registrar bajas — {lote.nombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="lote_id" value={lote.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad" required min={1} defaultValue={1}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Causa</label>
            <input name="causa" placeholder="Ej: Ascitis, Newcastle"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600">{result.error}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={pending}
              className="px-3 py-1.5 bg-primary text-white text-sm rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "…" : "Registrar"}
            </button>
          </div>
        </form>

        {/* Bajas ya registradas — editar/eliminar si te confundiste */}
        {misBajas.length > 0 && (
          <div className="mt-4 border-t border-border pt-3 space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              Bajas registradas ({misBajas.length})
            </p>
            {misBajas.map((b) => (
              <BajaRow key={b.id} baja={b} entornoId={entornoId} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Fila de una baja ya cargada: muestra los datos y permite editarla o borrarla. */
function BajaRow({ baja, entornoId }: { baja: ParrilleroBaja; entornoId: string }) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)
  const [result, action, pending] = useActionState(editarMortandad, null)
  const [delPending, startDel] = useTransition()

  // Cerrar el modo edición cuando la action termina sin error
  const wasPending = useRef(false)
  useEffect(() => {
    if (pending) { wasPending.current = true; return }
    if (!wasPending.current) return
    wasPending.current = false
    if (!result?.error) { setEditando(false); router.refresh() }
  }, [pending, result, router])

  function borrar() {
    const fd = new FormData()
    fd.set("baja_id", baja.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarMortandad(fd); router.refresh() })
  }

  if (editando) {
    return (
      <form action={action} className="flex items-center gap-1.5 bg-card rounded-lg px-2 py-1.5">
        <input type="hidden" name="baja_id" value={baja.id} />
        <input type="hidden" name="entorno_id" value={entornoId} />
        <input type="date" name="fecha" defaultValue={baja.fecha}
          className="rounded border border-border bg-card px-1.5 py-1 text-xs w-[120px]" />
        <input type="number" name="cantidad" min={1} defaultValue={baja.cantidad}
          className="rounded border border-border bg-card px-1.5 py-1 text-xs w-14" />
        <input name="causa" defaultValue={baja.causa ?? ""} placeholder="causa"
          className="rounded border border-border bg-card px-1.5 py-1 text-xs flex-1 min-w-0" />
        <button type="submit" disabled={pending}
          className="text-label font-semibold text-success disabled:opacity-50">{pending ? "…" : "OK"}</button>
        <button type="button" onClick={() => setEditando(false)} className="text-muted-foreground"><X className="w-3.5 h-3.5" /></button>
      </form>
    )
  }

  return (
    <div className="flex items-center gap-2 text-xs px-2 py-1">
      <span className="font-mono text-muted-foreground">{new Date(baja.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</span>
      <span className="font-semibold text-foreground">{baja.cantidad}</span>
      <span className="text-muted-foreground truncate flex-1">{baja.causa ?? "—"}</span>
      <button type="button" onClick={() => setEditando(true)} title="Editar"
        className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-success-muted"><Pencil className="w-3 h-3" /></button>
      <button type="button" onClick={borrar} disabled={delPending} title="Eliminar"
        className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 className="w-3 h-3" /></button>
    </div>
  )
}

function PesadaDialog({ lote, entornoId }: { lote: ParrilleroLote; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarPesada, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Pesada registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-success-muted hover:text-success hover:border-border transition-colors">
          Pesar
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Registrar pesada — {lote.nombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="lote_id" value={lote.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Aves pesadas <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad_pesadas" required min={1} placeholder="30"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Peso promedio (g) <span className="text-red-500">*</span></label>
            <input type="number" name="peso_promedio_gr" required step="0.1" min={1} placeholder="1800"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600">{result.error}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={pending}
              className="px-3 py-1.5 bg-primary text-white text-sm rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AlimentoDialog({ lote, entornoId }: { lote: ParrilleroLote; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarAlimentacionParrillero, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Alimentación registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-info-muted hover:text-info hover:border-[#b0c8e8] transition-colors">
          Alimento
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Registrar alimento — {lote.nombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="lote_id" value={lote.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <select name="tipo_alimento"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="iniciador">Iniciador (0–21 días)</option>
                <option value="crecimiento">Crecimiento (22–35 días)</option>
                <option value="terminador">Terminador (35+ días)</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Kg suministrados <span className="text-red-500">*</span></label>
              <input type="number" name="kg_alimento" required step="0.1" min={0.1} placeholder="50"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Costo total ($)</label>
              <input type="number" name="costo_total" step="0.01" min={0} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          {result?.error && <p className="text-sm text-red-600">{result.error}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={pending}
              className="px-3 py-1.5 bg-primary text-white text-sm rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CostosDialog({ lote, entornoId }: { lote: ParrilleroLote; entornoId: string }) {
  const [result, action, pending] = useActionState(actualizarCostosLote, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Costos guardados")
  const inp = (name: string, dv?: number | null) => (
    <input type="number" name={name} step="0.01" min="0"
      defaultValue={dv ?? ""}
      placeholder="0.00"
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
  )
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-warning-muted hover:text-warning hover:border-warning/30 transition-colors">
          $ Costos
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Costos del lote — {lote.nombre}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="lote_id" value={lote.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />
          <p className="text-xs text-muted-foreground">Ingresá los costos totales del lote en pesos.</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Pollos BB ($)</label>{inp("costo_pollos_bb", lote.costo_pollos_bb)}</div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Sanitarios ($)</label>{inp("costo_sanitarios", lote.costo_sanitarios)}</div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Operario ($)</label>{inp("costo_operario", lote.costo_operario)}</div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Transporte ($)</label>{inp("costo_transporte", lote.costo_transporte)}</div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Otros ($)</label>{inp("costo_otros", lote.costo_otros)}</div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Alimento (calculado)</label>
              <div className="rounded border border-border bg-muted px-2 py-1.5 text-sm font-mono text-muted-foreground">
                ${lote.total_costo_alimento > 0 ? lote.total_costo_alimento.toLocaleString("es-AR", { maximumFractionDigits: 0 }) : "—"}
              </div>
            </div>
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar costos"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditarLoteDialog({ lote, entornoId, galpones }: { lote: ParrilleroLote; entornoId: string; galpones: ParrilleroGalpon[] }) {
  const [result, action, pending] = useActionState(editarLote, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Lote actualizado")
  const obs = (lote as { observaciones?: string | null }).observaciones ?? ""
  const galponId = galpones.find((g) => g.nombre === lote.galpon_nombre)?.id ?? ""
  const cls = "w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-background hover:text-foreground transition-colors">
          Editar
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground text-sm">Editar lote — {lote.nombre}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="lote_id" value={lote.id} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required defaultValue={lote.nombre} className={cls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de ingreso <span className="text-red-500">*</span></label>
              <input type="date" name="fecha_ingreso" required defaultValue={lote.fecha_ingreso?.slice(0, 10)} className={cls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad inicial <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad_inicial" required min={1} defaultValue={lote.cantidad_inicial} className={cls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza / Línea</label>
              <input name="raza" defaultValue={lote.raza ?? ""} className={cls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso ingreso (g)</label>
              <input type="number" name="peso_ingreso_gr" min={0} defaultValue={lote.peso_ingreso_gr ?? ""} className={cls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Galpón</label>
              <select name="galpon_id" defaultValue={galponId} className={cls}>
                <option value="">— Sin asignar —</option>
                {galpones.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado</label>
              <select name="estado" defaultValue={lote.estado} className={cls}>
                <option value="activo">Activo</option>
                <option value="faenado">Faenado</option>
                <option value="vendido">Vendido</option>
                <option value="cerrado">Cerrado</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Proveedor</label>
            <input name="proveedor" defaultValue={lote.proveedor ?? ""} className={cls} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={obs} className={cls} />
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  lotes: ParrilleroLote[]
  galpones: ParrilleroGalpon[]
  sanidad: ParrilleroSanidad[]
  faenas: ParrilleroFaena[]
  bajas?: ParrilleroBaja[]
  entornoId: string
  cicloId: string
  tareasIndividuos?: TareaProgramada[]
}

export function TabParrilleroLotes({ lotes, galpones, sanidad, faenas, bajas = [], entornoId, cicloId, tareasIndividuos = [] }: Props) {
  const [fichaLote, setFichaLote] = useState<ParrilleroLote | null>(null)
  const [reporteLote, setReporteLote] = useState<ParrilleroLote | null>(null)
  const activos = lotes.filter((l) => l.estado === "activo")
  const cerrados = lotes.filter((l) => l.estado !== "activo")

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{activos.length} lote{activos.length !== 1 ? "s" : ""} activo{activos.length !== 1 ? "s" : ""}</p>
        <NuevoLoteDialog entornoId={entornoId} cicloId={cicloId} galpones={galpones} />
      </div>

      {lotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐔</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin lotes registrados</h3>
          <p className="text-xs text-muted-foreground">Ingresá el primer lote de pollitos para comenzar el seguimiento.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activos.map((lote) => {
            const dias = calcDias(lote.fecha_ingreso)
            const mortPct = lote.cantidad_inicial > 0 ? (lote.bajas_acumuladas / lote.cantidad_inicial) * 100 : 0
            const pesoKg = lote.ultimo_peso_gr ? lote.ultimo_peso_gr / 1000 : null
            const ca = calcCA(lote)

            return (
              <div key={lote.id} className="bg-card rounded-xl border border-border p-4 space-y-3">
                {/* Header — clickeable para abrir ficha */}
                <button
                  type="button"
                  onClick={() => setFichaLote(lote)}
                  className="flex items-start justify-between gap-2 w-full text-left hover:opacity-80 transition-opacity"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{lote.nombre}</span>
                      <span className={`text-label px-2 py-0.5 rounded font-medium capitalize ${ESTADO_STYLE[lote.estado] ?? "bg-muted text-muted-foreground"}`}>
                        {lote.estado}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[lote.raza, lote.proveedor].filter(Boolean).join(" · ") || "Sin datos de línea"}
                      {lote.galpon_nombre && <span className="ml-2 text-muted-foreground">📍 {lote.galpon_nombre}</span>}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground shrink-0">
                    Ingreso: {fechaLocal(lote.fecha_ingreso).toLocaleDateString("es-AR")}
                  </p>
                </button>

                {/* KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <div className="bg-background rounded-lg p-2 text-center">
                    <p className="text-xl font-mono font-semibold text-foreground">{dias}</p>
                    <p className="text-[10px] text-muted-foreground">días</p>
                  </div>
                  <div className="bg-background rounded-lg p-2 text-center">
                    <p className="text-xl font-mono font-semibold text-foreground">{lote.aves_actuales.toLocaleString("es-AR")}</p>
                    <p className="text-[10px] text-muted-foreground">
                      pendientes faenar
                    </p>
                    <p className="text-[9px] text-muted-foreground leading-tight">
                      {lote.aves_faenadas > 0 ? `${lote.aves_faenadas} faenadas · ` : ""}
                      {lote.cantidad_inicial} inicial
                    </p>
                  </div>
                  <div className={`rounded-lg p-2 text-center ${mortPct > 5 ? "bg-danger-muted" : mortPct > 2 ? "bg-warning-muted" : "bg-background"}`}>
                    <p className={`text-xl font-mono font-semibold ${mortPct > 5 ? "text-red-600" : mortPct > 2 ? "text-amber-600" : "text-foreground"}`}>
                      {mortPct.toFixed(1)}%
                    </p>
                    <p className="text-[10px] text-muted-foreground">mortalidad</p>
                  </div>
                  <div className="bg-success-muted rounded-lg p-2 text-center hidden sm:block">
                    <p className="text-xl font-mono font-semibold text-success">
                      {pesoKg != null ? pesoKg.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "—"}
                    </p>
                    <p className="text-[10px] text-success">kg/ave</p>
                  </div>
                  <div className="bg-background rounded-lg p-2 text-center hidden sm:block">
                    <p className="text-xl font-mono font-semibold text-foreground">
                      {ca != null ? ca.toFixed(2) : "—"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">CA</p>
                  </div>
                </div>

                {/* Alimento y acciones */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Alimento total: <span className="font-mono text-foreground">
                      {lote.total_alimento_kg > 0 ? `${lote.total_alimento_kg.toLocaleString("es-AR", { maximumFractionDigits: 0 })} kg` : "—"}
                    </span>
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    <BajaDialog lote={lote} entornoId={entornoId} bajas={bajas} />
                    <PesadaDialog lote={lote} entornoId={entornoId} />
                    <AlimentoDialog lote={lote} entornoId={entornoId} />
                    <CostosDialog lote={lote} entornoId={entornoId} />
                    <button
                      type="button"
                      onClick={() => setReporteLote(lote)}
                      className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
                    >
                      Reporte
                    </button>
                    <EditarLoteDialog lote={lote} entornoId={entornoId} galpones={galpones} />
                    <DeleteEntityButton action={eliminarLote} fields={{ lote_id: lote.id, entorno_id: entornoId }} label="Eliminar" />
                  </div>
                </div>
              </div>
            )
          })}

          {cerrados.length > 0 && (
            <details className="text-sm">
              <summary className="text-xs text-muted-foreground cursor-pointer hover:text-muted-foreground">
                {cerrados.length} lote{cerrados.length !== 1 ? "s" : ""} cerrado{cerrados.length !== 1 ? "s" : ""}
              </summary>
              <div className="mt-2 space-y-2 opacity-60">
                {cerrados.map((lote) => (
                  <div key={lote.id} className="bg-card rounded-lg border border-border px-4 py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setFichaLote(lote)}
                      className="flex items-center gap-3 flex-1 text-left hover:opacity-80 transition-opacity min-w-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-muted-foreground line-through">{lote.nombre}</p>
                        <p className="text-xs text-muted-foreground">{lote.cantidad_inicial} aves · {lote.raza ?? "—"}</p>
                      </div>
                      <span className={`text-label px-2 py-0.5 rounded font-medium capitalize shrink-0 ${ESTADO_STYLE[lote.estado] ?? "bg-muted text-muted-foreground"}`}>
                        {lote.estado}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setReporteLote(lote)}
                        className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
                      >
                        Reporte
                      </button>
                      <DeleteEntityButton action={eliminarLote} fields={{ lote_id: lote.id, entorno_id: entornoId }} label="" />
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {fichaLote && (
        <ParrilleroLoteFichaSheet
          lote={fichaLote}
          sanidad={sanidad}
          faenas={faenas}
          tareas={tareasIndividuos.filter((t) => t.individuo_id === fichaLote.id)}
          open={fichaLote !== null}
          onClose={() => setFichaLote(null)}
        />
      )}

      {reporteLote && (
        <LoteReporteDialog
          lote={reporteLote}
          faenas={faenas.filter((f) => f.lote_id === reporteLote.id)}
          open={reporteLote !== null}
          onClose={() => setReporteLote(null)}
        />
      )}
    </div>
  )
}
