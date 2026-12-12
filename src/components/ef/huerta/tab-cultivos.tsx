"use client"

import { useState, useActionState, useRef } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearCultivo, registrarCosecha, registrarLabor, eliminarCultivo, editarCultivo } from "@/lib/actions/huerta"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Pencil } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { HuertaCultivoFichaSheet } from "@/components/ef/huerta/cultivo-ficha-sheet"
import type { HuertaCultivo, HuertaCantero, HuertaCosecha, HuertaLabor } from "@/lib/queries/huerta"
import { fechaLocal } from "@/lib/utils"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

const DIAS_COSECHA: Record<string, number> = {
  "lechuga": 60, "radicchio": 65, "escarola": 65, "endibia": 60,
  "espinaca": 50, "acelga": 60, "radicheta": 35,
  "tomate": 90, "cherry": 80,
  "zapallo": 100, "calabaza": 110, "zapallito": 55, "zucchini": 55,
  "zanahoria": 80, "remolacha": 70, "rabanito": 30,
  "cebolla": 120, "puerro": 120, "ajo": 180, "cebollita": 90,
  "papa": 100, "batata": 120,
  "choclo": 80, "maíz": 80, "maiz": 80,
  "repollo": 90, "brócoli": 80, "brocoli": 80, "coliflor": 85,
  "pimiento": 80, "morrón": 80, "morron": 80, "berenjena": 80,
  "pepino": 60, "melón": 90, "melon": 90, "sandía": 90, "sandia": 90,
  "perejil": 70, "cilantro": 60, "albahaca": 60, "menta": 90,
  "poroto": 70, "arveja": 75, "haba": 90, "garbanzo": 90,
  "frutilla": 60, "frambuesa": 365,
}

const ESTADO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  en_vivero:      "bg-info-muted text-info",
  cosechado:      "bg-warning-muted text-muted-foreground",
  perdido:        "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  en_crecimiento: "En crecimiento",
  en_vivero:      "En vivero",
  cosechado:      "Cosechado",
  perdido:        "Perdido",
}
const TIPOS_LABOR = [
  "preparacion_suelo","siembra","trasplante","riego",
  "fertilizacion","carpida","poda","tratamiento_fitosanitario","cosecha","otro",
] as const

function diasDesde(fecha: string | null) {
  if (!fecha) return null
  return Math.floor((Date.now() - fechaLocal(fecha).getTime()) / 86400000)
}
function diasHasta(fecha: string | null) {
  if (!fecha) return null
  return Math.ceil((fechaLocal(fecha).getTime() - Date.now()) / 86400000)
}

