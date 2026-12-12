"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Wrench, Trash2, ArrowRightLeft } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { corregirAvance, corregirCalificacion, moverMateriaAlumno, quitarMateriaAlumno } from "@/lib/actions/correccion-notas"
import { INSTANCIAS_AVANCE, VALORACIONES, type Valoracion } from "@/lib/notas-avance-config"
import type { MateriaEstadoRow, PeriodoCol } from "@/lib/queries/alumno-academico"
import { cn } from "@/lib/utils"

const CORTO: Record<Valoracion, string> = { sostenida: "TEA", en_proceso: "TEP", discontinua: "TED" }

export interface MateriaOpcion { id: string; nombre: string; anios: number[] }

export function CorregirMateriaDialog({ alumnoId, cicloId, row, periodos, catalogo, anioCurso }: {
  alumnoId: string
  cicloId: string
  row: MateriaEstadoRow
  periodos: PeriodoCol[]
  catalogo: MateriaOpcion[]
  anioCurso: number | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const [destino, setDestino] = useState("")
  const [confirmarQuitar, setConfirmarQuitar] = useState(false)

  const correr = (fn: () => Promise<{ error?: string; ok?: string } | null>, okMsg: string, cerrar = false) =>
    start(async () => {
      const r = await fn()
      if (r?.error) { toast.error(r.error); return }
      toast.success(r?.ok ?? okMsg)
      if (cerrar) setOpen(false)
      router.refresh()
    })

  // Primero las materias del año del curso
  const opciones = [...catalogo].filter((m) => m.id !== row.materia_id).sort((a, b) => {
    const ea = anioCurso != null && a.anios.includes(anioCurso) ? 0 : 1
    const eb = anioCurso != null && b.anios.includes(anioCurso) ? 0 : 1
    return ea - eb || a.nombre.localeCompare(b.nombre)
  })

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setConfirmarQuitar(false) }}>
      <DialogTrigger render={
        <button type="button" title="Corregir notas de esta materia"
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-warning-muted hover:text-warning">
          <Wrench className="size-3.5" />
        </button>
      } />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Corregir · {row.materia_nombre}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {row.materia_anio ? `Materia de ${row.materia_anio}° año` : "Sin año"}{anioCurso ? ` · el alumno cursa ${anioCurso}°` : ""}
          </p>
        </DialogHeader>

        {/* Notas de avance */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notas de avance</h3>
          {INSTANCIAS_AVANCE.map((inst) => {
            const actual = row.avances[inst.id] ?? null
            return (
              <div key={inst.id} className="flex items-center gap-2">
                <span className="w-24 text-sm text-foreground">{inst.label}</span>
                <div className="flex gap-1">
                  {VALORACIONES.map((v) => (
                    <button key={v.id} type="button" disabled={pending}
                      onClick={() => actual !== v.id && correr(() => corregirAvance({ alumnoId, cicloId, materiaId: row.materia_id, instancia: inst.id, valoracion: v.id }), `${inst.label}: ${CORTO[v.id]}`)}
                      className={cn("h-10 w-14 rounded-lg border text-sm font-semibold transition-colors", actual === v.id ? v.active : v.idle)}>
                      {CORTO[v.id]}
                    </button>
                  ))}
                  <button type="button" disabled={pending || !actual} title="Borrar esta nota"
                    onClick={() => correr(() => corregirAvance({ alumnoId, cicloId, materiaId: row.materia_id, instancia: inst.id, valoracion: null }), `${inst.label} borrada`)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-danger-muted hover:text-danger disabled:opacity-30">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </section>

        {/* Calificaciones */}
        {periodos.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Calificaciones</h3>
            {periodos.map((p) => {
              const actual = row.notas_periodo[p.id] ?? null
              return (
                <form key={`${p.id}-${actual}`} className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const raw = String(new FormData(e.currentTarget).get("nota") ?? "").replace(",", ".").trim()
                    const nota = raw === "" ? null : Number(raw)
                    if (nota === actual) return
                    correr(() => corregirCalificacion({ alumnoId, cicloId, materiaId: row.materia_id, periodoId: p.id, nota }), nota == null ? `${p.nombre}: nota borrada` : `${p.nombre}: ${nota}`)
                  }}>
                  <label htmlFor={`nota-${p.id}`} className="w-24 text-sm text-foreground">{p.nombre}</label>
                  <input id={`nota-${p.id}`} name="nota" inputMode="decimal" defaultValue={actual ?? ""} placeholder="—"
                    className="h-10 w-20 rounded-lg border border-border bg-card px-3 text-center font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
                  <Button type="submit" variant="outline" size="sm" disabled={pending}>Guardar</Button>
                  <span className="text-label text-muted-foreground">vacío = borrar</span>
                </form>
              )
            })}
          </section>
        )}

        {/* Mover */}
        <section className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <ArrowRightLeft className="size-3.5" /> Está en la materia equivocada
          </h3>
          <p className="text-xs text-muted-foreground">Pasa todas sus notas, estado e intensificaciones de esta materia a otra.</p>
          <div className="flex flex-wrap gap-2">
            <select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Materia destino"
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-2">
              <option value="">— elegir materia —</option>
              {opciones.map((m) => (
                <option key={m.id} value={m.id}>{m.nombre}{m.anios.length ? ` (${m.anios.join("°, ")}°)` : ""}</option>
              ))}
            </select>
            <Button disabled={!destino || pending} onClick={() => correr(() => moverMateriaAlumno({ alumnoId, cicloId, desde: row.materia_id, hacia: destino }), "Movido", true)}>
              Mover
            </Button>
          </div>
        </section>

        {/* Quitar */}
        <section className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">¿No corresponde esta materia? Se borra todo lo cargado en ella para este alumno.</p>
          {confirmarQuitar ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmarQuitar(false)}>Cancelar</Button>
              <Button size="sm" disabled={pending} className="bg-danger text-white hover:bg-danger/90"
                onClick={() => correr(() => quitarMateriaAlumno({ alumnoId, cicloId, materiaId: row.materia_id }), "Materia quitada", true)}>
                Sí, quitar
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="text-danger" onClick={() => setConfirmarQuitar(true)}>
              <Trash2 className="size-4" /> Quitar materia
            </Button>
          )}
        </section>
      </DialogContent>
    </Dialog>
  )
}
