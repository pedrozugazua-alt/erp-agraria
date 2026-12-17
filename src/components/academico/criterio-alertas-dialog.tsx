"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Minus, Plus, SlidersHorizontal } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { clasificar, CRITERIO_SUGERIDO, type CriterioAlertas, type SenalesAlumno } from "@/lib/alertas-criterio"
import { guardarCriterioAlertas } from "@/lib/actions/alertas-criterio"
import { cn } from "@/lib/utils"

/** Número que se cambia con − / +. En 0 la regla "no cuenta". */
function Num({ value, onChange, min = 0, max, paso = 1, sufijo = "", apagable = false }: {
  value: number; onChange: (n: number) => void; min?: number; max: number; paso?: number; sufijo?: string; apagable?: boolean
}) {
  return (
    <span className="inline-flex items-center rounded-lg border border-border bg-card align-middle">
      <button type="button" aria-label="Menos" disabled={value <= min} onClick={() => onChange(Math.max(min, value - paso))} className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"><Minus className="size-3.5" /></button>
      <b className="min-w-10 text-center tabular text-primary">{apagable && value === 0 ? "—" : `${value}${sufijo}`}</b>
      <button type="button" aria-label="Más" disabled={value >= max} onClick={() => onChange(Math.min(max, value + paso))} className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"><Plus className="size-3.5" /></button>
    </span>
  )
}

function Regla({ activa, children }: { activa: boolean; children: React.ReactNode }) {
  return <li className={cn("flex flex-wrap items-center gap-2 text-sm", !activa && "text-muted-foreground line-through decoration-muted-foreground/40")}>{children}</li>
}

/** Criterio de alertas escrito como reglas, con la cuenta de alumnos en vivo. */
export function CriterioAlertasDialog({ criterio, senales }: { criterio: CriterioAlertas; senales: SenalesAlumno[] }) {
  const [open, setOpen] = useState(false)
  // Cada regla alcanza sola. Si nunca se guardó con este panel (criterio viejo de
  // "señales juntas"), arranca de los valores sugeridos.
  const inicial = criterio.senalesParaCritico === 1 ? criterio : CRITERIO_SUGERIDO
  const [c, setC] = useState<CriterioAlertas>(inicial)
  const [pending, start] = useTransition()
  const router = useRouter()
  const set = <K extends keyof CriterioAlertas>(k: K) => (v: CriterioAlertas[K]) => setC((p) => ({ ...p, [k]: v }))

  const cuenta = useMemo(() => {
    let alto = 0, medio = 0
    for (const s of senales) { const n = clasificar(s, c).nivel; if (n === "alto") alto++; else if (n === "medio") medio++ }
    return { alto, medio, ok: senales.length - alto - medio }
  }, [c, senales])
  const total = senales.length || 1

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setC(inicial) }}>
      <DialogTrigger render={
        <button type="button" title="Cómo se calcula / cambiar" aria-label="Cómo se calcula el semáforo de trayectorias" className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          <SlidersHorizontal className="size-3.5" /> Cómo se calcula
        </button>
      } />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>¿Cuándo un alumno está en alerta?</DialogTitle></DialogHeader>

        <div className="sticky top-0 z-10 -mx-1 rounded-xl border border-border bg-card p-3">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            <div className="bg-danger transition-all" style={{ width: `${(cuenta.alto / total) * 100}%` }} />
            <div className="bg-warning transition-all" style={{ width: `${(cuenta.medio / total) * 100}%` }} />
            <div className="bg-success transition-all" style={{ width: `${(cuenta.ok / total) * 100}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm font-semibold">
            <span className="text-danger">{cuenta.alto} críticos</span>
            <span className="text-warning">{cuenta.medio} en observación</span>
            <span className="text-success">{cuenta.ok} sin alertas</span>
          </p>
          <p className="text-xs text-muted-foreground">Así quedarían los {senales.length} alumnos con estas reglas. Cambiá un número y se recalcula.</p>
        </div>

        <section className="rounded-xl border border-danger/30 p-3">
          <p className="mb-2 text-sm"><b className="text-danger">🔴 Crítico</b> si cumple <b>cualquiera</b> de estas:</p>
          <ul className="flex flex-col gap-2">
            <Regla activa>falta más del <Num value={c.faltasCritico} onChange={set("faltasCritico")} min={5} max={60} paso={5} sufijo="%" /></Regla>
            <Regla activa={c.desaprobadasGrave > 0}>tiene <Num value={c.desaprobadasGrave} onChange={set("desaprobadasGrave")} max={10} apagable /> o más materias desaprobadas</Regla>
            <Regla activa={c.tedGrave > 0}>tiene <Num value={c.tedGrave} onChange={set("tedGrave")} max={10} apagable /> o más TED</Regla>
            <Regla activa={c.tepGrave > 0}>tiene <Num value={c.tepGrave} onChange={set("tepGrave")} max={12} apagable /> o más TEP</Regla>
            <Regla activa={c.recursaEsGrave}><label className="flex items-center gap-2"><input type="checkbox" checked={c.recursaEsGrave} onChange={(e) => set("recursaEsGrave")(e.target.checked)} className="size-4 accent-[var(--primary)]" /> recursa alguna materia</label></Regla>
          </ul>
        </section>

        <section className="rounded-xl border border-warning/30 p-3">
          <p className="mb-2 text-sm"><b className="text-warning">🟡 En observación</b> si no es crítico, pero cumple <b>cualquiera</b> de estas:</p>
          <ul className="flex flex-col gap-2">
            <Regla activa>falta más del <Num value={c.faltasObservacion} onChange={set("faltasObservacion")} min={0} max={50} paso={5} sufijo="%" /></Regla>
            <Regla activa={c.desaprobadasObservacion > 0}>tiene <Num value={c.desaprobadasObservacion} onChange={set("desaprobadasObservacion")} max={10} apagable /> o más materias desaprobadas</Regla>
            <Regla activa={c.tepObservacion > 0}>tiene <Num value={c.tepObservacion} onChange={set("tepObservacion")} max={10} apagable /> o más TEP</Regla>
            <Regla activa={c.pendientesObservan}><label className="flex items-center gap-2"><input type="checkbox" checked={c.pendientesObservan} onChange={(e) => set("pendientesObservan")(e.target.checked)} className="size-4 accent-[var(--primary)]" /> debe alguna materia (pendiente o previa)</label></Regla>
          </ul>
        </section>

        <p className="text-sm"><b className="text-success">🟢 Sin alertas:</b> no cumple ninguna de las anteriores.</p>
        <p className="text-xs text-muted-foreground">Desaprobada = promedio menor a 7 en la materia. TED / TEP = valoraciones de las notas de avance. Con «—» esa regla no se usa.</p>

        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
          <button type="button" onClick={() => setC(CRITERIO_SUGERIDO)} className={BOTON_SECUNDARIO}>Valores sugeridos</button>
          <button type="button" disabled={pending} className={BOTON_PRINCIPAL}
            onClick={() => start(async () => { const r = await guardarCriterioAlertas(c); if (r.error) { toast.error(r.error); return } toast.success("Guardado: así se calcula para toda la escuela"); setOpen(false); router.refresh() })}>
            {pending ? "Guardando…" : "Guardar para todos"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
