"use client"

import { conCarga } from "@/lib/navegacion"
import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, ChevronLeft, Fuel, Minus, Pencil, Plus, Undo2, X } from "lucide-react"
import { guardarCargaCombustible, eliminarCargaCombustible } from "@/lib/actions/combustibles"
import type { CargaCombustible } from "@/lib/queries/combustibles"
import { claveDestino } from "@/lib/vehiculos-estado"
import { hoyISO, ayerISO } from "@/components/carga/piezas"
import { cn, fmtFecha } from "@/lib/utils"
import { toast } from "sonner"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })
const PESOS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const COLOR = "#7a4a12"
const PASO = 5
const DESTINOS_BASE = ["Tractores", "Pasto"]
const TIPOS = ["gasoil", "nafta"] as const

type Tipo = (typeof TIPOS)[number]
interface VehiculoOpt { id: string; nombre: string; combustible: string | null }
interface OpcionDestino { clave: string; nombre: string; vehiculoId: string | null; tipo: Tipo | null; usos: number }
/** Una línea = un destino con un tipo de combustible y sus litros. */
interface Linea { key: number; clave: string; nombre: string; vehiculoId: string | null; tipo: Tipo; litros: string }

interface Props {
  registro: CargaCombustible | null
  cargas: CargaCombustible[]
  vehiculos: VehiculoOpt[]
}

const esTipo = (t: string | null): t is Tipo => t === "nafta" || t === "gasoil"
const n = (s: string) => Number(s.replace(",", ".")) || 0
const otro = (t: Tipo): Tipo => (t === "gasoil" ? "nafta" : "gasoil")
const nombreTipo = (t: Tipo) => (t === "gasoil" ? "Gasoil" : "Nafta")
let sigKey = 1

/** Botón de opción grande (igual que en la carga de leche). */
function Opcion({ activo, onClick, children, className }: { activo: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cn(
        "flex min-h-14 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-base font-bold leading-tight transition-colors",
        activo ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground active:bg-muted",
        className
      )}
    >
      {activo && <Check className="size-4 shrink-0" strokeWidth={3} />}
      {children}
    </button>
  )
}

function Pregunta({ n, children, extra }: { n: number; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <p className="text-lg font-extrabold text-foreground">
      <span className="text-primary">{n}.</span> {children} {extra && <span className="text-sm font-medium text-muted-foreground">{extra}</span>}
    </p>
  )
}

