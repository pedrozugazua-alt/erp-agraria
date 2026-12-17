"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Delete } from "lucide-react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { APRUEBA_CUATRI, APRUEBA_DIC_FEB, APRUEBA_INTENSIF, type NotaInstancia, type ResultadoFinal } from "@/lib/calificacion-final"
import type { Valoracion } from "@/lib/notas-avance-config"
import { cn } from "@/lib/utils"

type Inst = "1c" | "2c" | "diciembre" | "febrero"
type Celda = "c1" | "c2" | Inst

interface Periodo { id: string; nombre: string; instanciaAvance: string; editable: boolean; avanceEditable: boolean }

const VALOR: { id: Valoracion; corto: string; largo: string; on: string }[] = [
  { id: "sostenida", corto: "TEA", largo: "Sostenida", on: "bg-success text-white" },
  { id: "en_proceso", corto: "TEP", largo: "En proceso", on: "bg-warning text-white" },
  { id: "discontinua", corto: "TED", largo: "Discontinua", on: "bg-danger text-white" },
]
const NOMBRE: Record<Celda, string> = {
  c1: "1° cuatrimestre", c2: "2° cuatrimestre", "1c": "Intensificación del 1° C", "2c": "Intensificación del 2° C", diciembre: "Diciembre", febrero: "Febrero",
}
const CORTO: Record<Celda, string> = { c1: "1° C", c2: "2° C", "1c": "Int 1°", "2c": "Int 2°", diciembre: "Dic", febrero: "Feb" }
const aprobDe = (c: Celda) => (c === "c1" || c === "c2" ? APRUEBA_CUATRI : c === "1c" || c === "2c" ? APRUEBA_INTENSIF : APRUEBA_DIC_FEB)
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","))

/**
 * Planilla de una materia en el celular.
 * Una línea por alumno con sus casilleros como fichas (solo los que le tocan);
 * tocar una ficha abre un panel con un teclado del 1 al 10 y, al elegir la nota,
 * pasa solo al siguiente alumno en el mismo casillero.
 */
