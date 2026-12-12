"use client"

import { useState, useActionState, useRef } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearCampana, registrarCosechaAgricola, registrarLaborAgricola, cerrarCampana, eliminarCampanaAgricola, editarCampana } from "@/lib/actions/agricola"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Pencil } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { AgricolaCampanaFichaSheet } from "@/components/ef/agricola/campana-ficha-sheet"
import type { AgricolaCampana, AgricolaCosecha, AgricolaLabor, AgricolaLote } from "@/lib/queries/agricola"
import { fechaLocal } from "@/lib/utils"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

const DIAS_COSECHA_AGRICOLA: Record<string, number> = {
  "soja": 130, "soya": 130,
  "maíz": 135, "maiz": 135,
  "trigo": 130, "cebada": 125,
  "girasol": 120, "sorgo": 120,
  "avena": 120, "centeno": 120,
  "lino": 105, "colza": 110, "canola": 110,
  "garbanzo": 110, "lenteja": 100, "arveja": 100,
  "maní": 120, "mani": 120,
  "algodón": 150, "algodon": 150,
}

const ESTADO_STYLE: Record<string, string> = {
  en_crecimiento: "bg-success-muted text-success",
  cosechado:      "bg-info-muted text-info",
  perdido:        "bg-danger-muted text-danger",
}
const ESTADO_LABEL: Record<string, string> = {
  en_crecimiento: "En crecimiento",
  cosechado:      "Cosechado",
  perdido:        "Perdido",
}

const TIPOS_LABOR = [
  { value: "labranza",                 label: "Labranza" },
  { value: "siembra",                  label: "Siembra" },
  { value: "fertilizacion",            label: "Fertilización" },
  { value: "aplicacion_fitosanitaria", label: "Aplicación fitosanitaria" },
  { value: "cosecha",                  label: "Cosecha" },
  { value: "riego",                    label: "Riego" },
  { value: "implantacion_pasturas",    label: "Implantación de pasturas" },
  { value: "otro",                     label: "Otro" },
]

const DESTINOS = [
  { value: "acopio",  label: "Acopio" },
  { value: "venta",   label: "Venta" },
  { value: "consumo", label: "Consumo" },
  { value: "semilla", label: "Semilla" },
]

function diasHasta(fecha: string): number {
  return Math.ceil((fechaLocal(fecha).getTime() - Date.now()) / 86400000)
}
function diasDesde(fecha: string): number {
  return Math.floor((Date.now() - fechaLocal(fecha).getTime()) / 86400000)
}
function progreso(siembra: string, cosecha: string): number {
  const inicio = new Date(siembra).getTime()
  const fin = new Date(cosecha).getTime()
  const now = Date.now()
  return Math.min(100, Math.max(0, Math.round(((now - inicio) / (fin - inicio)) * 100)))
}

