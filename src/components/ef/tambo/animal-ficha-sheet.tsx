"use client"

import { useActionState, useRef, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  editarAnimalTambo, registrarTamboSanidad, registrarTamboReproduccion,
  registrarTamboPesada, actualizarTactoTambo,
} from "@/lib/actions/tambo"
import { marcarTareaCompletada, completarDiagnosticoPreñez } from "@/lib/actions/tareas"
import { useFormDialog } from "@/hooks/use-form-dialog"
import type { TamboAnimal, TamboReproduccion, TamboSanidad, TamboPesada } from "@/lib/queries/tambo"
import type { TareaProgramada } from "@/lib/queries/tareas"

const TIPOS_SANIDAD = ["vacunacion", "desparasitacion", "tratamiento", "diagnostico", "otro"] as const
const BIOTOPOS = ["lechero", "carne", "doble_proposito"] as const
const BIOTOPO_LABEL: Record<string, string> = { lechero: "Lechero", carne: "Carne", doble_proposito: "Doble propósito" }

function inp(name: string, extra?: React.InputHTMLAttributes<HTMLInputElement> & { defaultValue?: string }) {
  return <input name={name} {...extra} className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
}
function sel(name: string, opts: { value: string; label: string }[], dv?: string) {
  return (
    <select name={name} defaultValue={dv ?? ""}
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

// ─── Sanidad ──────────────────────────────────────────────────────────────────
function NuevaSanidadTamboDialog({ animal, entornoId, cicloId }: { animal: TamboAnimal; entornoId: string; cicloId: string }) {
  const [result, action, pending] = useActionState(registrarTamboSanidad, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Sanidad registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="flex-1 py-2 text-xs font-semibold rounded-lg bg-info text-white hover:bg-info transition-colors shadow-sm">
          + Sanidad
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle>Sanidad — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="animal_id" value={animal.id} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Tipo *</label>
              {sel("tipo", [{ value: "", label: "— Seleccioná —" }, ...TIPOS_SANIDAD.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))])}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha</label>
              {inp("fecha", { type: "date", defaultValue: new Date().toISOString().split("T")[0] })}
            </div>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Descripción *</label>
            {inp("descripcion", { required: true, placeholder: "Ej: Vacuna aftosa" })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Producto</label>
              {inp("producto_veterinario", { placeholder: "Ej: Vacuna triple" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Dosis</label>
              {inp("dosis", { placeholder: "Ej: 2 ml" })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Resultado (si aplica)</label>
              {sel("resultado", [
                { value: "", label: "— Sin resultado —" },
                { value: "positivo", label: "Positivo (+)" },
                { value: "negativo", label: "Negativo (−)" },
                { value: "dudoso", label: "Dudoso" },
              ])}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
              {inp("observaciones", { placeholder: "Opcional" })}
            </div>
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-info text-white text-sm font-medium rounded-lg hover:bg-info disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Servicio ─────────────────────────────────────────────────────────────────
function NuevoServicioTamboDialog({ animal, entornoId, cicloId, toros }: {
  animal: TamboAnimal; entornoId: string; cicloId: string; toros: TamboAnimal[]
}) {
  const [result, action, pending] = useActionState(registrarTamboReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Servicio registrado")
  const partoRef = useRef<HTMLInputElement>(null)
  function handleServicio(e: React.ChangeEvent<HTMLInputElement>) {
    if (partoRef.current && e.target.value) {
      const d = new Date(e.target.value + "T12:00:00Z")
      d.setUTCDate(d.getUTCDate() + 283)
      partoRef.current.value = d.toISOString().split("T")[0]
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="flex-1 py-2 text-xs font-semibold rounded-lg bg-info text-white hover:bg-info transition-colors shadow-sm">
          + Servicio
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle>Servicio — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="madre_id" value={animal.id} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha servicio *</label>
              {inp("fecha_servicio", { type: "date", required: true, onChange: handleServicio as React.ChangeEventHandler<HTMLInputElement>, defaultValue: new Date().toISOString().split("T")[0] })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Tipo</label>
              {sel("tipo_servicio", [
                { value: "monta_natural", label: "Monta natural" },
                { value: "inseminacion_artificial", label: "Inseminación (IA)" },
              ], "monta_natural")}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Toro (si está en sistema)</label>
              {sel("toro_id", [{ value: "", label: "— Sin especificar —" }, ...toros.map((t) => ({ value: t.id, label: t.caravana + (t.nombre ? ` (${t.nombre})` : "") }))])}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Nombre toro / semen</label>
              {inp("toro_nombre", { placeholder: "Ej: NOCKOUT SEX" })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Parto esperado <span className="text-muted-foreground">· ~283 d.</span></label>
              <input ref={partoRef} name="fecha_parto_esperada" type="date"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
              {inp("observaciones", { placeholder: "Opcional" })}
            </div>
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-info text-white text-sm font-medium rounded-lg hover:bg-info disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Pesada ───────────────────────────────────────────────────────────────────
function NuevaPesadaDialog({ animal, entornoId }: { animal: TamboAnimal; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarTamboPesada, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Peso registrado")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="flex-1 py-2 text-xs font-semibold rounded-lg bg-warning text-white hover:bg-warning transition-colors shadow-sm">
          + Peso
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader><DialogTitle>Registrar peso — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="animal_id" value={animal.id} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha</label>
              {inp("fecha", { type: "date", defaultValue: new Date().toISOString().split("T")[0] })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Peso (kg) *</label>
              {inp("peso_kg", { type: "number", step: "0.5", min: "0", required: true, placeholder: "Ej: 480" })}
            </div>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { placeholder: "Opcional" })}
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-warning text-white text-sm font-medium rounded-lg hover:bg-warning disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Tacto inline ─────────────────────────────────────────────────────────────
function TactoInlineDialog({ servicio, entornoId }: { servicio: TamboReproduccion; entornoId: string }) {
  const [result, action, pending] = useActionState(actualizarTactoTambo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Tacto registrado")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-[10px] text-amber-600 hover:text-amber-700 border border-amber-300 bg-amber-50 rounded px-1.5 py-0.5 transition-colors">
          Registrar tacto
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader><DialogTitle>Tacto — {servicio.madre_caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="reproduccion_id" value={servicio.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha tacto</label>
              {inp("tacto_fecha", { type: "date", defaultValue: new Date().toISOString().split("T")[0] })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Resultado *</label>
              {sel("tacto_resultado", [
                { value: "", label: "— Seleccioná —" },
                { value: "preñada", label: "✓ Preñada" },
                { value: "vacia", label: "✗ Vacía" },
                { value: "dudoso", label: "Dudoso" },
              ])}
            </div>
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─── Editar animal ────────────────────────────────────────────────────────────
const CATEGORIAS_TAMBO = ["vaca_ordeño", "vaca_seca", "vaquillona", "ternero", "ternera", "toro", "recria"] as const
const CAT_LABEL_MAP: Record<string, string> = {
  vaca_ordeño: "Vaca en ordeño", vaca_seca: "Vaca seca", vaquillona: "Vaquillona",
  ternero: "Ternero", ternera: "Ternera", toro: "Toro", recria: "Recría",
}

function EditarAnimalTamboDialog({ animal, entornoId }: { animal: TamboAnimal; entornoId: string }) {
  const [result, action, pending] = useActionState(editarAnimalTambo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Animal actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-xs text-muted-foreground hover:text-primary border border-border rounded px-2 py-1 transition-colors">
          Editar
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar — {animal.caravana}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="animal_id" value={animal.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre</label>
              <input name="nombre" defaultValue={animal.nombre ?? ""} placeholder="Opcional"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">ID Oficial (SENASA)</label>
              <input name="id_oficial" defaultValue={animal.id_oficial ?? ""} placeholder="Ej: YJ231A010-9"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría <span className="text-red-500">*</span></label>
              <select name="categoria" defaultValue={animal.categoria} required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {CATEGORIAS_TAMBO.map((c) => (
                  <option key={c} value={c}>{CAT_LABEL_MAP[c]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza</label>
              <input name="raza" defaultValue={animal.raza ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Procedencia</label>
              <input name="procedencia" defaultValue={animal.procedencia ?? ""} placeholder="Ej: Mar y Sierra"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Biotopo</label>
              <select name="biotopo" defaultValue={animal.biotopo ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {BIOTOPOS.map((b) => <option key={b} value={b}>{BIOTOPO_LABEL[b]}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha nacimiento</label>
              <input type="date" name="fecha_nacimiento" defaultValue={animal.fecha_nacimiento ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha ingreso</label>
              <input type="date" name="fecha_ingreso" defaultValue={animal.fecha_ingreso ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={animal.observaciones ?? ""} placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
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

// ─── Fila de tarea con completado — formulario según tipo de paso ────────────
function TareaAnimalRow({ tarea, entornoId }: { tarea: TareaProgramada; entornoId: string }) {
  const [expandida, setExpandida] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const hoy = new Date().toISOString().split("T")[0]
  const vencida = !tarea.completada && tarea.fecha_prevista < hoy
  const esHoy   = tarea.fecha_prevista === hoy

  // Detectar tipo de paso según datos del protocolo
  const esMedicamento = tarea.producto_sugerido != null
  const esDiagnostico = tarea.titulo.includes("Diagnóstico") || tarea.titulo.includes("ecografía")

  async function completarMedicamento(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setGuardando(true)
    const fd = new FormData(e.currentTarget)
    fd.set("tarea_id", tarea.id)
    fd.set("entorno_id", entornoId)
    fd.set("completada", "true")
    await marcarTareaCompletada(fd)
    setGuardando(false)
    setExpandida(false)
  }

  async function completarDiagnostico(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setGuardando(true)
    const fd = new FormData(e.currentTarget)
    fd.set("tarea_id", tarea.id)
    fd.set("entorno_id", entornoId)
    fd.set("reproduccion_id", tarea.origen_id ?? "")
    await completarDiagnosticoPreñez(fd)
    setGuardando(false)
    setExpandida(false)
  }

  async function completarSimple() {
    setGuardando(true)
    const fd = new FormData()
    fd.set("tarea_id", tarea.id)
    fd.set("entorno_id", entornoId)
    fd.set("completada", "true")
    await marcarTareaCompletada(fd)
    setGuardando(false)
    setExpandida(false)
  }

  return (
    <div className={`rounded-lg border ${tarea.completada ? "border-border opacity-50" : vencida ? "border-red-200 bg-danger-muted" : esHoy ? "border-amber-200 bg-warning-muted" : "border-border bg-muted"}`}>
      <div className="flex items-start gap-2 px-2 py-1.5">
        <div className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${tarea.completada ? "bg-primary border-primary" : "border-[#9ca3af]"}`}>
          {tarea.completada && <span className="text-white text-[8px] font-bold">✓</span>}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-medium leading-snug ${tarea.completada ? "line-through text-muted-foreground" : "text-foreground"}`}>
            {tarea.titulo}
          </p>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            <span className={`text-[10px] font-mono ${vencida ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>
              {new Date(tarea.fecha_prevista + "T12:00:00Z").toLocaleDateString("es-AR")}
              {vencida && " · VENCIDA"}
              {esHoy && " · HOY"}
            </span>
            {tarea.completada && tarea.producto_aplicado && (
              <span className="text-[10px] bg-info-muted text-info px-1.5 py-0.5 rounded">
                {tarea.producto_aplicado}{tarea.dosis_aplicada ? ` · ${tarea.dosis_aplicada}` : ""}
              </span>
            )}
            {tarea.completada && tarea.observaciones && esDiagnostico && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                tarea.observaciones === "preñada" ? "bg-success-muted text-success" :
                tarea.observaciones === "vacia"   ? "bg-danger-muted text-danger" :
                "bg-warning-muted text-warning"
              }`}>
                {tarea.observaciones === "preñada" ? "✓ Preñada" :
                 tarea.observaciones === "vacia"   ? "✗ Vacía" :
                 tarea.observaciones}
              </span>
            )}
          </div>
        </div>
        {!tarea.completada && (
          <button type="button" onClick={() => setExpandida(!expandida)}
            className="text-[10px] text-muted-foreground hover:text-primary shrink-0 px-1.5 py-0.5 rounded border border-border hover:border-border transition-colors">
            {expandida ? "Cerrar" : esDiagnostico ? "Registrar" : "Completar"}
          </button>
        )}
      </div>

      {/* Formulario: medicamento */}
      {expandida && !tarea.completada && esMedicamento && (
        <form onSubmit={completarMedicamento} className="px-2 pb-2 space-y-1.5 border-t border-border pt-1.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-muted-foreground">Producto aplicado <span className="text-primary">(sugerido)</span></label>
              <input name="producto_aplicado" defaultValue={tarea.producto_sugerido ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30 mt-0.5" />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">Dosis <span className="text-primary">(sugerida)</span></label>
              <input name="dosis_aplicada" defaultValue={tarea.dosis_sugerida ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30 mt-0.5" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={guardando}
              className="px-3 py-1 bg-primary text-white text-xs rounded-lg hover:bg-primary disabled:opacity-50">
              {guardando ? "Guardando…" : "Marcar aplicada"}
            </button>
          </div>
        </form>
      )}

      {/* Formulario: diagnóstico de preñez */}
      {expandida && !tarea.completada && esDiagnostico && (
        <form onSubmit={completarDiagnostico} className="px-2 pb-2 space-y-1.5 border-t border-border pt-1.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-muted-foreground">Fecha ecografía</label>
              <input type="date" name="tacto_fecha" defaultValue={hoy}
                className="w-full rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30 mt-0.5" />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">Resultado *</label>
              <select name="tacto_resultado" required
                className="w-full rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring/30 mt-0.5">
                <option value="">— Seleccioná —</option>
                <option value="preñada">✓ Preñada</option>
                <option value="vacia">✗ Vacía</option>
                <option value="dudoso">Dudoso</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={guardando}
              className="px-3 py-1 bg-info text-white text-xs rounded-lg hover:bg-info disabled:opacity-50">
              {guardando ? "Guardando…" : "Registrar diagnóstico"}
            </button>
          </div>
        </form>
      )}

      {/* Formulario: IATF / inseminación — solo confirmar */}
      {expandida && !tarea.completada && !esMedicamento && !esDiagnostico && (
        <div className="px-2 pb-2 border-t border-border pt-1.5 flex justify-end">
          <button type="button" disabled={guardando} onClick={completarSimple}
            className="px-3 py-1 bg-primary text-white text-xs rounded-lg hover:bg-primary disabled:opacity-50">
            {guardando ? "Guardando…" : "Confirmar realizada"}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Sheet principal ──────────────────────────────────────────────────────────
const CAT_LABEL: Record<string, string> = {
  vaca_ordeño: "Vaca en ordeño", vaca_seca: "Vaca seca", vaquillona: "Vaquillona",
  ternero: "Ternero", ternera: "Ternera", toro: "Toro", recria: "Recría",
}
const CAT_STYLE: Record<string, string> = {
  vaca_ordeño: "bg-success-muted text-success", vaca_seca: "bg-warning-muted text-muted-foreground",
  vaquillona: "bg-info-muted text-info", ternero: "bg-warning-muted text-warning",
  ternera: "bg-warning-muted text-warning", toro: "bg-info-muted text-info",
  recria: "bg-muted text-muted-foreground",
}

function fmt(d: string | null) {
  if (!d) return "—"
  return new Date(d + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })
}
function edad(fn: string | null) {
  if (!fn) return null
  const m = Math.floor((Date.now() - new Date(fn).getTime()) / (1000 * 60 * 60 * 24 * 30.44))
  return m < 24 ? `${m} meses` : `${Math.floor(m / 12)} años ${m % 12}m`
}

type Evento =
  | { tipo: "servicio"; fecha: string; data: TamboReproduccion }
  | { tipo: "sanidad"; fecha: string; data: TamboSanidad }
  | { tipo: "pesada"; fecha: string; data: TamboPesada }

interface Props {
  animal: TamboAnimal
  reproduccion: TamboReproduccion[]
  sanidad: TamboSanidad[]
  pesadas?: TamboPesada[]
  todosAnimales?: TamboAnimal[]
  entornoId?: string
  cicloId?: string
  tareas?: TareaProgramada[]
  open: boolean
  onClose: () => void
}

function calcularDIM(reproduccion: TamboReproduccion[], animalId: string): number | null {
  const partos = reproduccion
    .filter((r) => r.madre_id === animalId && r.fecha_parto_real)
    .sort((a, b) => (b.fecha_parto_real ?? "").localeCompare(a.fecha_parto_real ?? ""))
  if (!partos.length) return null
  const ultimoParto = partos[0].fecha_parto_real!
  const dias = Math.floor((Date.now() - new Date(ultimoParto + "T12:00:00Z").getTime()) / (1000 * 60 * 60 * 24))
  return dias < 0 ? null : dias
}

export function TamboAnimalFichaSheet({ animal, reproduccion, sanidad, pesadas = [], todosAnimales = [], entornoId = "", cicloId = "", tareas = [], open, onClose }: Props) {
  const misServicios = reproduccion.filter((r) => r.madre_id === animal.id || r.toro_id === animal.id)
  const misPartos    = misServicios.filter((r) => r.fecha_parto_real)
  const misSanidad   = sanidad.filter((s) => s.animal_id === animal.id)
  const misPesadas   = pesadas.filter((p) => p.animal_id === animal.id)
  const dim          = calcularDIM(reproduccion, animal.id)

  const hoy = new Date().toISOString().split("T")[0]
  const repeticiones = misServicios.filter(
    (r) => r.madre_id === animal.id && !r.fecha_parto_real && r.fecha_parto_esperada && r.fecha_parto_esperada < hoy
  ).length

  const esVaca = ["vaca_ordeño", "vaca_seca", "vaquillona"].includes(animal.categoria)
  const toros  = todosAnimales.filter((a) => a.categoria === "toro" && a.activo)

  // Última pesada
  const ultimaPesada = misPesadas.length > 0 ? misPesadas.sort((a, b) => b.fecha.localeCompare(a.fecha))[0] : null

  // Unified timeline
  const eventos: Evento[] = [
    ...misServicios.map((r): Evento => ({ tipo: "servicio", fecha: r.fecha_servicio ?? r.fecha_parto_real ?? "", data: r })),
    ...misSanidad.map((s): Evento => ({ tipo: "sanidad", fecha: s.fecha, data: s })),
    ...misPesadas.map((p): Evento => ({ tipo: "pesada", fecha: p.fecha, data: p })),
  ].filter((e) => e.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <SheetTitle className="text-lg font-mono font-bold text-primary">
                  {animal.caravana}
                </SheetTitle>
                {animal.nombre && <span className="text-sm text-muted-foreground">({animal.nombre})</span>}
                {animal.id_oficial && (
                  <span className="text-xs text-muted-foreground font-mono bg-muted px-1.5 py-0.5 rounded">
                    {animal.id_oficial}
                  </span>
                )}
              </div>
              {entornoId && (
                <div className="mt-2">
                  <EditarAnimalTamboDialog animal={animal} entornoId={entornoId} />
                </div>
              )}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${CAT_STYLE[animal.categoria] ?? "bg-muted text-muted-foreground"}`}>
                  {CAT_LABEL[animal.categoria] ?? animal.categoria}
                </span>
                {animal.raza && <span className="text-xs text-muted-foreground">{animal.raza}</span>}
                {animal.fecha_nacimiento && (
                  <span className="text-xs text-muted-foreground">{edad(animal.fecha_nacimiento)}</span>
                )}
              </div>
              {(animal.procedencia || animal.biotopo) && (
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {animal.procedencia && <span className="text-xs text-muted-foreground">📍 {animal.procedencia}</span>}
                  {animal.biotopo && <span className="text-xs text-muted-foreground">· {BIOTOPO_LABEL[animal.biotopo] ?? animal.biotopo}</span>}
                </div>
              )}
              {ultimaPesada && (
                <p className="text-xs text-muted-foreground mt-1">
                  Peso: <span className="font-semibold font-mono text-foreground">{ultimaPesada.peso_kg} kg</span>
                  <span className="text-muted-foreground ml-1">({fmt(ultimaPesada.fecha)})</span>
                </p>
              )}
            </div>
          </div>
        </SheetHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 divide-x divide-border border-b border-border bg-card">
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misServicios.filter(r => r.madre_id === animal.id).length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Servicios</p>
          </div>
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">{misPartos.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Partos</p>
          </div>
          <div className={`px-3 py-3 text-center ${repeticiones > 0 ? "bg-danger-muted" : ""}`}>
            <p className={`text-2xl font-mono font-bold ${repeticiones > 0 ? "text-danger" : "text-foreground"}`}>{repeticiones}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Rep. celo</p>
          </div>
          <div className={`px-3 py-3 text-center ${dim != null && dim > 305 ? "bg-danger-muted" : ""}`}>
            <p className={`text-2xl font-mono font-bold ${dim != null && dim > 305 ? "text-amber-600" : "text-foreground"}`}>
              {dim != null ? dim : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">días lact.</p>
          </div>
        </div>

        {/* Quick actions */}
        {entornoId && cicloId && (
          <div className="flex gap-2 px-5 py-3 border-b border-border bg-card">
            <NuevaSanidadTamboDialog animal={animal} entornoId={entornoId} cicloId={cicloId} />
            {esVaca && <NuevoServicioTamboDialog animal={animal} entornoId={entornoId} cicloId={cicloId} toros={toros} />}
            <NuevaPesadaDialog animal={animal} entornoId={entornoId} />
          </div>
        )}

        {/* Tareas + Timeline — scrolleable juntos */}
        <div className="flex-1 overflow-y-auto">
        {tareas.length > 0 && (
          <div className="px-5 py-3 border-b border-border space-y-1.5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              Tareas ({tareas.filter((t) => !t.completada).length} pendientes)
            </p>
            {tareas
              .sort((a, b) => a.fecha_prevista.localeCompare(b.fecha_prevista))
              .map((t) => (
                <TareaAnimalRow key={t.id} tarea={t} entornoId={entornoId} />
              ))}
          </div>
        )}

        {/* Timeline */}
        <div className="px-5 py-4 space-y-1">
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Sin eventos registrados para este animal.</p>
          ) : (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial completo ({eventos.length} eventos)
              </p>
              {eventos.map((ev, i) => (
                <div key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      ev.tipo === "servicio" ? "bg-info" :
                      ev.tipo === "sanidad"  ? "bg-info" :
                      "bg-warning"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      {ev.tipo === "servicio" && (
                        <span className="text-[10px] bg-info-muted text-info px-1.5 py-0.5 rounded font-medium">
                          {ev.data.tipo_servicio === "inseminacion_artificial" ? "IA" :
                           ev.data.tipo_servicio === "iatf_protocolo" ? "IATF" :
                           ev.data.tipo_servicio === "monta_natural" ? "Natural" : "Servicio"}
                        </span>
                      )}
                      {ev.tipo === "sanidad" && (
                        <span className="text-[10px] bg-info-muted text-info px-1.5 py-0.5 rounded font-medium">
                          {ev.data.tipo}
                        </span>
                      )}
                      {ev.tipo === "pesada" && (
                        <span className="text-[10px] bg-warning-muted text-warning px-1.5 py-0.5 rounded font-medium">
                          pesada
                        </span>
                      )}
                    </div>

                    {ev.tipo === "servicio" && (
                      <div className="mt-0.5">
                        {(ev.data.toro_caravana || ev.data.toro_nombre) && ev.data.madre_id === animal.id && (
                          <p className="text-xs text-foreground">
                            × {ev.data.toro_nombre ?? `Toro ${ev.data.toro_caravana}`}
                          </p>
                        )}
                        {/* Tacto result */}
                        {ev.data.tacto_resultado ? (
                          <p className={`text-xs font-medium mt-0.5 ${
                            ev.data.tacto_resultado === "preñada" ? "text-success" :
                            ev.data.tacto_resultado === "vacia"   ? "text-danger" :
                            "text-amber-600"
                          }`}>
                            Tacto {ev.data.tacto_fecha ? `(${fmt(ev.data.tacto_fecha)}): ` : ": "}
                            {ev.data.tacto_resultado === "preñada" ? "✓ Preñada" :
                             ev.data.tacto_resultado === "vacia"   ? "✗ Vacía" :
                             ev.data.tacto_resultado}
                          </p>
                        ) : ev.data.madre_id === animal.id && entornoId && (
                          <div className="mt-1">
                            <TactoInlineDialog servicio={ev.data} entornoId={entornoId} />
                          </div>
                        )}
                        {ev.data.fecha_parto_real ? (
                          <p className="text-xs text-success font-medium mt-0.5">
                            ✓ Parto: {fmt(ev.data.fecha_parto_real)}
                            {ev.data.cantidad_terneros != null && ` · ${ev.data.cantidad_terneros} ternero${ev.data.cantidad_terneros !== 1 ? "s" : ""}`}
                            {ev.data.sexo_cria && ` · ${ev.data.sexo_cria}`}
                          </p>
                        ) : ev.data.fecha_parto_esperada ? (
                          <p className="text-xs text-amber-600">Parto esperado: {fmt(ev.data.fecha_parto_esperada)}</p>
                        ) : null}
                        {ev.data.fecha_destete && (
                          <p className="text-xs text-muted-foreground">Destete: {fmt(ev.data.fecha_destete)}</p>
                        )}
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
                      </div>
                    )}

                    {ev.tipo === "sanidad" && (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground">{ev.data.descripcion}</p>
                        {ev.data.producto_veterinario && (
                          <p className="text-xs text-muted-foreground">{ev.data.producto_veterinario}{ev.data.dosis ? ` · ${ev.data.dosis}` : ""}</p>
                        )}
                        {ev.data.resultado && (
                          <p className={`text-xs font-medium mt-0.5 ${
                            ev.data.resultado === "positivo" ? "text-danger" :
                            ev.data.resultado === "negativo" ? "text-success" :
                            "text-amber-600"
                          }`}>
                            Resultado: {ev.data.resultado === "positivo" ? "Positivo (+)" :
                                        ev.data.resultado === "negativo" ? "Negativo (−)" :
                                        ev.data.resultado}
                          </p>
                        )}
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
                      </div>
                    )}

                    {ev.tipo === "pesada" && (
                      <div className="mt-0.5">
                        <p className="text-xs font-semibold font-mono text-foreground">{ev.data.peso_kg} kg</p>
                        {ev.data.observaciones && (
                          <p className="text-xs text-muted-foreground italic">{ev.data.observaciones}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
        </div>{/* fin scroll container */}

        {/* Footer info */}
        <div className="px-5 py-3 border-t border-border bg-card">
          <div className="flex gap-4 text-label text-muted-foreground flex-wrap">
            {animal.fecha_ingreso && <span>Ingreso: {fmt(animal.fecha_ingreso)}</span>}
            {misPesadas.length > 0 && <span>{misPesadas.length} pesada{misPesadas.length !== 1 ? "s" : ""}</span>}
            {animal.observaciones && <span className="truncate">{animal.observaciones}</span>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
