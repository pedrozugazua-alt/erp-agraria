"use client"

import { conCarga } from "@/lib/navegacion"
import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, ChevronLeft, Minus, Plus, Trash2, Undo2, X } from "lucide-react"
import { guardarCarga, borrarCarga } from "@/lib/actions/carga-diaria"
import { getSaldoHuevosEntorno } from "@/lib/actions/ef-compartido"
import { hoyISO, ayerISO, type ConfigCarga, type LineaDestino, type OpcionDestino } from "@/lib/carga-diaria-config"
import { cn, fmtFecha } from "@/lib/utils"
import { toast } from "sonner"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })
const PESOS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

export interface CargaFormProps {
  cfg: ConfigCarga
  entorno: { id: string; nombre: string }
  cicloId: string | null
  opciones: OpcionDestino[]
  animalesDefault: number | null
  registro: { id: string; fecha: string; turno: string | null; cantidad: number; animales: number | null; observaciones: string | null } | null
  lineasIniciales: LineaDestino[]
  destinosCompartidos: boolean
  fechasCargadas: string[]
  /** Postura: huevos que venían de antes del día elegido (saldo al día anterior). */
  saldoInicial: number | null
}

type Destino = { clave: string; cantidad: string; precio: string; nuevoNombre: string }

const diaAnterior = (iso: string) => {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() - 1)
  return d.toLocaleDateString("en-CA")
}

