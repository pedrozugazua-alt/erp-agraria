"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { UserPlus, X } from "lucide-react"
import { guardarNota, guardarNotaIntensificacion, marcarCursada, gestionarAlumnoMateria } from "@/lib/actions/calificaciones"
import { BOTON_SECUNDARIO } from "@/components/ui/molde"
import { guardarNotaAvance } from "@/lib/actions/notas-avance"
import { calcularFinal, type NotaInstancia } from "@/lib/calificacion-final"
import type { Valoracion } from "@/lib/notas-avance-config"
import { NotaCell, notaStyle, fmt } from "./calificaciones-grid"
import { cn } from "@/lib/utils"

type Instancia = "1c" | "2c" | "diciembre" | "febrero"
/** Qué se está cargando: la planilla habilita solo esa columna y deja el resto a la vista. */
type Etapa = "todo" | "c1" | "c2" | "intensif" | "diciembre" | "febrero"
const VALOR: { id: Valoracion; corto: string; cls: string }[] = [
  { id: "sostenida", corto: "TEA", cls: "bg-success-muted text-success" },
  { id: "en_proceso", corto: "TEP", cls: "bg-warning-muted text-warning" },
  { id: "discontinua", corto: "TED", cls: "bg-danger-muted text-danger" },
]
const TONO = { exito: "text-success", atencion: "font-bold text-warning", riesgo: "font-bold text-danger", neutral: "text-muted-foreground" }
const TH = "border-b border-border px-2 py-2 text-center"

/** Nota de intensificación / diciembre / febrero, con la opción Ausente. */
function CeldaInstancia({ value, disabled, fila, col, onSave }: {
  value: NotaInstancia; disabled: boolean; fila: number; col: number; onSave: (n: NotaInstancia) => void
}) {
  if (value === "ausente") {
    return (
      <button type="button" disabled={disabled} onClick={() => onSave(null)} title={disabled ? "Ausente" : "Ausente — tocá para sacarlo y cargar nota"}
        className="inline-flex h-8 w-12 items-center justify-center rounded bg-danger-muted text-[11px] font-extrabold text-danger disabled:cursor-default">
        Aus.
      </button>
    )
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      <NotaCell value={value} disabled={disabled} fila={fila} col={col} onSave={onSave} />
      {!disabled && value == null && (
        <button type="button" onClick={() => onSave("ausente")} title="Marcar ausente" aria-label="Marcar ausente"
          className="h-8 rounded px-1 text-[10px] font-bold text-muted-foreground hover:bg-danger-muted hover:text-danger">A</button>
      )}
    </span>
  )
}

/** Nota grande para el celular: teclado numérico y "Siguiente" pasa al próximo casillero. */
function NotaMovil({ value, disabled, label, onSave }: { value: number | null; disabled: boolean; label: string; onSave: (n: number | null) => void }) {
  const [draft, setDraft] = useState(value != null ? fmt(value) : "")
  const [error, setError] = useState(false)
  const commit = () => {
    const t = draft.trim().replace(",", ".")
    if (t === "") { setError(false); if (value != null) onSave(null); return }
    const n = Number(t)
    if (!Number.isFinite(n) || n < 1 || n > 10) { setError(true); toast.error("La nota va de 1 a 10"); return }
    setError(false)
    if (n !== value) onSave(n)
  }
  return (
    <input data-nota-movil inputMode="decimal" enterKeyHint="next" aria-label={label} disabled={disabled} value={draft}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit} onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return
        e.preventDefault(); commit()
        const todos = [...document.querySelectorAll<HTMLInputElement>("input[data-nota-movil]:not(:disabled)")]
        todos[todos.indexOf(e.currentTarget) + 1]?.focus()
      }}
      placeholder="·"
      className={cn("h-11 w-14 shrink-0 rounded-xl border-2 bg-card text-center text-lg font-extrabold tabular outline-none focus:border-primary disabled:border-transparent disabled:bg-muted",
        error ? "border-danger" : value != null ? (value >= 7 ? "border-success/50 text-success" : "border-danger/50 text-danger") : "border-input")} />
  )
}

