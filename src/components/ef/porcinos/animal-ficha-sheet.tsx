"use client"

import { useActionState, useRef, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { editarAnimalPorcino, registrarSanidad, registrarPesada, registrarReproduccion } from "@/lib/actions/porcinos"
import { useFormDialog } from "@/hooks/use-form-dialog"
import type { PorcinoAnimal, PorcinoReproduccion, PorcinoSanidad, PorcinoPesada, PorcinoPiquete } from "@/lib/queries/porcinos"

const CATEGORIAS_PORCINOS = ["madre", "padre", "lechon", "recria", "engorde", "capón", "reposicion"] as const
const TIPOS_SANIDAD = ["vacunacion", "desparasitacion", "tratamiento", "diagnostico", "otro"] as const

function inp(name: string, extra?: React.InputHTMLAttributes<HTMLInputElement> & { defaultValue?: string }) {
  return (
    <input name={name} {...extra}
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
  )
}
function sel(name: string, opts: { value: string; label: string }[], defaultVal?: string) {
  return (
    <select name={name} defaultValue={defaultVal ?? ""}
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

function EditarAnimalDialog({ animal, piquetes, entornoId }: {
  animal: PorcinoAnimal; piquetes: PorcinoPiquete[]; entornoId: string
}) {
  const [result, action, pending] = useActionState(editarAnimalPorcino, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Animal actualizado")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-xs text-muted-foreground hover:text-primary border border-border rounded px-2 py-1 transition-colors">
          Editar
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader><DialogTitle>Editar — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="animal_id" value={animal.id} />
          <input type="hidden" name="entorno_id" value={entornoId} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Nombre</label>
              {inp("nombre", { defaultValue: animal.nombre ?? "", placeholder: "Opcional" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Categoría *</label>
              {sel("categoria", CATEGORIAS_PORCINOS.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) })), animal.categoria)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Raza</label>
              {inp("raza", { defaultValue: animal.raza ?? "" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Piquete</label>
              {sel("piquete_id", [{ value: "", label: "— Sin asignar —" }, ...piquetes.map((p) => ({ value: p.id, label: p.nombre }))], animal.piquete_id ?? "")}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha nacimiento</label>
              {inp("fecha_nacimiento", { type: "date", defaultValue: animal.fecha_nacimiento ?? "" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha ingreso</label>
              {inp("fecha_ingreso", { type: "date", defaultValue: animal.fecha_ingreso ?? "" })}
            </div>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { defaultValue: animal.observaciones ?? "", placeholder: "Opcional" })}
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NuevaSanidadDialog({ animal, entornoId, cicloId }: { animal: PorcinoAnimal; entornoId: string; cicloId: string }) {
  const [result, action, pending] = useActionState(registrarSanidad, null)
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
            {inp("descripcion", { required: true, placeholder: "Ej: Vacuna PPC — Dosis 1" })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Producto veterinario</label>
              {inp("producto_veterinario", { placeholder: "Ej: Ivomec" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Dosis</label>
              {inp("dosis", { placeholder: "Ej: 2 ml/kg" })}
            </div>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { placeholder: "Opcional" })}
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

function NuevaPesadaDialog({ animal, entornoId }: { animal: PorcinoAnimal; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarPesada, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Pesada registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-2 text-xs font-medium rounded-lg border border-border bg-card text-muted-foreground hover:text-primary hover:border-primary transition-colors">
          + Pesada
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader><DialogTitle>Pesada — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="animal_id" value={animal.id} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Peso (kg) *</label>
              {inp("peso_kg", { type: "number", min: "0", step: "0.1", required: true, placeholder: "Ej: 85.5" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Fecha</label>
              {inp("fecha", { type: "date", defaultValue: new Date().toISOString().split("T")[0] })}
            </div>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { placeholder: "Opcional" })}
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NuevoServicioDialog({ animal, entornoId, cicloId, padres }: {
  animal: PorcinoAnimal; entornoId: string; cicloId: string; padres: PorcinoAnimal[]
}) {
  const [result, action, pending] = useActionState(registrarReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Servicio registrado")
  const partoRef = useRef<HTMLInputElement>(null)
  const [partoEstimado, setPartoEstimado] = useState<string>("")

  function handleServicio(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.value) {
      const d = new Date(e.target.value + "T12:00:00Z")
      d.setUTCDate(d.getUTCDate() + 114)
      const iso = d.toISOString().split("T")[0]
      if (partoRef.current) partoRef.current.value = iso
      setPartoEstimado(iso)
    } else {
      setPartoEstimado("")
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
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Padre</label>
              {sel("padre_id", [{ value: "", label: "— Sin especificar —" }, ...padres.map((p) => ({ value: p.id, label: p.caravana + (p.nombre ? ` (${p.nombre})` : "") }))])}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Tipo</label>
              {sel("tipo_servicio", [{ value: "monta_natural", label: "Monta natural" }, { value: "inseminacion", label: "Inseminación" }], "monta_natural")}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Parto esperado <span className="text-muted-foreground text-[10px]">· auto +114 días</span></label>
              <input ref={partoRef} name="fecha_parto_esperada" type="date"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          {/* Banner parto estimado */}
          {partoEstimado && (
            <div className="flex items-center gap-2 bg-warning-muted border border-amber-200 rounded-lg px-3 py-2">
              <span className="text-base">🐷</span>
              <p className="text-xs text-amber-800">
                Parto estimado: <strong>{new Date(partoEstimado + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</strong>
              </p>
            </div>
          )}
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { placeholder: "Opcional" })}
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

function NuevoPartoDialog({ animal, entornoId, cicloId }: {
  animal: PorcinoAnimal; entornoId: string; cicloId: string
}) {
  const [result, action, pending] = useActionState(registrarReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Parto registrado")
  const [agregarLechones, setAgregarLechones] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setAgregarLechones(false) }}>
      <DialogTrigger render={
        <button className="flex-1 py-2 text-xs font-semibold rounded-lg bg-primary text-white hover:bg-primary transition-colors shadow-sm">
          + Parto
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader><DialogTitle>Parto directo — {animal.caravana}</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <input type="hidden" name="madre_id" value={animal.id} />
          {agregarLechones && <input type="hidden" name="agregar_lechones" value="true" />}

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Fecha de parto *</label>
            {inp("fecha_parto_real", { type: "date", required: true, defaultValue: new Date().toISOString().split("T")[0] })}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Nacidos</label>
              {inp("cantidad_nacidos", { type: "number", min: "0", placeholder: "0" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Nacidos vivos</label>
              {inp("cantidad_nacidos_vivos", { type: "number", min: "0", placeholder: "0" })}
            </div>
            <div className="space-y-1"><label className="text-xs text-muted-foreground">Destetados</label>
              {inp("cantidad_destetados", { type: "number", min: "0", placeholder: "0" })}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Fecha destete</label>
            {inp("fecha_destete", { type: "date" })}
          </div>

          <label className="flex items-start gap-2.5 bg-muted border border-border rounded-lg px-3 py-2.5 cursor-pointer">
            <input type="checkbox" checked={agregarLechones} onChange={(e) => setAgregarLechones(e.target.checked)}
              className="accent-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-medium text-foreground">Agregar lechones al plantel</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Crea los animales con caravana provisional (L-fecha-01…). Editables después.</p>
            </div>
          </label>

          <div className="space-y-1"><label className="text-xs text-muted-foreground">Observaciones</label>
            {inp("observaciones", { placeholder: "Opcional" })}
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar parto"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const CAT_STYLE: Record<string, string> = {
  madre:      "bg-info-muted text-info",
  padre:      "bg-info-muted text-info",
  lechon:     "bg-warning-muted text-warning",
  recria:     "bg-success-muted text-success",
  engorde:    "bg-success-muted text-success",
  "capón":    "bg-muted text-muted-foreground",
  reposicion: "bg-info-muted text-info",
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
  | { tipo: "servicio"; fecha: string; data: PorcinoReproduccion }
  | { tipo: "sanidad";  fecha: string; data: PorcinoSanidad }
  | { tipo: "pesada";   fecha: string; data: PorcinoPesada }

interface Props {
  animal: PorcinoAnimal
  reproduccion: PorcinoReproduccion[]
  sanidad: PorcinoSanidad[]
  pesadas?: PorcinoPesada[]
  piquetes?: PorcinoPiquete[]
  todosAnimales?: PorcinoAnimal[]
  entornoId?: string
  cicloId?: string
  open: boolean
  onClose: () => void
  onSelectAnimal?: (animal: PorcinoAnimal) => void
}

function GenealogySection({
  animal,
  todosAnimales,
  onSelectAnimal,
}: {
  animal: PorcinoAnimal
  todosAnimales: PorcinoAnimal[]
  onSelectAnimal?: (animal: PorcinoAnimal) => void
}) {
  const madre = animal.madre_id ? todosAnimales.find((a) => a.id === animal.madre_id) : null
  const padre = animal.padre_id ? todosAnimales.find((a) => a.id === animal.padre_id) : null
  const hijos = todosAnimales.filter((a) => a.madre_id === animal.id || a.padre_id === animal.id)

  if (!madre && !padre && hijos.length === 0) return null

  function ChipAnimal({ a, label }: { a: PorcinoAnimal; label?: string }) {
    const clickable = !!onSelectAnimal
    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => onSelectAnimal?.(a)}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
          clickable
            ? "bg-card border border-border hover:border-[#7c3aed] hover:bg-info-muted transition-colors cursor-pointer"
            : "bg-card border border-border cursor-default"
        }`}
      >
        {label && <span className="text-[10px] text-muted-foreground">{label}</span>}
        <span className="font-mono font-semibold text-info">{a.caravana}</span>
        {a.nombre && <span className="text-[10px] text-muted-foreground">({a.nombre})</span>}
        <span className={`text-[9px] px-1 py-0 rounded font-medium capitalize ${CAT_STYLE[a.categoria] ?? "bg-muted text-muted-foreground"}`}>
          {a.categoria}
        </span>
      </button>
    )
  }

  // Agrupar hijos por categoría
  const hijosPorCat = new Map<string, PorcinoAnimal[]>()
  for (const h of hijos) {
    const cat = h.categoria
    if (!hijosPorCat.has(cat)) hijosPorCat.set(cat, [])
    hijosPorCat.get(cat)!.push(h)
  }

  return (
    <div className="border-b border-border bg-card px-5 py-3 space-y-2">
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Genealogía</p>

      {(madre || padre) && (
        <div className="flex flex-wrap gap-1.5 items-center">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Padres:</span>
          {madre && <ChipAnimal a={madre} label="♀" />}
          {padre && <ChipAnimal a={padre} label="♂" />}
          {!madre && !padre && <span className="text-xs text-muted-foreground">Sin registrar</span>}
        </div>
      )}

      {hijos.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
            Hijos ({hijos.length})
          </p>
          {Array.from(hijosPorCat.entries()).map(([cat, lista]) => (
            <div key={cat} className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[10px] text-muted-foreground capitalize">{cat}s:</span>
              {lista.map((h) => <ChipAnimal key={h.id} a={h} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function PorcinoAnimalFichaSheet({
  animal, reproduccion, sanidad, pesadas = [], piquetes = [], todosAnimales = [],
  entornoId = "", cicloId = "", open, onClose, onSelectAnimal,
}: Props) {
  const misServicios = reproduccion.filter((r) => r.madre_id === animal.id || r.padre_id === animal.id)
  const misPartos    = misServicios.filter((r) => r.madre_id === animal.id && r.fecha_parto_real)
  const misSanidad   = sanidad.filter((s) => s.animal_id === animal.id)
  const misPesadas   = pesadas.filter((p) => p.animal_id === animal.id)

  const hoy = new Date().toISOString().split("T")[0]
  const repeticiones = misServicios.filter(
    (r) => r.madre_id === animal.id && !r.fecha_parto_real && r.fecha_parto_esperada && r.fecha_parto_esperada < hoy
  ).length

  const esMadre = animal.categoria === "madre"
  const padres  = todosAnimales.filter((a) => a.categoria === "padre" && a.activo)

  const eventos: Evento[] = [
    ...misServicios.map((r): Evento => ({ tipo: "servicio", fecha: r.fecha_servicio ?? r.fecha_parto_real ?? "", data: r })),
    ...misSanidad.map((s): Evento  => ({ tipo: "sanidad",  fecha: s.fecha, data: s })),
    ...misPesadas.map((p): Evento  => ({ tipo: "pesada",   fecha: p.fecha, data: p })),
  ].filter((e) => e.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SheetTitle className="text-lg font-mono font-bold text-info">
                {animal.caravana}
                {animal.nombre && <span className="text-sm text-muted-foreground font-normal ml-2">({animal.nombre})</span>}
              </SheetTitle>
              {entornoId && (
                <div className="mt-2">
                  <EditarAnimalDialog animal={animal} piquetes={piquetes} entornoId={entornoId} />
                </div>
              )}
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize ${CAT_STYLE[animal.categoria] ?? "bg-muted text-muted-foreground"}`}>
                  {animal.categoria}
                </span>
                <span className="text-xs text-muted-foreground capitalize">{animal.sexo}</span>
                {animal.raza && <span className="text-xs text-muted-foreground">{animal.raza}</span>}
                {animal.fecha_nacimiento && (
                  <span className="text-xs text-muted-foreground">{edad(animal.fecha_nacimiento)}</span>
                )}
              </div>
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
          <div className="px-3 py-3 text-center">
            <p className="text-2xl font-mono font-bold text-foreground">
              {animal.ultimo_peso != null ? animal.ultimo_peso : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">kg último</p>
          </div>
        </div>

        {/* Quick actions */}
        {entornoId && cicloId && (
          <div className="flex gap-2 px-5 py-3 border-b border-border bg-card">
            <NuevaSanidadDialog animal={animal} entornoId={entornoId} cicloId={cicloId} />
            {esMadre && <NuevoServicioDialog animal={animal} entornoId={entornoId} cicloId={cicloId} padres={padres} />}
            {esMadre && <NuevoPartoDialog animal={animal} entornoId={entornoId} cicloId={cicloId} />}
          </div>
        )}

        {/* Genealogía */}
        <GenealogySection animal={animal} todosAnimales={todosAnimales} onSelectAnimal={onSelectAnimal} />

        {/* Timeline */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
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
                      ev.tipo === "servicio" ? "bg-info"
                      : ev.tipo === "pesada" ? "bg-primary"
                      : "bg-info"
                    }`} />
                    {i < eventos.length - 1 && <div className="w-px flex-1 bg-muted mt-1" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">{fmt(ev.fecha)}</span>
                      {ev.tipo === "servicio" ? (
                        (ev.data as PorcinoReproduccion).fecha_servicio
                          ? <span className="text-[10px] bg-info-muted text-info px-1.5 py-0.5 rounded font-medium">Servicio</span>
                          : <span className="text-[10px] bg-success-muted text-success px-1.5 py-0.5 rounded font-medium">Parto directo</span>
                      ) : ev.tipo === "pesada" ? (
                        <span className="text-[10px] bg-success-muted text-success px-1.5 py-0.5 rounded font-medium">Pesada</span>
                      ) : (
                        <span className="text-[10px] bg-info-muted text-info px-1.5 py-0.5 rounded font-medium capitalize">
                          {(ev.data as PorcinoSanidad).tipo}
                        </span>
                      )}
                    </div>
                    {ev.tipo === "servicio" ? (
                      <div className="mt-0.5">
                        {(ev.data as PorcinoReproduccion).padre_caravana && (ev.data as PorcinoReproduccion).madre_id === animal.id && (
                          <p className="text-xs text-foreground">× Padre {(ev.data as PorcinoReproduccion).padre_caravana}</p>
                        )}
                        {(ev.data as PorcinoReproduccion).fecha_parto_real ? (
                          <p className="text-xs text-success font-medium">
                            ✓ Parto: {fmt((ev.data as PorcinoReproduccion).fecha_parto_real)}
                            {(ev.data as PorcinoReproduccion).cantidad_nacidos != null && ` · ${(ev.data as PorcinoReproduccion).cantidad_nacidos} nacidos`}
                            {(ev.data as PorcinoReproduccion).cantidad_nacidos_vivos != null && ` (${(ev.data as PorcinoReproduccion).cantidad_nacidos_vivos} vivos)`}
                            {(ev.data as PorcinoReproduccion).cantidad_destetados != null && ` · ${(ev.data as PorcinoReproduccion).cantidad_destetados} destetados`}
                          </p>
                        ) : (ev.data as PorcinoReproduccion).fecha_parto_esperada ? (
                          <p className="text-xs text-amber-600">Parto esperado: {fmt((ev.data as PorcinoReproduccion).fecha_parto_esperada)}</p>
                        ) : null}
                        {(ev.data as PorcinoReproduccion).fecha_destete && (
                          <p className="text-xs text-muted-foreground">Destete: {fmt((ev.data as PorcinoReproduccion).fecha_destete)}</p>
                        )}
                        {(ev.data as PorcinoReproduccion).observaciones && (
                          <p className="text-xs text-muted-foreground italic">{(ev.data as PorcinoReproduccion).observaciones}</p>
                        )}
                      </div>
                    ) : ev.tipo === "pesada" ? (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground font-semibold font-mono">
                          {(ev.data as PorcinoPesada).peso_kg} kg
                        </p>
                        {(ev.data as PorcinoPesada).observaciones && (
                          <p className="text-xs text-muted-foreground italic">{(ev.data as PorcinoPesada).observaciones}</p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        <p className="text-xs text-foreground">{(ev.data as PorcinoSanidad).descripcion}</p>
                        {(ev.data as PorcinoSanidad).producto_veterinario && (
                          <p className="text-xs text-muted-foreground">{(ev.data as PorcinoSanidad).producto_veterinario}{(ev.data as PorcinoSanidad).dosis ? ` · ${(ev.data as PorcinoSanidad).dosis}` : ""}</p>
                        )}
                        {(ev.data as PorcinoSanidad).observaciones && (
                          <p className="text-xs text-muted-foreground italic">{(ev.data as PorcinoSanidad).observaciones}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border bg-card">
          <div className="flex gap-4 text-label text-muted-foreground">
            {animal.piquete_nombre && <span>Piquete: {animal.piquete_nombre}</span>}
            {animal.fecha_ingreso && <span>Ingreso: {fmt(animal.fecha_ingreso)}</span>}
            {animal.observaciones && <span className="truncate">{animal.observaciones}</span>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