export function CargaCombustibleForm({ registro, cargas, vehiculos }: Props) {
  const router = useRouter()
  const editando = !!registro
  const hoy = hoyISO(), ayer = ayerISO()

  // Opciones de destino: vehículos + lo ya usado, ordenado por uso.
  const opciones = useMemo(() => {
    const m = new Map<string, OpcionDestino>()
    for (const v of vehiculos) m.set(claveDestino(v.nombre), { clave: claveDestino(v.nombre), nombre: v.nombre, vehiculoId: v.id, tipo: esTipo(v.combustible) ? v.combustible : null, usos: 0 })
    // `cargas` viene de la más nueva a la más vieja: el primer tipo visto es el último usado.
    for (const c of cargas) {
      const k = claveDestino(c.destino)
      const o = m.get(k) ?? { clave: k, nombre: c.destino.trim(), vehiculoId: c.vehiculo_id, tipo: null, usos: 0 }
      o.usos++
      o.tipo ??= c.tipo
      m.set(k, o)
    }
    if (m.size < 4) for (const d of DESTINOS_BASE) if (!m.has(claveDestino(d))) m.set(claveDestino(d), { clave: claveDestino(d), nombre: d, vehiculoId: null, tipo: null, usos: 0 })
    return [...m.values()].sort((a, b) => b.usos - a.usos || a.nombre.localeCompare(b.nombre))
  }, [vehiculos, cargas])
  const habituales = opciones.slice(0, 6)
  const resto = opciones.slice(6)

  const ultimoPrecio = (t: Tipo) => cargas.find((c) => c.tipo === t && c.precio_litro != null)?.precio_litro ?? null

  const [fecha, setFecha] = useState(registro?.fecha ?? hoy)
  const [otraFecha, setOtraFecha] = useState(!!registro && registro.fecha !== hoy && registro.fecha !== ayer)
  const [lineas, setLineas] = useState<Linea[]>(registro
    ? [{ key: sigKey++, clave: claveDestino(registro.destino), nombre: registro.destino, vehiculoId: registro.vehiculo_id, tipo: registro.tipo, litros: String(registro.litros) }]
    : [])
  const [nuevo, setNuevo] = useState<string | null>(null)
  const [precios, setPrecios] = useState<Record<Tipo, string>>(() => {
    const p = { gasoil: String(ultimoPrecio("gasoil") ?? ""), nafta: String(ultimoPrecio("nafta") ?? "") }
    if (registro) p[registro.tipo] = registro.precio_litro != null ? String(registro.precio_litro) : ""
    return p
  })
  const [responsable, setResponsable] = useState(registro?.responsable ?? "")
  const [obs, setObs] = useState(registro?.observaciones ?? "")
  const [error, setError] = useState<string | null>(null)
  const [existenteServer, setExistenteServer] = useState<string | null>(null)
  const [guardado, setGuardado] = useState<{ ids: string[]; resumen: string } | null>(null)
  const [pending, start] = useTransition()

  // Una carga por día + destino + tipo: si ya existe, se corrige esa.
  const existenteDe = (l: Linea) =>
    cargas.find((c) => c.id !== registro?.id && c.fecha === fecha && c.tipo === l.tipo && claveDestino(c.destino) === l.clave)
  const repetida = (l: Linea) => lineas.some((o) => o.key !== l.key && o.clave === l.clave && o.tipo === l.tipo)
  const conflictos = lineas.filter((l) => existenteDe(l))
  const tiposUsados = TIPOS.filter((t) => lineas.some((l) => l.tipo === t))
  const totalLitros = (t: Tipo) => lineas.filter((l) => l.tipo === t).reduce((s, l) => s + n(l.litros), 0)
  const importe = tiposUsados.reduce((s, t) => s + totalLitros(t) * n(precios[t]), 0)
  const ids = new Set(lineas.map((l) => existenteDe(l)?.id))
  const delDia = cargas.filter((c) => c.fecha === fecha && c.id !== registro?.id && !ids.has(c.id))

  const nuevaLinea = (o: { clave: string; nombre: string; vehiculoId: string | null; tipo: Tipo | null }, tipo?: Tipo): Linea =>
    ({ key: sigKey++, clave: o.clave, nombre: o.nombre, vehiculoId: o.vehiculoId, tipo: tipo ?? o.tipo ?? "gasoil", litros: "" })

  const toggleDestino = (o: OpcionDestino) => {
    // Al corregir hay una sola carga: elegir otro destino la cambia.
    if (editando) {
      setLineas((prev) => prev.map((l) => ({ ...l, clave: o.clave, nombre: o.nombre, vehiculoId: o.vehiculoId })))
      return
    }
    setLineas((prev) => prev.some((l) => l.clave === o.clave) ? prev.filter((l) => l.clave !== o.clave) : [...prev, nuevaLinea(o)])
  }
  const agregarNuevo = () => {
    const nombre = nuevo?.trim()
    if (!nombre) return
    const o = { clave: claveDestino(nombre), nombre, vehiculoId: null, tipo: null }
    if (editando) setLineas((prev) => prev.map((l) => ({ ...l, ...o, tipo: l.tipo })))
    else if (!lineas.some((l) => l.clave === o.clave)) setLineas((prev) => [...prev, nuevaLinea(o)])
    setNuevo(null)
  }
  const setLinea = (key: number, cambios: Partial<Linea>) => setLineas((prev) => prev.map((l) => (l.key === key ? { ...l, ...cambios } : l)))

  const diaTxt = (f: string) => (f === hoy ? "hoy" : f === ayer ? "ayer" : fmtFecha(f))
  const resumen = `${tiposUsados.map((t) => `${NUM.format(totalLitros(t))} L de ${t}`).join(" + ") || "—"} · ${diaTxt(fecha)}`

  const guardar = () => {
    setError(null)
    setExistenteServer(null)
    if (!fecha) return setError("Elegí el día")
    if (!lineas.length) return setError("Elegí a qué le cargaste")
    const sinLitros = lineas.find((l) => !(n(l.litros) > 0))
    if (sinLitros) return setError(`Poné los litros de ${sinLitros.tipo} a ${sinLitros.nombre}`)
    const rep = lineas.find(repetida)
    if (rep) return setError(`${rep.nombre} tiene ${rep.tipo} dos veces: sumalo en una sola.`)
    if (conflictos.length) return setError("Hay cargas que ya existen ese día. Corregilas en vez de hacer otra.")
    start(async () => {
      const r = await guardarCargaCombustible({
        id: registro?.id, fecha, responsable, observaciones: obs,
        lineas: lineas.map((l) => ({
          tipo: l.tipo, destino: l.nombre, vehiculoId: l.vehiculoId, litros: n(l.litros),
          precioLitro: precios[l.tipo] ? n(precios[l.tipo]) : null,
        })),
      })
      if (r.error) { setError(r.error); setExistenteServer(r.existenteId ?? null); return }
      setGuardado({ ids: r.ids ?? [], resumen })
      window.scrollTo({ top: 0 })
    })
  }

  const deshacer = () => {
    if (!guardado) return
    start(async () => {
      for (const id of guardado.ids) {
        const r = await eliminarCargaCombustible(id)
        if (r?.error) { toast.error(r.error); return }
      }
      toast.success("Listo, se deshizo la carga")
      setGuardado(null)
      router.refresh()
    })
  }

  const cargarOtro = () => {
    if (editando) { conCarga(router).push("/cargar/combustible"); return }
    setGuardado(null); setLineas([]); setNuevo(null); setObs(""); setError(null)
    router.refresh()
  }

  // ── Pantalla "Listo" ─────────────────────────────────────────────
  if (guardado) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-lg flex-col gap-5 px-4 pb-8 pt-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-24 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30">
            <Check className="size-12" strokeWidth={3} />
          </div>
          <h1 className="font-serif text-3xl font-bold leading-tight text-foreground">¡Listo, quedó guardado!</h1>
          <p className="text-base text-muted-foreground">{editando ? "La corrección ya figura en Combustibles." : "Ya figura en Combustibles."}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 text-center text-lg">
          <span className="text-muted-foreground">Guardaste: </span><b className="text-foreground">{guardado.resumen}</b>
        </div>
        {!editando && (
          <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-muted p-3">
            <span className="flex-1 text-base text-foreground">¿Te equivocaste?</span>
            {guardado.ids.length === 1 && (
              <Link href={`/cargar/combustible?editar=${guardado.ids[0]}`} className="flex min-h-12 items-center rounded-xl border-2 border-warning px-4 text-base font-extrabold text-warning">Corregir</Link>
            )}
            <button type="button" onClick={deshacer} disabled={pending} className="flex min-h-12 items-center gap-1 rounded-xl border-2 border-warning bg-card px-4 text-base font-extrabold text-warning disabled:opacity-50">
              <Undo2 className="size-4" /> Deshacer
            </button>
          </div>
        )}
        <div className="flex-1" />
        <button type="button" onClick={cargarOtro} className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-white">
          <Plus className="size-6" strokeWidth={2.6} /> Cargar otra
        </button>
        <Link href="/combustibles" className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-border bg-card text-lg font-bold text-foreground">Ver lo cargado</Link>
        <Link href="/dashboard" className="flex min-h-14 items-center justify-center text-base font-bold text-muted-foreground">Volver al inicio</Link>
      </div>
    )
  }

  // ── Formulario ───────────────────────────────────────────────────
  return (
    <div className="mx-auto flex max-w-lg flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: COLOR }}>
          <Fuel className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold leading-tight text-foreground">{editando ? "Corregir combustible" : "Cargar combustible"}</h1>
          <p className="truncate text-sm text-muted-foreground">Nafta y gasoil</p>
        </div>
        <Link href={editando ? "/combustibles" : "/cargar"} className="flex min-h-11 items-center rounded-xl border-2 border-border px-3 text-sm font-bold text-foreground">
          Cancelar
        </Link>
      </header>

      <div className="flex flex-col gap-6 px-4 pb-44 pt-4">
        {/* 1. Día */}
        <section className="flex flex-col gap-2">
          <Pregunta n={1}>¿Qué día?</Pregunta>
          <div className="grid grid-cols-3 gap-2">
            <Opcion activo={!otraFecha && fecha === hoy} onClick={() => { setOtraFecha(false); setFecha(hoy) }}>Hoy</Opcion>
            <Opcion activo={!otraFecha && fecha === ayer} onClick={() => { setOtraFecha(false); setFecha(ayer) }}>Ayer</Opcion>
            <Opcion activo={otraFecha} onClick={() => setOtraFecha(true)}>Otro día</Opcion>
          </div>
          {otraFecha && (
            <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} aria-label="Elegí el día"
              className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-lg font-semibold" />
          )}
          <p className="text-sm capitalize text-muted-foreground">{fecha ? new Date(fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }) : ""}</p>
        </section>

        {/* 2. Destinos: varios, cada uno con su tipo y litros */}
        <section className="flex flex-col gap-2">
          <Pregunta n={2} extra={editando ? undefined : "(podés elegir varios)"}>¿A qué le cargaste?</Pregunta>
          <div className="grid grid-cols-2 gap-2">
            {habituales.map((o) => (
              <Opcion key={o.clave} activo={lineas.some((l) => l.clave === o.clave)} onClick={() => toggleDestino(o)} className="text-[15px]">{o.nombre}</Opcion>
            ))}
          </div>
          {resto.length > 0 && (
            <select
              value=""
              onChange={(e) => { const o = resto.find((x) => x.clave === e.target.value); if (o) toggleDestino(o) }}
              className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-base font-semibold"
              aria-label="Otro destino"
            >
              <option value="">Otro de la lista…</option>
              {resto.filter((o) => !lineas.some((l) => l.clave === o.clave)).map((o) => <option key={o.clave} value={o.clave}>{o.nombre}</option>)}
            </select>
          )}
          {nuevo != null ? (
            <div className="flex gap-2">
              <input autoFocus value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && agregarNuevo()} placeholder="¿A qué? (ej. Desmalezadora)"
                className="min-h-14 w-full min-w-0 rounded-xl border-2 border-primary bg-card px-3 text-base" />
              <button type="button" onClick={agregarNuevo} className="min-h-14 shrink-0 rounded-xl bg-primary px-4 text-base font-extrabold text-white">Agregar</button>
            </div>
          ) : (
            <button type="button" onClick={() => setNuevo("")} className="min-h-12 rounded-xl border-2 border-dashed border-border text-base font-bold text-muted-foreground">+ Otro que no está</button>
          )}

          {lineas.map((l) => {
            const ex = existenteDe(l)
            const tieneOtro = lineas.some((o) => o.clave === l.clave && o.tipo === otro(l.tipo))
            return (
              <div key={l.key} className={cn("flex flex-col gap-3 rounded-2xl border-2 bg-card p-3", ex || repetida(l) ? "border-warning/50" : "border-primary/30")}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base font-extrabold text-foreground">{l.nombre}</p>
                  {!editando && (
                    <button type="button" onClick={() => setLineas((prev) => prev.filter((x) => x.key !== l.key))} className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-bold text-danger"><X className="size-4" /> Quitar</button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TIPOS.map((t) => (
                    <Opcion key={t} activo={l.tipo === t} onClick={() => setLinea(l.key, { tipo: t })} className="min-h-12">{nombreTipo(t)}</Opcion>
                  ))}
                </div>
                {ex ? (
                  <div className="flex flex-col gap-2 rounded-xl bg-warning-muted p-3">
                    <p className="text-base font-bold text-foreground">
                      {diaTxt(fecha).replace(/^./, (c) => c.toUpperCase())} ya cargaste {NUM.format(ex.litros)} L de {ex.tipo} a {ex.destino}.
                    </p>
                    <p className="text-sm text-foreground">Si cargaron de nuevo, corregí esa carga y sumale los litros.</p>
                    <Link href={`/cargar/combustible?editar=${ex.id}`} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-warning text-base font-extrabold text-white">
                      <Pencil className="size-4" /> Corregir esa carga
                    </Link>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label="Restar" onClick={() => setLinea(l.key, { litros: String(Math.max(0, n(l.litros) - PASO)) })} className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted"><Minus className="size-6" /></button>
                    <div className="min-w-0 flex-1 text-center">
                      <input inputMode="decimal" value={l.litros} onChange={(e) => setLinea(l.key, { litros: e.target.value.replace(/[^\d.,]/g, "") })} placeholder="0" aria-label={`Litros de ${l.tipo} a ${l.nombre}`}
                        className="min-h-14 w-full min-w-0 rounded-xl border-2 border-border text-center font-mono text-3xl font-semibold" />
                      <p className="text-xs text-muted-foreground">litros</p>
                    </div>
                    <button type="button" aria-label="Sumar" onClick={() => setLinea(l.key, { litros: String(n(l.litros) + PASO) })} className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary text-white"><Plus className="size-6" /></button>
                  </div>
                )}
                {repetida(l) && <p className="text-sm font-bold text-warning">{l.nombre} ya tiene {l.tipo} arriba: cambiá el tipo o quitá uno.</p>}
                {!editando && !tieneOtro && (
                  <button type="button" onClick={() => setLineas((prev) => [...prev, nuevaLinea(l, otro(l.tipo))])} className="self-start rounded-lg bg-muted px-3 py-2 text-sm font-bold text-foreground">
                    + También {otro(l.tipo)}
                  </button>
                )}
              </div>
            )
          })}
        </section>

        {/* 3. Precio: uno por tipo, viene el último */}
        {tiposUsados.length > 0 && (
          <section className="flex flex-col gap-2">
            <Pregunta n={3} extra="(opcional, viene el último)">¿A cuánto el litro?</Pregunta>
            {tiposUsados.map((t) => (
              <label key={t} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-base font-bold">{nombreTipo(t)}</span>
                <span className="text-xl font-bold text-muted-foreground">$</span>
                <input inputMode="decimal" value={precios[t]} onChange={(e) => setPrecios((p) => ({ ...p, [t]: e.target.value.replace(/[^\d.,]/g, "") }))} placeholder="sin precio"
                  className="min-h-14 w-full min-w-0 rounded-xl border-2 border-border bg-card px-3 font-mono text-2xl font-semibold" />
              </label>
            ))}
            {importe > 0 && <p className="text-base text-muted-foreground">Total: <b className="text-foreground">{PESOS.format(importe)}</b></p>}
          </section>
        )}

        <section className="flex flex-col gap-2">
          <p className="text-lg font-extrabold">Algo para anotar <span className="text-sm font-medium text-muted-foreground">(opcional)</span></p>
          <input value={responsable} onChange={(e) => setResponsable(e.target.value)} placeholder="¿Quién cargó?" aria-label="Responsable" className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-base" />
          <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej: estación de ruta, ticket 1234" aria-label="Observaciones" className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-base" />
        </section>

        {delDia.length > 0 && (
          <section className="rounded-2xl border border-border bg-muted/60 p-4">
            <p className="mb-1 text-sm font-bold text-muted-foreground">Otras cargas de ese día</p>
            {delDia.map((c) => (
              <Link key={c.id} href={`/cargar/combustible?editar=${c.id}`} className="flex min-h-11 items-center justify-between gap-2 text-base">
                <span>{c.destino} <span className="text-muted-foreground">· {c.tipo}</span></span>
                <b className="font-mono">{NUM.format(c.litros)} L</b>
              </Link>
            ))}
          </section>
        )}

        {editando && (
          <Link href="/combustibles" className="flex min-h-12 items-center justify-center gap-2 text-base font-bold text-muted-foreground">
            <ChevronLeft className="size-4" /> Volver sin cambiar nada
          </Link>
        )}
      </div>

      {/* Guardar: siempre a la vista, con el resumen */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:left-[var(--sidebar-width,0px)]">
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {error && (
            <div className="flex flex-col gap-2 rounded-xl bg-danger-muted px-3 py-2 text-sm font-bold text-danger">
              {error}
              {existenteServer && <Link href={`/cargar/combustible?editar=${existenteServer}`} className="underline">Corregir esa carga</Link>}
            </div>
          )}
          <p className="text-center text-sm text-muted-foreground">Vas a guardar: <b className="text-foreground">{resumen}</b></p>
          <button type="button" onClick={guardar} disabled={pending || conflictos.length > 0}
            className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-white disabled:opacity-60">
            <Check className="size-6" strokeWidth={3} /> {pending ? "Guardando…" : editando ? "Guardar corrección" : "Guardar combustible"}
          </button>
        </div>
      </div>
    </div>
  )
}