export interface PeriodoPlanilla { id: string; nombre: string; instanciaAvance: string; editable: boolean; avanceEditable: boolean }

/**
 * Planilla de UNA materia, como la de papel:
 *   Alumno · C/R · 1° cuatri (valoración, nota, faltas) · 2° cuatri (ídem) ·
 *   intensificación 1° y 2° · diciembre · febrero · calificación final.
 * La final y el estado salen de calcularFinal (lib/calificacion-final.ts).
 */
export function MateriaPlanilla({
  alumnos, quitados = [], candidatos = [], puedeGestionarLista = false,
  periodos, notasIniciales, intensifIniciales, avancesIniciales, faltas, recursaInicial,
  cursoId, cicloId, materiaId, puedeEditar,
}: {
  /** curso: solo para los que vienen de otro curso (recursan esta materia). */
  alumnos: { id: string; nombre: string; apellido: string; curso?: string | null }[]
  quitados?: { id: string; nombre: string; apellido: string }[]
  candidatos?: { id: string; etiqueta: string }[]
  puedeGestionarLista?: boolean
  periodos: PeriodoPlanilla[]
  notasIniciales: Record<string, number | null>      // alumno__periodo
  intensifIniciales: Record<string, NotaInstancia>   // alumno__instancia ("ausente" = no se presentó)
  avancesIniciales: Record<string, { valoracion: string | null; observaciones: string | null }> // alumno__instancia avance
  faltas: Record<string, number>                     // alumno__periodo
  recursaInicial: Record<string, boolean>
  cursoId: string
  cicloId: string
  materiaId: string
  puedeEditar: boolean
}) {
  const [notas, setNotas] = useState(notasIniciales)
  const [intensif, setIntensif] = useState(intensifIniciales)
  const [avances, setAvances] = useState(avancesIniciales)
  const [recursa, setRecursa] = useState(recursaInicial)
  const [pending, start] = useTransition()
  const router = useRouter()
  const [buscado, setBuscado] = useState("")
  const [filtro, setFiltro] = useState<"todos" | "faltan" | "sin_aprobar" | "recursantes">("todos")
  const lista = (alumnoId: string, accion: "agregar" | "quitar", ok: string) => start(async () => {
    const r = await gestionarAlumnoMateria({ cicloId, alumnoId, materiaId, accion })
    if (r?.error) { toast.error(r.error); return }
    toast.success(ok); setBuscado(""); router.refresh()
  })
  const candidato = candidatos.find((c) => c.etiqueta === buscado)
  const ordenados = useMemo(() => [...alumnos].sort((a, b) => a.apellido.localeCompare(b.apellido, "es") || a.nombre.localeCompare(b.nombre, "es")), [alumnos])
  const [p1, p2] = periodos

  const correr = (fn: () => Promise<{ error?: string } | null>) => start(async () => { const r = await fn(); if (r?.error) toast.error(r.error) })
  const guardarCuatri = (alumnoId: string, periodoId: string, nota: number | null) => {
    setNotas((p) => ({ ...p, [`${alumnoId}__${periodoId}`]: nota }))
    correr(() => guardarNota(cursoId, cicloId, alumnoId, materiaId, periodoId, nota))
  }
  const guardarIntensif = (alumnoId: string, instancia: Instancia, nota: NotaInstancia) => {
    setIntensif((p) => ({ ...p, [`${alumnoId}__${instancia}`]: nota }))
    correr(() => guardarNotaIntensificacion({ cicloId, cursoId, alumnoId, materiaId, instancia, nota: typeof nota === "number" ? nota : null, ausente: nota === "ausente" }))
  }
  const guardarAvance = (alumnoId: string, instancia: string, valoracion: Valoracion | null) => {
    const prev = avances[`${alumnoId}__${instancia}`]
    setAvances((p) => ({ ...p, [`${alumnoId}__${instancia}`]: { valoracion, observaciones: prev?.observaciones ?? null } }))
    correr(() => guardarNotaAvance({ cursoId, cicloId, materiaId, alumnoId, instancia, valoracion, observaciones: prev?.observaciones ?? null }))
  }
  const cambiarCursada = (alumnoId: string) => {
    const nuevo = !recursa[alumnoId]
    setRecursa((p) => ({ ...p, [alumnoId]: nuevo }))
    correr(() => marcarCursada({ cicloId, alumnoId, materiaId, recursa: nuevo }))
  }

  if (!p1 || !p2) return <p className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">El ciclo necesita sus 2 cuatrimestres cargados.</p>

  // Resultado de cada alumno (final, estado y qué casilleros corresponden)
  const resultados = new Map(ordenados.map((a) => {
    const g = (k: string) => intensif[`${a.id}__${k}`] ?? null
    return [a.id, calcularFinal({ c1: notas[`${a.id}__${p1.id}`] ?? null, c2: notas[`${a.id}__${p2.id}`] ?? null, i1: g("1c"), i2: g("2c"), dic: g("diciembre"), feb: g("febrero") })]
  }))
  /** Casilleros que le corresponden a un alumno en una etapa y cuántos están cargados. */
  const casilleros = (id: string, e: Etapa): { corresponde: number; cargadas: number } => {
    const r = resultados.get(id)!
    const g = (k: string) => intensif[`${id}__${k}`] ?? null
    const cuenta = (lista: [boolean, NotaInstancia][]) => ({ corresponde: lista.filter(([v]) => v).length, cargadas: lista.filter(([v, n]) => v && n != null).length })
    switch (e) {
      case "c1": return cuenta([[true, notas[`${id}__${p1.id}`] ?? null]])
      case "c2": return cuenta([[true, notas[`${id}__${p2.id}`] ?? null]])
      case "intensif": return cuenta([[r.muestra.i1, g("1c")], [r.muestra.i2, g("2c")]])
      case "diciembre": return cuenta([[r.muestra.dic, g("diciembre")]])
      case "febrero": return cuenta([[r.muestra.feb, g("febrero")]])
      default: return { corresponde: 0, cargadas: 0 }
    }
  }
  const ETAPAS: { id: Exclude<Etapa, "todo">; nombre: string; abierta: boolean }[] = [
    { id: "c1", nombre: p1.nombre, abierta: p1.editable || p1.avanceEditable },
    { id: "c2", nombre: p2.nombre, abierta: p2.editable || p2.avanceEditable },
    { id: "intensif", nombre: "Intensificación", abierta: puedeEditar },
    { id: "diciembre", nombre: "Diciembre", abierta: puedeEditar },
    { id: "febrero", nombre: "Febrero", abierta: puedeEditar },
  ]
  const totales = Object.fromEntries(ETAPAS.map((e) => {
    let corresponde = 0, cargadas = 0, alumnosConFalta = 0
    for (const a of ordenados) { const c = casilleros(a.id, e.id); corresponde += c.corresponde; cargadas += c.cargadas; if (c.cargadas < c.corresponde) alumnosConFalta++ }
    return [e.id, { corresponde, cargadas, alumnosConFalta }]
  })) as Record<Exclude<Etapa, "todo">, { corresponde: number; cargadas: number; alumnosConFalta: number }>
  // Todo habilitado a la vez (el selector de instancia se sacó: era incómodo)
  const etapa = "todo" as Etapa
  const faltaAlgo = (id: string) => ETAPAS.some((e) => { const c = casilleros(id, e.id); return c.cargadas < c.corresponde })
  const conFaltantes = ordenados.filter((a) => faltaAlgo(a.id)).length
  const habilita = (e: Exclude<Etapa, "todo">) => etapa === "todo" || etapa === e
  const resaltada = (e: Exclude<Etapa, "todo">) => etapa === e

  // Resumen de la materia
  const res = [...resultados.values()]
  const kpi = {
    aprobadas: res.filter((r) => r.final != null).length,
    intensifican: res.filter((r) => r.estado.startsWith("Intensifica")).length,
    diciembre: res.filter((r) => r.final == null && r.estado.startsWith("Va a diciembre")).length,
    febrero: res.filter((r) => r.estado === "Va a febrero" || r.estado.startsWith("No aprobó")).length,
    recursantes: ordenados.filter((a) => recursa[a.id]).length,
  }
  const visibles = ordenados.filter((a) => {
    if (filtro === "faltan") return faltaAlgo(a.id)
    if (filtro === "sin_aprobar") return resultados.get(a.id)!.final == null
    if (filtro === "recursantes") return !!recursa[a.id]
    return true
  })
  const VERDE = "bg-success-muted/40"

  const celdaCuatri = (a: { id: string }, p: PeriodoPlanilla, fila: number, col: number) => {
    const e = col === 0 ? "c1" : "c2"
    const on = habilita(e)
    const av = avances[`${a.id}__${p.instanciaAvance}`]?.valoracion as Valoracion | null | undefined
    const v = VALOR.find((x) => x.id === av)
    return (
      <>
        <td className={cn("border-l border-border px-1.5 py-1.5 text-center", resaltada(e) && VERDE)}>
          <select value={av ?? ""} disabled={!p.avanceEditable || !on} aria-label={`Valoración ${p.nombre}`}
            onChange={(e) => guardarAvance(a.id, p.instanciaAvance, (e.target.value || null) as Valoracion | null)}
            className={cn("h-8 w-[58px] cursor-pointer appearance-none rounded border-0 text-center text-xs font-bold outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-default",
              v ? v.cls : "bg-muted text-muted-foreground")}>
            <option value="">·</option>
            {VALOR.map((x) => <option key={x.id} value={x.id}>{x.corto}</option>)}
          </select>
        </td>
        <td className={cn("px-1.5 py-1.5 text-center", resaltada(e) && VERDE)}>
          <NotaCell value={notas[`${a.id}__${p.id}`] ?? null} disabled={!p.editable || !on} fila={fila} col={col} onSave={(n) => guardarCuatri(a.id, p.id, n)} />
        </td>
        <td className={cn("px-1.5 py-1.5 text-center text-xs tabular text-muted-foreground", resaltada(e) && VERDE)}>{faltas[`${a.id}__${p.id}`] ?? "—"}</td>
      </>
    )
  }

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-2 gap-2 sm:grid sm:grid-cols-5">
        {[
          { label: "Aprobadas", valor: kpi.aprobadas, sub: `de ${ordenados.length} alumnos`, cls: "text-success" },
          { label: "Intensifican", valor: kpi.intensifican, sub: "algún cuatrimestre", cls: "text-warning" },
          { label: "En diciembre", valor: kpi.diciembre, sub: "deben rendir", cls: "text-danger" },
          { label: "Febrero / previa", valor: kpi.febrero, sub: "no alcanzaron en dic.", cls: "text-danger" },
          { label: "Recursantes", valor: kpi.recursantes, sub: "en esta planilla", cls: "text-info" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-border bg-card px-3 py-2.5">
            <p className="text-xs font-semibold text-muted-foreground">{k.label}</p>
            <p className={cn("text-2xl font-extrabold tabular", k.cls)}>{k.valor}</p>
            <p className="text-[11px] text-muted-foreground">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap" role="group" aria-label="Filtrar alumnos">
        {([
          ["todos", `Todos · ${ordenados.length}`],
          ["faltan", `Les falta alguna nota · ${conFaltantes}`],
          ["sin_aprobar", `Sin aprobar · ${ordenados.length - kpi.aprobadas}`],
          ["recursantes", `Recursantes · ${kpi.recursantes}`],
        ] as [typeof filtro, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}
            className={cn("h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors",
              filtro === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50")}>
            {label}
          </button>
        ))}
      </div>

      {puedeGestionarLista && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-2">
          <input list="candidatos-materia" value={buscado} onChange={(e) => setBuscado(e.target.value)} placeholder="Agregar alumno que recursa esta materia (buscá por apellido)…"
            aria-label="Buscar alumno para agregar" className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm outline-none focus:border-primary" />
          <datalist id="candidatos-materia">{candidatos.map((c) => <option key={c.id} value={c.etiqueta} />)}</datalist>
          <button type="button" disabled={!candidato || pending} onClick={() => candidato && lista(candidato.id, "agregar", "Agregado a la materia (recursa)")} className={BOTON_SECUNDARIO}>
            <UserPlus className="size-4" /> Agregar
          </button>
          {quitados.length > 0 && (
            <details className="relative">
              <summary className="cursor-pointer list-none rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted">Quitados · {quitados.length}</summary>
              <ul className="absolute right-0 z-30 mt-1 w-72 divide-y divide-border rounded-xl border border-border bg-card shadow-lg">
                {quitados.map((q) => (
                  <li key={q.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{q.apellido}, {q.nombre}</span>
                    <button type="button" disabled={pending} onClick={() => lista(q.id, "agregar", "Vuelve a la lista")} className="text-xs font-semibold text-primary">Volver</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {alumnos.length === 0 && <p className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">No hay alumnos en esta materia.</p>}
      <div className="flex h-5 items-center">
        <span className={cn("rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground transition-opacity", pending ? "opacity-100" : "opacity-0")}>Guardando…</span>
      </div>
      {/* Celular: una tarjeta por alumno */}
      <ul className="space-y-2.5 md:hidden">
        {visibles.length === 0 && ordenados.length > 0 && <li className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Nadie en este filtro.</li>}
        {visibles.map((a) => {
          const r = resultados.get(a.id)!
          const g = (k: string) => intensif[`${a.id}__${k}`] ?? null
          const instancias = ([["1c", "Intensif. 1° C", r.muestra.i1], ["2c", "Intensif. 2° C", r.muestra.i2], ["diciembre", "Diciembre", r.muestra.dic], ["febrero", "Febrero", r.muestra.feb]] as [Instancia, string, boolean][])
            .filter(([, , ver]) => ver)
          return (
            <li key={a.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-start gap-2 border-b border-border bg-muted/40 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <Link href={`/alumnos/${a.id}`} className="block truncate text-[15px] font-bold text-foreground">{a.apellido}, {a.nombre}</Link>
                  <p className={cn("text-xs", TONO[r.tono])}>{r.estado}{a.curso ? <span className="ml-1 text-info">· de {a.curso}</span> : null}</p>
                </div>
                <button type="button" onClick={() => cambiarCursada(a.id)} disabled={!puedeGestionarLista && !puedeEditar}
                  className={cn("h-8 w-8 shrink-0 rounded-lg text-xs font-extrabold", recursa[a.id] ? "bg-danger-muted text-danger" : "bg-card text-foreground")}
                  title={recursa[a.id] ? "Recursa" : "Cursa"}>{recursa[a.id] ? "R" : "C"}</button>
                <span className={cn("flex h-8 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-extrabold tabular", r.final != null ? notaStyle(r.final) : "bg-card text-muted-foreground")} title="Calificación final">
                  {r.final != null ? fmt(r.final) : "—"}
                </span>
              </div>
              <div className="divide-y divide-border">
                {[p1, p2].map((p, k) => {
                  const av = avances[`${a.id}__${p.instanciaAvance}`]?.valoracion as Valoracion | null | undefined
                  return (
                    <div key={p.id} className="flex items-center gap-2 px-3 py-2.5">
                      <span className="w-9 shrink-0 text-xs font-bold text-muted-foreground">{k + 1}° C</span>
                      <div role="group" aria-label={`Valoración ${p.nombre}`} className="flex flex-1 gap-1">
                        {VALOR.map((x) => (
                          <button key={x.id} type="button" disabled={!p.avanceEditable} aria-pressed={av === x.id}
                            onClick={() => guardarAvance(a.id, p.instanciaAvance, av === x.id ? null : x.id)}
                            className={cn("h-11 flex-1 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-60",
                              av === x.id ? x.cls + " ring-2 ring-current/30" : "bg-muted text-muted-foreground")}>{x.corto}</button>
                        ))}
                      </div>
                      <NotaMovil value={notas[`${a.id}__${p.id}`] ?? null} disabled={!p.editable} label={`Nota ${p.nombre} de ${a.apellido}`}
                        onSave={(n) => guardarCuatri(a.id, p.id, typeof n === "number" ? n : null)} />
                      <span className="w-7 shrink-0 text-center text-[11px] leading-tight text-muted-foreground" title="Faltas">{faltas[`${a.id}__${p.id}`] ?? "—"}<br />f.</span>
                    </div>
                  )
                })}
                {instancias.map(([inst, nombre]) => (
                  <div key={inst} className="flex items-center gap-2 bg-warning-muted/30 px-3 py-2.5">
                    <span className="flex-1 text-sm font-semibold text-foreground">{nombre}</span>
                    <button type="button" disabled={!puedeEditar} aria-pressed={g(inst) === "ausente"}
                      onClick={() => guardarIntensif(a.id, inst, g(inst) === "ausente" ? null : "ausente")}
                      className={cn("h-11 rounded-xl px-3 text-xs font-extrabold", g(inst) === "ausente" ? "bg-danger text-white" : "bg-muted text-muted-foreground")}>Ausente</button>
                    <NotaMovil value={g(inst) === "ausente" ? null : (g(inst) as number | null)} disabled={!puedeEditar || g(inst) === "ausente"} label={`${nombre} de ${a.apellido}`}
                      onSave={(n) => guardarIntensif(a.id, inst, n)} />
                  </div>
                ))}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th rowSpan={2} className="sticky left-0 z-20 min-w-[210px] border-b border-r border-border bg-muted px-4 py-2 text-left">Alumno/a</th>
              <th rowSpan={2} className={cn(TH, "w-12")} title="C = cursa · R = recursa">C/R</th>
              <th colSpan={3} className={cn(TH, "border-l", resaltada("c1") && "bg-success-muted text-success")}>{p1.nombre}{!p1.editable && <span className="ml-1 normal-case tracking-normal">(cerrado)</span>}</th>
              <th colSpan={3} className={cn(TH, "border-l", resaltada("c2") && "bg-success-muted text-success")}>{p2.nombre}{!p2.editable && <span className="ml-1 normal-case tracking-normal">(cerrado)</span>}</th>
              <th colSpan={4} className={cn(TH, "border-l")}>Intensificación</th>
              <th rowSpan={2} className={cn(TH, "border-l min-w-[80px]")}>Calif. final</th>
              <th rowSpan={2} className={cn(TH, "min-w-[150px] text-left")}>Estado</th>
            </tr>
            <tr className="text-[10px]">
              <th className={cn(TH, "border-l")} title="Primera valoración preliminar (nota de avance)">Valor.</th>
              <th className={TH}>Nota</th>
              <th className={TH}>Faltas</th>
              <th className={cn(TH, "border-l")} title="Segunda valoración preliminar (nota de avance)">Valor.</th>
              <th className={TH}>Nota</th>
              <th className={TH}>Faltas</th>
              <th className={cn(TH, "border-l", resaltada("intensif") && "bg-success-muted text-success")}>1° C</th>
              <th className={cn(TH, resaltada("intensif") && "bg-success-muted text-success")}>2° C</th>
              <th className={cn(TH, resaltada("diciembre") && "bg-success-muted text-success")}>Dic.</th>
              <th className={cn(TH, resaltada("febrero") && "bg-success-muted text-success")}>Feb.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && ordenados.length > 0 && (
              <tr><td colSpan={14} className="px-4 py-8 text-center text-sm text-muted-foreground">Nadie en este filtro.</td></tr>
            )}
            {visibles.map((a, fila) => {
              const g = (k: string) => intensif[`${a.id}__${k}`] ?? null
              const r = resultados.get(a.id)!
              const intens = ([["1c", r.muestra.i1], ["2c", r.muestra.i2], ["diciembre", r.muestra.dic], ["febrero", r.muestra.feb]] as [Instancia, boolean][])
              return (
                <tr key={a.id} className="hover:bg-muted/30">
                  <td className="sticky left-0 z-10 whitespace-nowrap border-r border-border bg-card px-4 py-2 text-xs font-semibold text-foreground">
                    <span className="flex items-center gap-2">
                      <Link href={`/alumnos/${a.id}`} className="hover:text-primary hover:underline" title="Abrir la ficha del alumno">{a.apellido}, {a.nombre}</Link>
                      {a.curso && <span className="rounded bg-info-muted px-1.5 py-px text-[10px] font-bold text-info" title="Viene de otro curso: recursa esta materia">de {a.curso}</span>}
                      {puedeGestionarLista && (
                        <button type="button" disabled={pending} aria-label={`Quitar a ${a.apellido} de esta materia`} title="Quitar de esta materia (no lo da de baja de la escuela)"
                          onClick={() => { if (confirm(`¿Quitar a ${a.apellido}, ${a.nombre} de esta materia?\n\nSi se fue de la escuela, dalo de baja desde su ficha (tocando el nombre).`)) lista(a.id, "quitar", "Quitado de la materia") }}
                          className="ml-auto rounded p-1 text-muted-foreground/60 hover:bg-danger-muted hover:text-danger"><X className="size-3.5" /></button>
                      )}
                    </span>
                  </td>
                  <td className="px-1 py-1.5 text-center">
                    <button type="button" onClick={() => cambiarCursada(a.id)} title={recursa[a.id] ? "Recursa — tocá para pasar a Cursa" : "Cursa — tocá para pasar a Recursa"}
                      className={cn("h-8 w-9 rounded text-xs font-extrabold", recursa[a.id] ? "bg-danger-muted text-danger" : "bg-muted text-foreground")}>
                      {recursa[a.id] ? "R" : "C"}
                    </button>
                  </td>
                  {celdaCuatri(a, p1, fila, 0)}
                  {celdaCuatri(a, p2, fila, 1)}
                  {intens.map(([inst, ver], k) => {
                    const e = k < 2 ? "intensif" : (inst as "diciembre" | "febrero")
                    return (
                    <td key={inst} className={cn("px-1.5 py-1.5 text-center", k === 0 && "border-l border-border", resaltada(e) && VERDE)}>
                      {ver
                        ? <CeldaInstancia value={g(inst)} disabled={!puedeEditar || !habilita(e)} fila={fila} col={2 + k} onSave={(n) => guardarIntensif(a.id, inst, n)} />
                        : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                    )
                  })}
                  <td className="border-l border-border px-2 py-1.5 text-center">
                    {r.final != null ? <span className={cn("rounded px-2 py-1 text-xs font-extrabold tabular", notaStyle(r.final))}>{fmt(r.final)}</span> : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  <td className={cn("whitespace-nowrap px-2 py-1.5 text-xs", TONO[r.tono])}>{r.estado}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="hidden text-label text-muted-foreground md:block">
        C/R: tocá para cambiar entre Cursa y Recursa · Cuatrimestre con 4, 5 o 6 → intensifica ese cuatrimestre · Con 1, 2 o 3 → directo a diciembre · La intensificación se aprueba con 7 o más y su nota reemplaza a la del cuatrimestre (se promedia) · Si no aprueba va a diciembre y después a febrero (se aprueban con 4 o más): ahí la final es esa nota, sin promediar · «A» marca ausente (cuenta como no aprobada) · Si no aprueba en ninguna instancia, la final queda en 3 · Tab: al costado · Enter o ↓: abajo.
      </p>
    </div>
  )
}