function NuevaCampanaDialog({ entornoId, cicloId, lotes }: {
  entornoId: string
  cicloId: string
  lotes: AgricolaLote[]
}) {
  const [result, action, pending] = useActionState(crearCampana, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Campaña creada")
  const especieValRef = useRef("")
  const siembraValRef = useRef("")
  const cosechaRef = useRef<HTMLInputElement>(null)

  function tryAutofillCosecha() {
    const especie = especieValRef.current.toLowerCase()
    const siembra = siembraValRef.current
    if (!especie || !siembra || !cosechaRef.current) return
    const key = Object.keys(DIAS_COSECHA_AGRICOLA).find((k) => especie.includes(k))
    if (key) cosechaRef.current.value = addDays(siembra, DIAS_COSECHA_AGRICOLA[key])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nueva campaña
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva campaña</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Especie <span className="text-red-500">*</span></label>
              <input name="especie" required placeholder="Ej: Soja, Maíz, Trigo"
                onChange={(e) => { especieValRef.current = e.target.value; tryAutofillCosecha() }}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Variedad / Híbrido</label>
              <input name="variedad" placeholder="Ej: DM 4670, AX 7784"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Lote</label>
              <select name="lote_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {lotes.map((l) => (
                  <option key={l.id} value={l.id}>{l.nombre}{l.superficie_ha ? ` (${l.superficie_ha} ha)` : ""}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie sembrada (ha)</label>
              <input type="number" name="superficie_sembrada_ha" step="0.01" min={0.01} placeholder="0.00"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de siembra</label>
              <input type="date" name="fecha_siembra"
                onChange={(e) => { siembraValRef.current = e.target.value; tryAutofillCosecha() }}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cosecha estimada <span className="text-muted-foreground font-normal">· auto por especie</span></label>
              <input type="date" name="fecha_cosecha_estimada" ref={cosechaRef}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Densidad de siembra</label>
            <input name="densidad_siembra" placeholder="Ej: 350.000 plantas/ha, 80 kg/ha"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Crear campaña"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CosechaDialog({ campana, entornoId }: { campana: AgricolaCampana; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarCosechaAgricola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cosecha registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2.5 py-1 bg-primary text-white text-xs font-medium rounded hover:bg-primary transition-colors">
          + Cosecha
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Registrar cosecha — {campana.especie}{campana.variedad ? ` ${campana.variedad}` : ""}
          </DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="campana_id" value={campana.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Kg cosechados <span className="text-red-500">*</span></label>
              <input type="number" name="kg_cosechados" required step="0.01" min={0.01} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Humedad (%)</label>
              <input type="number" name="humedad_pct" step="0.1" min={0} max={40} placeholder="14.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destino</label>
              <select name="destino"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {DESTINOS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Precio ($/tn)</label>
            <input type="number" name="precio_ton" step="0.01" min={0} placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

function LaborDialog({ campana, lotes, entornoId, cicloId }: {
  campana: AgricolaCampana
  lotes: AgricolaLote[]
  entornoId: string
  cicloId: string
}) {
  const [result, action, pending] = useActionState(registrarLaborAgricola, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Labor registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-2.5 py-1 border border-[#c8d0b0] text-primary text-xs font-medium rounded hover:bg-[#f0f4e8] transition-colors">
          + Labor
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar labor</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="campana_id" value={campana.id} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo <span className="text-red-500">*</span></label>
              <select name="tipo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {TIPOS_LABOR.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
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
            <input name="descripcion" required placeholder="Ej: Aplicación herbicida pre-emergente"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Lote</label>
              <select name="lote_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value={campana.lote_id ?? ""}>{campana.lote_nombre ?? "— Sin especificar —"}</option>
                {lotes.filter((l) => l.id !== campana.lote_id).map((l) => (
                  <option key={l.id} value={l.id}>{l.nombre}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Maquinaria</label>
              <input name="maquinaria" placeholder="Ej: Tractor, Pulverizadora"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Insumo utilizado</label>
              <input name="insumo" placeholder="Ej: Glifosato, Urea"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Cantidad</label>
                <input name="cantidad_insumo" placeholder="5"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Unidad</label>
                <input name="unidad_insumo" placeholder="L/ha"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

function CerrarDialog({ campana, entornoId }: { campana: AgricolaCampana; entornoId: string }) {
  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-2.5 py-1 border border-border text-muted-foreground text-xs font-medium rounded hover:bg-muted transition-colors">
          Cerrar
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Cerrar campaña</DialogTitle>
        </DialogHeader>
        <form action={cerrarCampana} className="space-y-4 mt-2">
          <input type="hidden" name="campana_id" value={campana.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Estado final</label>
            <select name="estado" defaultValue="cosechado"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="cosechado">Cosechado</option>
              <option value="perdido">Perdido / frustrado</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="submit"
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary">
              Confirmar
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditarCampanaDialog({ campana, lotes, entornoId }: { campana: AgricolaCampana; lotes: AgricolaLote[]; entornoId: string }) {
  const [result, action, pending] = useActionState(editarCampana, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Campaña actualizada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="inline-flex items-center gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-primary hover:bg-success-muted rounded transition-colors" title="Editar">
          <Pencil className="w-3 h-3" />
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar campaña</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="campana_id" value={campana.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Especie <span className="text-red-500">*</span></label>
              <input name="especie" required defaultValue={campana.especie}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Variedad / Híbrido</label>
              <input name="variedad" defaultValue={campana.variedad ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Lote</label>
              <select name="lote_id" defaultValue={campana.lote_id ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {lotes.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Superficie sembrada (ha)</label>
              <input type="number" name="superficie_sembrada_ha" step="0.01" min={0.01} defaultValue={campana.superficie_sembrada_ha ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de siembra</label>
              <input type="date" name="fecha_siembra" defaultValue={campana.fecha_siembra ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cosecha estimada</label>
              <input type="date" name="fecha_cosecha_estimada" defaultValue={campana.fecha_cosecha_estimada ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Densidad de siembra</label>
            <input name="densidad_siembra" defaultValue={campana.densidad_siembra ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={campana.observaciones ?? ""}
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

function CampanaCard({ campana, cosechasKg, lotes, entornoId, cicloId, onFichaClick }: {
  campana: AgricolaCampana
  cosechasKg: number
  lotes: AgricolaLote[]
  entornoId: string
  cicloId: string
  onFichaClick: (c: AgricolaCampana) => void
}) {
  const activa = campana.estado === "en_crecimiento"
  const qq = cosechasKg / 100
  const rendQqHa = campana.superficie_sembrada_ha && cosechasKg > 0
    ? (cosechasKg / campana.superficie_sembrada_ha / 100).toFixed(1)
    : null

  let barColor = "bg-primary"
  let diasLabel = ""
  if (activa && campana.fecha_cosecha_estimada) {
    const d = diasHasta(campana.fecha_cosecha_estimada)
    if (d < 0) {
      barColor = "bg-red-400"
      diasLabel = `Vencido hace ${Math.abs(d)} días`
    } else if (d <= 14) {
      barColor = "bg-amber-400"
      diasLabel = `${d} días para cosecha`
    } else {
      diasLabel = `${d} días para cosecha`
    }
  }

  return (
    <div className={`bg-card rounded-xl border p-4 space-y-3 ${activa ? "border-border" : "border-border opacity-75"}`}>
      <button
        type="button"
        onClick={() => onFichaClick(campana)}
        className="flex items-start justify-between gap-2 w-full text-left hover:opacity-80 transition-opacity"
      >
        <div className="min-w-0">
          <p className="font-semibold text-foreground leading-tight">
            {campana.especie}
            {campana.variedad && <span className="text-xs text-muted-foreground ml-1.5 font-normal">{campana.variedad}</span>}
          </p>
          {campana.lote_nombre && (
            <p className="text-xs text-muted-foreground">Lote: {campana.lote_nombre}</p>
          )}
        </div>
        <span className={`text-label px-2 py-0.5 rounded font-medium shrink-0 ${ESTADO_STYLE[campana.estado] ?? "bg-muted text-muted-foreground"}`}>
          {ESTADO_LABEL[campana.estado] ?? campana.estado}
        </span>
      </button>

      {/* Superficie + siembra */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        {campana.superficie_sembrada_ha && (
          <span><span className="text-foreground font-semibold font-mono">{campana.superficie_sembrada_ha}</span> ha</span>
        )}
        {campana.fecha_siembra && (
          <span>Sembrado hace <span className="text-foreground font-medium">{diasDesde(campana.fecha_siembra)}d</span></span>
        )}
        {campana.densidad_siembra && (
          <span className="hidden sm:inline truncate">{campana.densidad_siembra}</span>
        )}
      </div>

      {/* Progress bar */}
      {activa && campana.fecha_siembra && campana.fecha_cosecha_estimada && (
        <div className="space-y-1">
          <div className="h-1.5 bg-[#e8e4dc] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${progreso(campana.fecha_siembra, campana.fecha_cosecha_estimada)}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground">{diasLabel}</p>
        </div>
      )}

      {/* Cosechas KPI */}
      {cosechasKg > 0 && (
        <div className="flex gap-4 text-xs bg-muted rounded-lg px-3 py-2">
          <div>
            <p className="font-mono font-semibold text-foreground">
              {qq.toLocaleString("es-AR", { maximumFractionDigits: 1 })} qq
            </p>
            <p className="text-muted-foreground">cosechados</p>
          </div>
          {rendQqHa && (
            <div>
              <p className="font-mono font-semibold text-primary">{rendQqHa} qq/ha</p>
              <p className="text-muted-foreground">rendimiento</p>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2 pt-1 items-center">
        {activa && <CosechaDialog campana={campana} entornoId={entornoId} />}
        {activa && <LaborDialog campana={campana} lotes={lotes} entornoId={entornoId} cicloId={cicloId} />}
        <div className="ml-auto flex gap-1 items-center">
          <EditarCampanaDialog campana={campana} lotes={lotes} entornoId={entornoId} />
          <DeleteEntityButton action={eliminarCampanaAgricola} fields={{ campana_id: campana.id, entorno_id: entornoId }} label="" />
          {activa && <CerrarDialog campana={campana} entornoId={entornoId} />}
        </div>
      </div>
    </div>
  )
}

interface Props {
  campanas: AgricolaCampana[]
  cosechas: AgricolaCosecha[]
  labores: AgricolaLabor[]
  lotes: AgricolaLote[]
  entornoId: string
  cicloId: string
}

export function TabAgricolaCampanas({ campanas, cosechas, labores, lotes, entornoId, cicloId }: Props) {
  const [fichaCampana, setFichaCampana] = useState<AgricolaCampana | null>(null)
  const cosechasKgPorCampana = new Map<string, number>()
  for (const c of cosechas) {
    cosechasKgPorCampana.set(c.campana_id, (cosechasKgPorCampana.get(c.campana_id) ?? 0) + c.kg_cosechados)
  }

  const activas = campanas.filter((c) => c.estado === "en_crecimiento")
  const cerradas = campanas.filter((c) => c.estado !== "en_crecimiento")

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {activas.length} campaña{activas.length !== 1 ? "s" : ""} activa{activas.length !== 1 ? "s" : ""}
        </p>
        <NuevaCampanaDialog entornoId={entornoId} cicloId={cicloId} lotes={lotes} />
      </div>

      {campanas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🌾</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin campañas registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las siembras del ciclo para hacer el seguimiento.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activas.map((c) => (
              <CampanaCard
                key={c.id}
                campana={c}
                cosechasKg={cosechasKgPorCampana.get(c.id) ?? 0}
                lotes={lotes}
                entornoId={entornoId}
                cicloId={cicloId}
                onFichaClick={setFichaCampana}
              />
            ))}
          </div>

          {cerradas.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-xs text-muted-foreground hover:text-primary list-none flex items-center gap-1 pt-2">
                <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                {cerradas.length} campaña{cerradas.length !== 1 ? "s" : ""} cerrada{cerradas.length !== 1 ? "s" : ""}
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                {cerradas.map((c) => (
                  <CampanaCard
                    key={c.id}
                    campana={c}
                    cosechasKg={cosechasKgPorCampana.get(c.id) ?? 0}
                    lotes={lotes}
                    entornoId={entornoId}
                    cicloId={cicloId}
                    onFichaClick={setFichaCampana}
                  />
                ))}
              </div>
            </details>
          )}
        </>
      )}

      {fichaCampana && (
        <AgricolaCampanaFichaSheet
          campana={fichaCampana}
          cosechas={cosechas}
          labores={labores}
          open={fichaCampana !== null}
          onClose={() => setFichaCampana(null)}
        />
      )}
    </div>
  )
}