/** Botón de opción grande (día, turno, destino). */
function Opcion({ activo, onClick, children, className }: { activo: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cn(
        "flex min-h-14 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-base font-bold transition-colors",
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

export function CargaForm(p: CargaFormProps) {
  const { cfg, entorno, registro } = p
  const router = useRouter()
  const editando = !!registro
  const hoy = hoyISO(), ayer = ayerISO()

  const [fecha, setFecha] = useState(registro?.fecha ?? hoy)
  const [otraFecha, setOtraFecha] = useState(!!registro && registro.fecha !== hoy && registro.fecha !== ayer)
  const [turno, setTurno] = useState(registro?.turno && registro.turno !== "total" ? registro.turno : "mañana")
  const [cantidad, setCantidad] = useState(registro ? String(registro.cantidad) : "")
  const [animales, setAnimales] = useState(registro?.animales != null ? String(registro.animales) : p.animalesDefault != null ? String(p.animalesDefault) : "")
  const [obs, setObs] = useState(registro?.observaciones ?? "")
  const [saldo, setSaldo] = useState<number | null>(p.saldoInicial)
  const [destinos, setDestinos] = useState<Destino[]>(
    p.lineasIniciales.map((l) => ({ clave: l.clave, cantidad: String(l.cantidad), precio: l.precioUnitario != null ? String(l.precioUnitario) : "", nuevoNombre: "" }))
  )
  const [verTodos, setVerTodos] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState<{ id: string; resumen: string } | null>(null)
  const [pending, start] = useTransition()

  const nCantidad = Number(cantidad.replace(",", ".")) || 0
  const repartido = destinos.reduce((s, d) => s + (Number(d.cantidad.replace(",", ".")) || 0), 0)
  const disponible = (cfg.tipo === "postura" ? (saldo ?? 0) : 0) + nCantidad
  const quedan = disponible - repartido
  const yaCargado = cfg.unicoPorDia && p.fechasCargadas.includes(fecha) && fecha !== registro?.fecha
  const label = (clave: string) => p.opciones.find((o) => o.clave === clave)?.label ?? (clave === "nuevo" ? "Otro (nuevo)" : clave)

  const habituales = useMemo(() => {
    const usados = p.opciones.filter((o) => o.usos > 0).slice(0, 6)
    return usados.length >= 3 ? usados : p.opciones.slice(0, 6)
  }, [p.opciones])
  const resto = p.opciones.filter((o) => !habituales.some((h) => h.clave === o.clave))

  const elegirFecha = (f: string) => {
    setFecha(f)
    if (cfg.tipo === "postura" && f) {
      getSaldoHuevosEntorno(entorno.id, diaAnterior(f)).then((r) => setSaldo(r.saldo)).catch(() => {})
    }
  }

  const toggleDestino = (o: { clave: string; ultimoPrecio?: number | null }) => {
    setDestinos((prev) =>
      prev.some((d) => d.clave === o.clave)
        ? prev.filter((d) => d.clave !== o.clave)
        : [...prev, { clave: o.clave, cantidad: "", precio: o.ultimoPrecio != null ? String(o.ultimoPrecio) : "", nuevoNombre: "" }]
    )
  }
  const setDestino = (clave: string, campo: keyof Destino, valor: string) =>
    setDestinos((prev) => prev.map((d) => (d.clave === clave ? { ...d, [campo]: valor } : d)))
  const sumar = (clave: string, delta: number) =>
    setDestinos((prev) => prev.map((d) => d.clave === clave ? { ...d, cantidad: String(Math.max(0, (Number(d.cantidad) || 0) + delta)) } : d))

  const resumen = `${NUM.format(nCantidad)} ${cfg.unidadCorta} · ${fecha === hoy ? "hoy" : fecha === ayer ? "ayer" : fmtFecha(fecha)}${cfg.conTurno ? ` · ${turno}` : ""}`

  const guardar = () => {
    setError(null)
    if (!fecha) return setError("Elegí el día")
    if (!(nCantidad > 0)) return setError(`Poné ${cfg.pregunta.toLowerCase().replace("¿", "").replace("?", "")}`)
    if (yaCargado) return setError(`Ese día ya tiene ${cfg.nombre} cargada. Corregila desde "Lo cargado".`)
    if (quedan < 0) return setError(`Estás repartiendo ${NUM.format(-quedan)} ${cfg.unidad} de más.`)
    start(async () => {
      const r = await guardarCarga({
        tipo: cfg.tipo, entornoId: entorno.id, cicloId: p.cicloId, id: registro?.id,
        fecha, turno: cfg.conTurno ? turno : null, cantidad: nCantidad,
        animales: animales ? Number(animales) : null, observaciones: obs,
        destinos: p.destinosCompartidos ? [] : destinos.map((d) => ({
          clave: d.clave, cantidad: Number(d.cantidad.replace(",", ".")) || 0,
          precioUnitario: d.precio ? Number(d.precio.replace(",", ".")) : null, nuevoNombre: d.nuevoNombre,
        })),
      })
      if (r.error) { setError(r.error); return }
      setGuardado({ id: r.id!, resumen })
      window.scrollTo({ top: 0 })
    })
  }

  const deshacer = () => {
    if (!guardado) return
    start(async () => {
      if (editando) { conCarga(router).push(`/cargar/${entorno.id}/historial`); return }
      const r = await borrarCarga(cfg.tipo, entorno.id, guardado.id)
      if (r.error) { toast.error(r.error); return }
      toast.success("Listo, se deshizo la carga")
      setGuardado(null)
    })
  }

  const cargarOtro = () => {
    setGuardado(null); setCantidad(""); setDestinos([]); setObs(""); setError(null)
    if (editando) conCarga(router).push(`/cargar/${entorno.id}`)
    else router.refresh()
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
          <p className="text-base text-muted-foreground">{editando ? "La corrección ya figura en " : "Ya figura en "}{entorno.nombre}.</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 text-center text-lg">
          <span className="text-muted-foreground">Guardaste: </span><b className="text-foreground">{guardado.resumen}</b>
        </div>
        {!editando && (
          <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-muted p-3">
            <span className="flex-1 text-base text-foreground">¿Te equivocaste?</span>
            <Link href={`/cargar/${entorno.id}?editar=${guardado.id}`} className="flex min-h-12 items-center rounded-xl border-2 border-warning px-4 text-base font-extrabold text-warning">Corregir</Link>
            <button type="button" onClick={deshacer} disabled={pending} className="flex min-h-12 items-center gap-1 rounded-xl border-2 border-warning bg-card px-4 text-base font-extrabold text-warning disabled:opacity-50">
              <Undo2 className="size-4" /> Deshacer
            </button>
          </div>
        )}
        <div className="flex-1" />
        <button type="button" onClick={cargarOtro} className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-white">
          <Plus className="size-6" strokeWidth={2.6} /> Cargar otro
        </button>
        <Link href={`/cargar/${entorno.id}/historial`} className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-border bg-card text-lg font-bold text-foreground">Ver lo cargado</Link>
        <Link href="/dashboard" className="flex min-h-14 items-center justify-center text-base font-bold text-muted-foreground">Volver al inicio</Link>
      </div>
    )
  }

  // ── Formulario ───────────────────────────────────────────────────
  return (
    <div className="mx-auto flex max-w-lg flex-col lg:my-6 lg:max-w-2xl lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-sm">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:rounded-t-2xl">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: cfg.color }}>
          <span className="text-lg font-extrabold">{entorno.nombre.slice(0, 1)}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold leading-tight text-foreground">{editando ? `Corregir ${cfg.nombre}` : cfg.verbo}</h1>
          <p className="truncate text-sm text-muted-foreground">{entorno.nombre}</p>
        </div>
        <Link href={editando ? `/cargar/${entorno.id}/historial` : `/cargar`} className="flex min-h-11 items-center rounded-xl border-2 border-border px-3 text-sm font-bold text-foreground">
          Cancelar
        </Link>
      </header>

      <div className="flex flex-col gap-6 px-4 pb-44 pt-4">
        {/* 1. Día */}
        <section className="flex flex-col gap-2">
          <Pregunta n={1}>¿Qué día?</Pregunta>
          <div className="grid grid-cols-3 gap-2">
            <Opcion activo={!otraFecha && fecha === hoy} onClick={() => { setOtraFecha(false); elegirFecha(hoy) }}>Hoy</Opcion>
            <Opcion activo={!otraFecha && fecha === ayer} onClick={() => { setOtraFecha(false); elegirFecha(ayer) }}>Ayer</Opcion>
            <Opcion activo={otraFecha} onClick={() => setOtraFecha(true)}>Otro día</Opcion>
          </div>
          {otraFecha && (
            <input type="date" value={fecha} max={hoy} onChange={(e) => elegirFecha(e.target.value)} aria-label="Elegí el día"
              className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-lg font-semibold" />
          )}
          <p className="text-sm capitalize text-muted-foreground">{fecha ? new Date(fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }) : ""}</p>
          {yaCargado && <p className="rounded-xl bg-warning-muted px-3 py-2 text-sm font-semibold text-warning">Ese día ya está cargado. Si querés corregirlo, abrilo desde “Lo cargado”.</p>}
        </section>

        {/* 2. Turno (tambo) */}
        {cfg.conTurno && (
          <section className="flex flex-col gap-2">
            <Pregunta n={2}>¿Qué turno?</Pregunta>
            <div className="grid grid-cols-2 gap-2">
              <Opcion activo={turno === "mañana"} onClick={() => setTurno("mañana")}>Mañana</Opcion>
              <Opcion activo={turno === "tarde"} onClick={() => setTurno("tarde")}>Tarde</Opcion>
            </div>
          </section>
        )}

        {/* Cantidad */}
        <section className="flex flex-col gap-2">
          <label htmlFor="cantidad"><Pregunta n={cfg.conTurno ? 3 : 2}>{cfg.pregunta}</Pregunta></label>
          <div className="flex items-center gap-2 rounded-2xl border-2 border-border bg-card p-2">
            <button type="button" aria-label={`Restar ${cfg.paso}`} onClick={() => setCantidad(String(Math.max(0, nCantidad - cfg.paso)))}
              className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground active:bg-border"><Minus className="size-7" strokeWidth={2.6} /></button>
            <div className="min-w-0 flex-1 text-center">
              <input id="cantidad" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0"
                className="w-full bg-transparent text-center font-mono text-4xl font-semibold text-foreground outline-none" />
              <p className="text-sm text-muted-foreground">{cfg.unidad}</p>
            </div>
            <button type="button" aria-label={`Sumar ${cfg.paso}`} onClick={() => setCantidad(String(nCantidad + cfg.paso))}
              className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-primary text-white active:opacity-90"><Plus className="size-7" strokeWidth={2.6} /></button>
          </div>
          {cfg.atajo && (
            <button type="button" onClick={() => setCantidad(String(nCantidad + cfg.atajo!.valor))} className="self-start rounded-lg bg-muted px-3 py-2 text-sm font-bold text-foreground">
              + {cfg.atajo.label} ({cfg.atajo.valor})
            </button>
          )}
        </section>

        {/* Animales: viene completo con lo que hay cargado */}
        <section className="flex flex-col gap-2">
          <label htmlFor="animales"><Pregunta n={cfg.conTurno ? 4 : 3} extra="(ya viene completo)">{cfg.preguntaAnimales}</Pregunta></label>
          <input id="animales" inputMode="numeric" value={animales} onChange={(e) => setAnimales(e.target.value.replace(/\D/g, ""))}
            className="min-h-14 rounded-xl border-2 border-border bg-card px-4 font-mono text-2xl font-semibold" />
        </section>

        {/* Gallinero: lo que venía de antes */}
        {cfg.tipo === "postura" && saldo != null && (
          <section className="rounded-2xl border border-border bg-muted/60 p-4">
            <div className="flex justify-between text-base"><span className="text-muted-foreground">Venían de antes</span><b className="font-mono">{NUM.format(saldo)} huevos</b></div>
            <div className="flex justify-between text-base"><span className="text-muted-foreground">Juntados {fecha === hoy ? "hoy" : "ese día"}</span><b className="font-mono">{NUM.format(nCantidad)}</b></div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-lg"><span className="font-bold">Para repartir</span>
              <b className="font-mono">{NUM.format(disponible)} <span className="text-sm font-normal text-muted-foreground">= {Math.floor(Math.max(disponible, 0) / 30)} maples{Math.max(disponible, 0) % 30 ? ` + ${Math.max(disponible, 0) % 30}` : ""}</span></b></div>
          </section>
        )}

        {/* Destinos: varios, cada uno con su cantidad */}
        <section className="flex flex-col gap-2">
          <Pregunta n={cfg.conTurno ? 5 : 4} extra="(podés elegir varios, o ninguno)">¿A dónde fue?</Pregunta>
          {p.destinosCompartidos ? (
            <p className="rounded-xl bg-muted px-3 py-3 text-sm text-muted-foreground">Ese día tiene más de un turno cargado: los destinos son del día completo y se corrigen desde la sección Salidas del entorno.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {habituales.map((o) => (
                  <Opcion key={o.clave} activo={destinos.some((d) => d.clave === o.clave)} onClick={() => toggleDestino(o)} className="text-[15px] leading-tight">{o.label}</Opcion>
                ))}
              </div>
              {verTodos ? (
                <select
                  value=""
                  onChange={(e) => { const v = e.target.value; if (v) toggleDestino(p.opciones.find((o) => o.clave === v) ?? { clave: v }) }}
                  className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-base font-semibold"
                  aria-label="Otro destino"
                >
                  <option value="">Elegí otro destino…</option>
                  {resto.filter((o) => !destinos.some((d) => d.clave === o.clave)).map((o) => <option key={o.clave} value={o.clave}>{o.label}</option>)}
                  <option value="nuevo">+ Otro que no está en la lista</option>
                </select>
              ) : (
                <button type="button" onClick={() => setVerTodos(true)} className="min-h-12 rounded-xl border-2 border-dashed border-border text-base font-bold text-muted-foreground">+ Otro destino</button>
              )}

              {destinos.map((d) => {
                const opt = p.opciones.find((o) => o.clave === d.clave)
                const precio = Number(d.precio.replace(",", ".")) || 0
                const monto = precio * (Number(d.cantidad) || 0)
                return (
                  <div key={d.clave} className="flex flex-col gap-2 rounded-2xl border-2 border-primary/30 bg-card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-base font-extrabold text-foreground">{label(d.clave)}</p>
                      <button type="button" onClick={() => toggleDestino({ clave: d.clave })} className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-bold text-danger"><X className="size-4" /> Quitar</button>
                    </div>
                    {d.clave === "nuevo" && (
                      <input value={d.nuevoNombre} onChange={(e) => setDestino(d.clave, "nuevoNombre", e.target.value)} placeholder="¿Quién? (ej. Juan Pérez)"
                        className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
                    )}
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="Restar" onClick={() => sumar(d.clave, -(cfg.atajo?.valor ?? cfg.paso))} className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted"><Minus className="size-5" /></button>
                      <input inputMode="decimal" value={d.cantidad} onChange={(e) => setDestino(d.clave, "cantidad", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" aria-label={`Cantidad a ${label(d.clave)}`}
                        className="min-h-12 w-full min-w-0 rounded-xl border-2 border-border text-center font-mono text-2xl font-semibold" />
                      <button type="button" aria-label="Sumar" onClick={() => sumar(d.clave, cfg.atajo?.valor ?? cfg.paso)} className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted"><Plus className="size-5" /></button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {quedan > 0 && (
                        <button type="button" onClick={() => setDestino(d.clave, "cantidad", String((Number(d.cantidad) || 0) + quedan))} className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-bold text-primary">
                          + Lo que queda ({NUM.format(quedan)})
                        </button>
                      )}
                      {cfg.atajo && <span className="text-sm text-muted-foreground">{Math.floor((Number(d.cantidad) || 0) / 30)} maples{(Number(d.cantidad) || 0) % 30 ? ` + ${(Number(d.cantidad) || 0) % 30}` : ""}</span>}
                    </div>
                    {d.clave !== "stock" && d.clave !== "descarte" && d.clave !== "comedor" && (
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        Precio por {cfg.tipo === "postura" ? "huevo" : "litro"} $
                        <input inputMode="decimal" value={d.precio} onChange={(e) => setDestino(d.clave, "precio", e.target.value.replace(/[^\d.,]/g, ""))} placeholder={opt?.ultimoPrecio != null ? String(opt.ultimoPrecio) : "sin cargo"}
                          className="min-h-11 w-28 rounded-lg border-2 border-border px-2 text-base text-foreground" />
                        {monto > 0 && <b className="ml-auto text-foreground">{PESOS.format(monto)}</b>}
                      </label>
                    )}
                  </div>
                )
              })}
              {destinos.length > 0 && (
                <p className={cn("rounded-xl px-3 py-2 text-base font-bold", quedan < 0 ? "bg-danger-muted text-danger" : quedan === 0 ? "bg-success-muted text-success" : "bg-muted text-foreground")}>
                  {quedan < 0 ? `Te pasaste por ${NUM.format(-quedan)} ${cfg.unidad}` : quedan === 0 ? "Repartido todo" : `Quedan ${NUM.format(quedan)} ${cfg.unidad} sin repartir${cfg.tipo === "postura" ? " (siguen en el gallinero)" : " (quedan en el tambo)"}`}
                </p>
              )}
            </>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <label htmlFor="obs" className="text-lg font-extrabold">Algo para anotar <span className="text-sm font-medium text-muted-foreground">(opcional)</span></label>
          <input id="obs" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej: una vaca con mastitis" className="min-h-14 rounded-xl border-2 border-border bg-card px-3 text-base" />
        </section>

        {editando && (
          <Link href={`/cargar/${entorno.id}/historial`} className="flex min-h-12 items-center justify-center gap-2 text-base font-bold text-muted-foreground">
            <ChevronLeft className="size-4" /> Volver a lo cargado sin cambiar nada
          </Link>
        )}
      </div>

      {/* Guardar: siempre a la vista, con el resumen */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:left-[var(--sidebar-width,0px)]">
        <div className="mx-auto flex max-w-lg flex-col gap-2 lg:max-w-2xl">
          {error && <p className="rounded-xl bg-danger-muted px-3 py-2 text-sm font-bold text-danger">{error}</p>}
          <p className="text-center text-sm text-muted-foreground">Vas a guardar: <b className="text-foreground">{resumen}</b>{destinos.length > 0 && ` · ${destinos.length} destino${destinos.length > 1 ? "s" : ""}`}</p>
          <button type="button" onClick={guardar} disabled={pending}
            className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-white disabled:opacity-60">
            <Check className="size-6" strokeWidth={3} /> {pending ? "Guardando…" : editando ? "Guardar corrección" : `Guardar ${cfg.nombre}`}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Botón de borrar con confirmación que dice QUÉ se borra (para el historial). */
export function BorrarCargaBoton({ tipo, entornoId, id, descripcion }: { tipo: ConfigCarga["tipo"]; entornoId: string; id: string; descripcion: string }) {
  const [abierto, setAbierto] = useState(false)
  const [pending, start] = useTransition()
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-danger/30 bg-card text-base font-bold text-danger">
        <Trash2 className="size-4" /> Borrar
      </button>
      {abierto && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/45 sm:items-center sm:justify-center" onClick={() => !pending && setAbierto(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="t-borrar" onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-md flex-col gap-3 rounded-t-3xl bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-muted text-danger"><Trash2 className="size-7" /></div>
            <p id="t-borrar" className="text-center text-xl font-extrabold">¿Borrar esta carga?</p>
            <p className="rounded-xl bg-muted px-3 py-3 text-center text-base font-semibold">{descripcion}</p>
            <p className="text-center text-sm text-muted-foreground">También se borran sus destinos de ese día y se descuenta del stock.</p>
            <button type="button" disabled={pending}
              onClick={() => start(async () => {
                const r = await borrarCarga(tipo, entornoId, id)
                if (r.error) toast.error(r.error); else { toast.success("Carga borrada"); setAbierto(false) }
              })}
              className="min-h-[60px] rounded-2xl bg-danger text-lg font-extrabold text-white disabled:opacity-60">{pending ? "Borrando…" : "Sí, borrar"}</button>
            <button type="button" onClick={() => setAbierto(false)} disabled={pending} className="min-h-14 rounded-2xl border-2 border-border text-base font-bold">No, dejarla como está</button>
          </div>
        </div>
      )}
    </>
  )
}
