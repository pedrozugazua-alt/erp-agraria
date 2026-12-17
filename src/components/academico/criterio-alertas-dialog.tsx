"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { SlidersHorizontal } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { clasificar, CRITERIO_DEFAULT, type CriterioAlertas, type SenalesAlumno } from "@/lib/alertas-criterio"
import { guardarCriterioAlertas } from "@/lib/actions/alertas-criterio"

function Rango({ label, ayuda, value, onChange, min, max, sufijo = "", ceroApaga = false }: {
  label: string; ayuda?: string; value: number; onChange: (n: number) => void; min: number; max: number; sufijo?: string; ceroApaga?: boolean
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-foreground">{label}</span>
        <b className="tabular text-primary">{ceroApaga && value === 0 ? "no cuenta" : `${value}${sufijo}`}</b>
      </span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
      {ayuda && <span className="text-xs text-muted-foreground">{ayuda}</span>}
    </label>
  )
}

/** Ajuste del criterio de alertas con vista previa en vivo sobre los alumnos reales. */
export function CriterioAlertasDialog({ criterio, senales }: { criterio: CriterioAlertas; senales: SenalesAlumno[] }) {
  const [open, setOpen] = useState(false)
  const [c, setC] = useState(criterio)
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
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setC(criterio) }}>
      <DialogTrigger render={
        <button type="button" title="Ajustar el criterio" aria-label="Ajustar el criterio de las alertas" className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
          <SlidersHorizontal className="size-4" />
        </button>
      } />
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Criterio de las alertas de trayectoria</DialogTitle></DialogHeader>
        <div className="sticky top-0 z-10 -mx-1 rounded-xl border border-border bg-card p-3">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            <div className="bg-danger transition-all" style={{ width: `${(cuenta.alto / total) * 100}%` }} />
            <div className="bg-warning transition-all" style={{ width: `${(cuenta.medio / total) * 100}%` }} />
            <div className="bg-success transition-all" style={{ width: `${(cuenta.ok / total) * 100}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm font-semibold">
            <span className="text-danger">{cuenta.alto} críticos</span>
            <span className="text-warning">{cuenta.medio} observación</span>
            <span className="text-success">{cuenta.ok} sin alertas</span>
          </p>
          <p className="text-xs text-muted-foreground">Vista previa con los {senales.length} alumnos activos. Cambia mientras movés los controles.</p>
        </div>

        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-danger">Crítico</h3>
          <Rango label="Faltas: crítico con más de" value={c.faltasCritico} onChange={set("faltasCritico")} min={5} max={60} sufijo="%" ayuda="Pasando este % de inasistencias es crítico por sí solo." />
          <Rango label="Señales graves juntas para crítico" value={c.senalesParaCritico} onChange={set("senalesParaCritico")} min={1} max={4} ayuda="Señales graves: las de abajo. Con 1, cualquiera sola alcanza." />
          <Rango label="Desaprobadas para señal grave" value={c.desaprobadasGrave} onChange={set("desaprobadasGrave")} min={0} max={8} ceroApaga ayuda="Materias con promedio menor a 7." />
          <Rango label="TED (discontinua) para señal grave" value={c.tedGrave} onChange={set("tedGrave")} min={0} max={6} ceroApaga />
          <Rango label="TEP (en proceso) para señal grave" value={c.tepGrave} onChange={set("tepGrave")} min={0} max={10} ceroApaga />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.recursaEsGrave} onChange={(e) => set("recursaEsGrave")(e.target.checked)} className="size-4 accent-[var(--primary)]" /> Recursar alguna materia es señal grave</label>
        </section>

        <section className="flex flex-col gap-3 border-t border-border pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-warning">En observación</h3>
          <Rango label="Faltas: observación con más de" value={c.faltasObservacion} onChange={set("faltasObservacion")} min={0} max={40} sufijo="%" />
          <Rango label="Desaprobadas para observación" value={c.desaprobadasObservacion} onChange={set("desaprobadasObservacion")} min={0} max={6} ceroApaga />
          <Rango label="TEP (en proceso) para observación" value={c.tepObservacion} onChange={set("tepObservacion")} min={0} max={8} ceroApaga />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.pendientesObservan} onChange={(e) => set("pendientesObservan")(e.target.checked)} className="size-4 accent-[var(--primary)]" /> Materias pendientes / previas ponen en observación</label>
        </section>

        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
          <button type="button" onClick={() => setC(CRITERIO_DEFAULT)} className={BOTON_SECUNDARIO}>Volver al de fábrica</button>
          <button type="button" disabled={pending} className={BOTON_PRINCIPAL}
            onClick={() => start(async () => { const r = await guardarCriterioAlertas(c); if (r.error) { toast.error(r.error); return } toast.success("Criterio guardado para toda la escuela"); setOpen(false); router.refresh() })}>
            {pending ? "Guardando…" : "Guardar para todos"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