function NuevoCultivoDialog({ entornoId, cicloId, canteros }: {
  entornoId: string; cicloId: string; canteros: HuertaCantero[]
}) {
  const [result, action, pending] = useActionState(crearCultivo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cultivo registrado")
  const especieValRef = useRef("")
  const siembraValRef = useRef("")
  const cosechaRef = useRef<HTMLInputElement>(null)

  function tryAutofillCosecha() {
    const especie = especieValRef.current.toLowerCase()
    const siembra = siembraValRef.current
    if (!especie || !siembra || !cosechaRef.current) return
    const key = Object.keys(DIAS_COSECHA).find((k) => especie.includes(k))
    if (key) cosechaRef.current.value = addDays(siembra, DIAS_COSECHA[key])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo cultivo
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar cultivo</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Especie <span className="text-red-500">*</span></label>
              <input name="especie" required placeholder="Ej: Lechuga, Tomate"
                onChange={(e) => { especieValRef.current = e.target.value; tryAutofillCosecha() }}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Variedad</label>
              <input name="variedad" placeholder="Ej: Criolla, Platense"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantero</label>
              <select name="cantero_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {canteros.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}{c.superficie_m2 ? ` (${c.superficie_m2} m²)` : ""}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad de plantas</label>
              <input type="number" name="cantidad_plantas" min={1} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha siembra</label>
              <input type="date" name="fecha_siembra"
                onChange={(e) => { siembraValRef.current = e.target.value; tryAutofillCosecha() }}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha trasplante</label>
              <input type="date" name="fecha_trasplante"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cosecha estimada <span className="text-muted-foreground font-normal">· auto por especie</span></label>
              <input type="date" name="fecha_cosecha_estimada" ref={cosechaRef}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Origen semilla</label>
              <select name="origen_semilla"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="propia">Propia</option>
                <option value="comprada">Comprada</option>
                <option value="donada">Donada</option>
              </select>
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
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CosechaDialog({ cultivo, entornoId }: { cultivo: HuertaCultivo; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarCosecha, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cosecha registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-success-muted hover:text-success hover:border-border transition-colors">
          Cosecha
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Registrar cosecha — {cultivo.especie}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="cultivo_id" value={cultivo.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Kg cosechados <span className="text-red-500">*</span></label>
              <input type="number" name="kg_cosechados" required step="0.001" min={0.001} placeholder="0.000"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Calidad</label>
              <select name="calidad"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">—</option>
                <option value="primera">1ª calidad</option>
                <option value="segunda">2ª calidad</option>
                <option value="descarte">Descarte</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destino</label>
              <select name="destino"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">—</option>
                <option value="consumo">Consumo</option>
                <option value="venta">Venta</option>
                <option value="comedor">Comedor escolar</option>
                <option value="donacion">Donación</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Precio ($/kg)</label>
            <input type="number" name="precio_kg" step="0.01" min={0} placeholder="0.00"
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

function LaborDialog({ cultivo, entornoId, cicloId }: {
  cultivo: HuertaCultivo; entornoId: string; cicloId: string
}) {
  const [result, action, pending] = useActionState(registrarLabor, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Labor registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-info-muted hover:text-info hover:border-[#b0c8e8] transition-colors">
          Labor
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground text-sm">Registrar labor — {cultivo.especie}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="cultivo_id" value={cultivo.id} />
          {cultivo.cantero_id && <input type="hidden" name="cantero_id" value={cultivo.cantero_id} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
              <select name="tipo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {TIPOS_LABOR.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción <span className="text-red-500">*</span></label>
            <input name="descripcion" required placeholder="Ej: Riego por goteo, 20 min"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Insumo</label>
              <input name="insumo" placeholder="Ej: Compost, Fertilizante"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad</label>
              <input name="cantidad_insumo" placeholder="Ej: 5 kg, 10 L"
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

function EditarCultivoDialog({ cultivo, canteros, entornoId }: {
  cultivo: HuertaCultivo; canteros: HuertaCantero[]; entornoId: string
}) {
  const [result, action, pending] = useActionState(editarCultivo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cultivo actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="px-2 py-1 text-xs rounded border border-border bg-card text-muted-foreground hover:bg-success-muted hover:text-primary hover:border-border transition-colors inline-flex items-center gap-1">
          <Pencil className="w-3 h-3" /> Editar
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar cultivo</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="cultivo_id" value={cultivo.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Especie <span className="text-red-500">*</span></label>
              <input name="especie" required defaultValue={cultivo.especie}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Variedad</label>
              <input name="variedad" defaultValue={cultivo.variedad ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantero</label>
              <select name="cantero_id" defaultValue={cultivo.cantero_id ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {canteros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado</label>
              <select name="estado" defaultValue={cultivo.estado}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="en_vivero">En vivero</option>
                <option value="en_crecimiento">En crecimiento</option>
                <option value="cosechado">Cosechado</option>
                <option value="perdido">Perdido</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha siembra</label>
              <input type="date" name="fecha_siembra" defaultValue={cultivo.fecha_siembra ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha trasplante</label>
              <input type="date" name="fecha_trasplante" defaultValue={cultivo.fecha_trasplante ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cosecha estimada</label>
              <input type="date" name="fecha_cosecha_estimada" defaultValue={cultivo.fecha_cosecha_estimada ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad de plantas</label>
              <input type="number" name="cantidad_plantas" min={1} defaultValue={cultivo.cantidad_plantas ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Origen semilla</label>
              <select name="origen_semilla" defaultValue={cultivo.origen_semilla ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="propia">Propia</option>
                <option value="comprada">Comprada</option>
                <option value="donada">Donada</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={cultivo.observaciones ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  cultivos: HuertaCultivo[]
  canteros: HuertaCantero[]
  cosechas: HuertaCosecha[]
  labores: HuertaLabor[]
  entornoId: string
  cicloId: string
}

export function TabHuertaCultivos({ cultivos, canteros, cosechas, labores, entornoId, cicloId }: Props) {
  const [fichaCultivo, setFichaCultivo] = useState<HuertaCultivo | null>(null)
  const activos  = cultivos.filter((c) => c.estado === "en_crecimiento" || c.estado === "en_vivero")
  const cerrados = cultivos.filter((c) => c.estado !== "en_crecimiento" && c.estado !== "en_vivero")

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{activos.length} cultivo{activos.length !== 1 ? "s" : ""} activo{activos.length !== 1 ? "s" : ""}</p>
        <NuevoCultivoDialog entornoId={entornoId} cicloId={cicloId} canteros={canteros} />
      </div>

      {cultivos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌱</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin cultivos registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá las especies sembradas o trasplantadas en cada cantero.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activos.map((c) => {
            const diasCrecimiento = diasDesde(c.fecha_siembra ?? c.fecha_trasplante)
            const diasRestantes   = diasHasta(c.fecha_cosecha_estimada)
            const fechaRef        = c.fecha_siembra ?? c.fecha_trasplante
            const progreso = fechaRef && c.fecha_cosecha_estimada && diasCrecimiento != null && diasRestantes != null
              ? Math.min(100, Math.max(0, (diasCrecimiento / (diasCrecimiento + Math.max(0, diasRestantes))) * 100))
              : null
            const vencido = diasRestantes != null && diasRestantes < 0

            return (
              <div key={c.id} className="bg-card rounded-xl border border-border p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setFichaCultivo(c)}
                  className="flex items-start justify-between gap-2 w-full text-left hover:opacity-80 transition-opacity"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-foreground">{c.especie}</span>
                      {c.variedad && <span className="text-xs text-muted-foreground">{c.variedad}</span>}
                      <span className={`text-label px-2 py-0.5 rounded font-medium ${ESTADO_STYLE[c.estado] ?? "bg-muted text-muted-foreground"}`}>
                        {ESTADO_LABEL[c.estado] ?? c.estado}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      {c.cantero_nombre && (
                        <span className="text-xs text-muted-foreground">📍 {c.cantero_nombre}{c.cantero_superficie_m2 ? ` (${c.cantero_superficie_m2} m²)` : ""}</span>
                      )}
                      {c.cantidad_plantas && (
                        <span className="text-xs text-muted-foreground">{c.cantidad_plantas} plantas</span>
                      )}
                      {c.origen_semilla && (
                        <span className="text-xs text-muted-foreground">Semilla: {c.origen_semilla}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {diasCrecimiento != null && (
                      <p className="text-xs font-mono text-muted-foreground">{diasCrecimiento} días</p>
                    )}
                    {diasRestantes != null && (
                      <p className={`text-xs font-mono font-semibold ${vencido ? "text-red-600" : diasRestantes <= 7 ? "text-amber-600" : "text-success"}`}>
                        {vencido ? `${Math.abs(diasRestantes)}d vencido` : `${diasRestantes}d para cosecha`}
                      </p>
                    )}
                  </div>
                </button>

                {/* Barra de progreso */}
                {progreso != null && (
                  <div className="space-y-1">
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${vencido ? "bg-red-400" : progreso > 75 ? "bg-amber-400" : "bg-[#7a9a40]"}`}
                        style={{ width: `${progreso}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {c.fecha_siembra && `Siembra: ${fechaLocal(c.fecha_siembra).toLocaleDateString("es-AR")}`}
                      {c.fecha_cosecha_estimada && ` → Cosecha: ${fechaLocal(c.fecha_cosecha_estimada).toLocaleDateString("es-AR")}`}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-border">
                  {c.observaciones
                    ? <p className="text-xs text-muted-foreground truncate mr-2">{c.observaciones}</p>
                    : <span />
                  }
                  <div className="flex gap-2 items-center">
                    <DeleteEntityButton action={eliminarCultivo} fields={{ cultivo_id: c.id, entorno_id: entornoId }} label="" />
                    <EditarCultivoDialog cultivo={c} canteros={canteros} entornoId={entornoId} />
                    <CosechaDialog cultivo={c} entornoId={entornoId} />
                    <LaborDialog cultivo={c} entornoId={entornoId} cicloId={cicloId} />
                  </div>
                </div>
              </div>
            )
          })}

          {cerrados.length > 0 && (
            <details className="text-sm">
              <summary className="text-xs text-muted-foreground cursor-pointer hover:text-muted-foreground">
                {cerrados.length} cultivo{cerrados.length !== 1 ? "s" : ""} finalizado{cerrados.length !== 1 ? "s" : ""}
              </summary>
              <div className="mt-2 space-y-2 opacity-60">
                {cerrados.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFichaCultivo(c)}
                    className="w-full bg-card rounded-lg border border-border px-4 py-3 flex items-center justify-between hover:border-primary hover:shadow-sm transition-all text-left"
                  >
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{c.especie}{c.variedad ? ` — ${c.variedad}` : ""}</p>
                      {c.cantero_nombre && <p className="text-xs text-muted-foreground">{c.cantero_nombre}</p>}
                    </div>
                    <span className={`text-label px-2 py-0.5 rounded font-medium ${ESTADO_STYLE[c.estado] ?? "bg-muted text-muted-foreground"}`}>
                      {ESTADO_LABEL[c.estado] ?? c.estado}
                    </span>
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {fichaCultivo && (
        <HuertaCultivoFichaSheet
          cultivo={fichaCultivo}
          cosechas={cosechas}
          labores={labores}
          open={fichaCultivo !== null}
          onClose={() => setFichaCultivo(null)}
        />
      )}
    </div>
  )
}