export function PlanillaMovil({
  alumnos, p1, p2, notas, intensif, avances, faltas, recursa, resultados, puedeEditar,
  onNota, onInstancia, onValoracion,
}: {
  alumnos: { id: string; nombre: string; apellido: string; curso?: string | null }[]
  p1: Periodo
  p2: Periodo
  notas: Record<string, number | null>
  intensif: Record<string, NotaInstancia>
  avances: Record<string, { valoracion: string | null } | undefined>
  faltas: Record<string, number>
  recursa: Record<string, boolean>
  resultados: Map<string, ResultadoFinal>
  puedeEditar: boolean
  onNota: (alumnoId: string, periodoId: string, n: number | null) => void
  onInstancia: (alumnoId: string, inst: Inst, n: NotaInstancia) => void
  onValoracion: (alumnoId: string, instanciaAvance: string, v: Valoracion | null) => void
}) {
  const [sel, setSel] = useState<{ alumnoId: string; celda: Celda } | null>(null)
  const [avanzar, setAvanzar] = useState(true)

  const per = (c: "c1" | "c2") => (c === "c1" ? p1 : p2)
  const valor = (id: string, c: Celda): NotaInstancia =>
    c === "c1" || c === "c2" ? notas[`${id}__${per(c).id}`] ?? null : intensif[`${id}__${c}`] ?? null
  const valoracion = (id: string, c: "c1" | "c2") => (avances[`${id}__${per(c).instanciaAvance}`]?.valoracion ?? null) as Valoracion | null
  const leTocan = (id: string): Celda[] => {
    const m = resultados.get(id)?.muestra
    return ["c1", "c2", ...(m?.i1 ? ["1c" as const] : []), ...(m?.i2 ? ["2c" as const] : []), ...(m?.dic ? ["diciembre" as const] : []), ...(m?.feb ? ["febrero" as const] : [])]
  }
  const editable = (c: Celda) => (c === "c1" || c === "c2" ? per(c).editable : puedeEditar)

  // Siguiente / anterior alumno que tiene ese mismo casillero
  const mover = (paso: 1 | -1) => {
    if (!sel) return
    const i = alumnos.findIndex((a) => a.id === sel.alumnoId)
    for (let k = i + paso; k >= 0 && k < alumnos.length; k += paso) {
      if (leTocan(alumnos[k].id).includes(sel.celda)) { setSel({ alumnoId: alumnos[k].id, celda: sel.celda }); return }
    }
    if (paso === 1) setSel(null) // terminó la lista
  }
  const guardar = (n: NotaInstancia) => {
    if (!sel) return
    const { alumnoId, celda } = sel
    if (celda === "c1" || celda === "c2") onNota(alumnoId, per(celda).id, typeof n === "number" ? n : null)
    else onInstancia(alumnoId, celda, n)
    if (avanzar && n != null) mover(1)
  }

  const alumnoSel = sel ? alumnos.find((a) => a.id === sel.alumnoId) : null
  const posicion = sel ? alumnos.filter((a) => leTocan(a.id).includes(sel.celda)) : []
  const actual = sel && alumnoSel ? valor(alumnoSel.id, sel.celda) : null
  const aprueba = sel ? aprobDe(sel.celda) : 7

  return (
    <>
      <p className="px-1 text-xs text-muted-foreground">Tocá un casillero para cargar. Los <span className="font-semibold text-warning">naranjas</span> están vacíos.</p>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {alumnos.map((a) => {
          const r = resultados.get(a.id)
          const celdas = leTocan(a.id)
          const extra = celdas.filter((c) => c !== "c1" && c !== "c2")
          const boton = (c: Celda, grande: boolean) => {
            const v = valor(a.id, c)
            const vac = v == null
            const val = c === "c1" || c === "c2" ? valoracion(a.id, c) : null
            const ok = typeof v === "number" && v >= aprobDe(c)
            const vInfo = VALOR.find((x) => x.id === val)
            return (
              <button key={c} type="button" onClick={() => setSel({ alumnoId: a.id, celda: c })}
                className={cn("flex items-center justify-between gap-2 rounded-2xl border-2 px-3 text-left active:scale-[0.98]",
                  grande ? "h-16" : "h-14", c !== "c1" && c !== "c2" && "border-dashed",
                  vac ? "border-warning/60 bg-warning-muted/40" : ok ? "border-success/40 bg-success-muted/50" : "border-danger/40 bg-danger-muted/50")}>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-bold text-foreground">{grande ? (c === "c1" ? "1° cuatri" : "2° cuatri") : NOMBRE[c]}</span>
                  {grande && (vInfo
                    ? <span className={cn("mt-0.5 w-fit rounded-md px-1.5 py-px text-[10px] font-extrabold", vInfo.on)}>{vInfo.corto}</span>
                    : <span className="mt-0.5 text-[10px] text-muted-foreground">sin valoración</span>)}
                </span>
                <span className={cn("text-2xl font-extrabold tabular", vac ? "text-warning" : ok ? "text-success" : "text-danger")}>
                  {v === "ausente" ? "Aus." : typeof v === "number" ? fmt(v) : "·"}
                </span>
              </button>
            )
          }
          return (
            <li key={a.id} className="space-y-2 px-3 py-3">
              <div className="flex items-center gap-2">
                <Link href={`/alumnos/${a.id}`} className="min-w-0 flex-1 truncate text-[15px] font-bold text-foreground">
                  {a.apellido}, <span className="font-normal">{a.nombre}</span>
                </Link>
                {recursa[a.id] && <span className="rounded bg-danger-muted px-1.5 text-[10px] font-bold text-danger">R</span>}
                {a.curso && <span className="rounded bg-info-muted px-1.5 text-[10px] font-bold text-info">{a.curso}</span>}
                <span className="flex items-baseline gap-1 rounded-lg bg-muted px-2 py-1">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Final</span>
                  <span className={cn("text-base font-extrabold tabular", r?.final == null ? "text-muted-foreground" : r.final >= 7 ? "text-success" : r.final >= 4 ? "text-warning" : "text-danger")}>
                    {r?.final != null ? fmt(r.final) : "—"}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">{boton("c1", true)}{boton("c2", true)}</div>
              {extra.length > 0 && <div className="grid grid-cols-2 gap-2">{extra.map((c) => boton(c, false))}</div>}
              {r && r.final == null && r.estado !== "Falta un cuatrimestre" && r.estado !== "Sin notas" && (
                <p className={cn("text-xs font-semibold", r.tono === "riesgo" ? "text-danger" : r.tono === "atencion" ? "text-warning" : "text-muted-foreground")}>{r.estado}</p>
              )}
            </li>
          )
        })}
      </ul>

      <Sheet open={!!sel} onOpenChange={(o) => { if (!o) setSel(null) }}>
        <SheetContent side="bottom" className="max-h-[92dvh] gap-3 overflow-y-auto rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {sel && alumnoSel && (
            <>
              <div className="mx-auto h-1.5 w-10 rounded-full bg-muted" aria-hidden="true" />
              <div>
                <SheetTitle className="text-lg font-extrabold">{alumnoSel.apellido}, {alumnoSel.nombre}</SheetTitle>
                <p className="text-sm text-muted-foreground">
                  <b className="text-foreground">{NOMBRE[sel.celda]}</b> · aprueba con {aprueba}
                  {(sel.celda === "c1" || sel.celda === "c2") && faltas[`${alumnoSel.id}__${per(sel.celda).id}`] != null && <> · {faltas[`${alumnoSel.id}__${per(sel.celda).id}`]} faltas</>}
                </p>
                {/* Lo demás del alumno, para tenerlo a la vista */}
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  {leTocan(alumnoSel.id).filter((c) => c !== sel.celda).map((c) => {
                    const v = valor(alumnoSel.id, c)
                    return <span key={c}>{CORTO[c]}: <b className="text-foreground">{v === "ausente" ? "Aus." : typeof v === "number" ? fmt(v) : "—"}</b></span>
                  })}
                </p>
              </div>

              {(sel.celda === "c1" || sel.celda === "c2") && (() => {
                const c = sel.celda
                const p = per(c)
                const val = valoracion(alumnoSel.id, c)
                return (
                  <div>
                    <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Valoración</p>
                    <div className="grid grid-cols-3 gap-2">
                      {VALOR.map((x) => (
                        <button key={x.id} type="button" disabled={!p.avanceEditable} aria-pressed={val === x.id}
                          onClick={() => onValoracion(alumnoSel.id, p.instanciaAvance, val === x.id ? null : x.id)}
                          className={cn("flex h-12 flex-col items-center justify-center rounded-xl text-sm font-extrabold disabled:opacity-50",
                            val === x.id ? x.on : "bg-muted text-foreground")}>
                          {x.corto}<span className="text-[10px] font-medium opacity-80">{x.largo}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}

              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Nota</p>
                {!editable(sel.celda) && <p className="mb-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">🔒 Esta instancia está cerrada para cargar.</p>}
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button key={n} type="button" disabled={!editable(sel.celda)} onClick={() => guardar(n)}
                      className={cn("h-14 rounded-2xl text-xl font-extrabold tabular transition-transform active:scale-90 disabled:opacity-40",
                        actual === n ? "bg-primary text-primary-foreground" : n >= aprueba ? "bg-success-muted text-success" : "bg-danger-muted text-danger")}>
                      {n}
                    </button>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" disabled={!editable(sel.celda) || actual == null} onClick={() => guardar(null)}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-muted text-sm font-semibold text-foreground disabled:opacity-40">
                    <Delete className="size-4" /> Borrar
                  </button>
                  {sel.celda !== "c1" && sel.celda !== "c2" ? (
                    <button type="button" disabled={!editable(sel.celda)} onClick={() => guardar(actual === "ausente" ? null : "ausente")}
                      className={cn("h-11 rounded-xl text-sm font-bold disabled:opacity-40", actual === "ausente" ? "bg-danger text-white" : "bg-muted text-foreground")}>
                      {actual === "ausente" ? "Ausente ✓" : "Ausente"}
                    </button>
                  ) : <span />}
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-border pt-3">
                <button type="button" onClick={() => mover(-1)} className="flex h-11 items-center gap-1 rounded-xl bg-muted px-3 text-sm font-semibold"><ChevronLeft className="size-4" /> Anterior</button>
                <span className="flex-1 text-center text-xs text-muted-foreground">
                  {posicion.findIndex((a) => a.id === alumnoSel.id) + 1} de {posicion.length}
                  <label className="mt-0.5 flex items-center justify-center gap-1.5">
                    <input type="checkbox" checked={avanzar} onChange={(e) => setAvanzar(e.target.checked)} className="size-3.5 accent-[var(--primary)]" />
                    pasar solo al siguiente
                  </label>
                </span>
                <button type="button" onClick={() => mover(1)} className="flex h-11 items-center gap-1 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground">Siguiente <ChevronRight className="size-4" /></button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
