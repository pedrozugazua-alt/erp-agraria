"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { StatusChip } from "@/components/ui/status-chip"
import { Baby, HeartPulse, Skull, Syringe, Scissors, PackageOpen, Pencil, Trash2, Undo2, Check, ChevronDown, X } from "lucide-react"
import {
  registrarParto, editarParto, borrarParto, agregarLechon, registrarServicio, editarServicio, borrarServicio,
  registrarBajas, editarBaja, deshacerBaja, registrarDestete, deshacerDestete, registrarSanidadGrupo,
  editarSanidadGrupo, borrarSanidadGrupo, registrarFaenaVenta, borrarFaenaGrupo, guardarAnimal, borrarAnimal,
} from "@/lib/actions/chiquero"
import type { Chiquero, Animal, Evento } from "@/lib/queries/chiquero"
import { cn } from "@/lib/utils"
import { Pregunta, Opcion, Fecha, Contador, Guardar, hoyISO } from "@/components/carga/piezas"
import { toast } from "sonner"

// Copias locales (un client component no importa de lib/queries en runtime)
const MOTIVOS: { v: string; l: string }[] = [
  { v: "murio", l: "Murió" }, { v: "aplastado", l: "Aplastado por la madre" }, { v: "enfermedad", l: "Enfermedad" },
  { v: "descarte", l: "Descarte" }, { v: "otro", l: "Otro" },
]
const CAT: Record<string, string> = { madre: "Madre", padre: "Padrillo", lechon: "Lechón", recria: "Recría", engorde: "Engorde", "capón": "Capón", reposicion: "Reposición" }
const nom = (a: Animal) => (a.nombre ? `${a.caravana} · ${a.nombre}` : a.caravana)
const corto = (a: Animal) => a.caravana.replace(/^L-[^-]+-\d{4}-/, "N° ")

type Modal =
  | { t: "parto"; madreId?: string }
  | { t: "servicio"; madreId?: string }
  | { t: "baja"; ids?: string[] }
  | { t: "destete"; partoId: string; titulo: string; n: number }
  | { t: "sanidad"; ids?: string[] }
  | { t: "faena"; ids?: string[] }
  | { t: "animal"; animal?: Animal }
  | { t: "editarEvento"; ev: Evento }
  | null

interface Props {
  data: Chiquero; entornoId: string; cicloId: string | null; puedeEditar: boolean
  /** Sección "Reproducción": solo madres con su historia, servicio y parto. */
  soloReproduccion?: boolean
}

/** Elegir uno o varios animales, agrupados como se piensa en el chiquero. */
function ElegirAnimales({ data, value, onChange, filtro }: { data: Chiquero; value: string[]; onChange: (ids: string[]) => void; filtro?: (a: Animal) => boolean }) {
  const ok = filtro ?? (() => true)
  const grupos: { titulo: string; animales: Animal[] }[] = [
    ...data.camadas.map((c) => ({ titulo: `Lechones de ${c.madre ? nom(c.madre) : "camada"} (día ${c.diasDeVida})`, animales: c.vivos.filter(ok) })),
    { titulo: "Recría y engorde", animales: data.otros.filter(ok) },
    { titulo: "Madres", animales: data.madres.map((m) => m.animal).filter(ok) },
    { titulo: "Padrillos", animales: data.padrillos.filter(ok) },
  ].filter((g) => g.animales.length)
  const sel = new Set(value)
  const toggle = (id: string) => onChange(sel.has(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className="flex flex-col gap-3">
      {grupos.map((g) => {
        const todos = g.animales.every((a) => sel.has(a.id))
        return (
          <div key={g.titulo} className="rounded-2xl border border-border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{g.titulo}</p>
              <button type="button" onClick={() => onChange(todos ? value.filter((id) => !g.animales.some((a) => a.id === id)) : [...new Set([...value, ...g.animales.map((a) => a.id)])])}
                className="rounded-lg bg-muted px-2.5 py-1.5 text-xs font-bold">{todos ? "Ninguno" : `Todos (${g.animales.length})`}</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {g.animales.map((a) => (
                <button key={a.id} type="button" onClick={() => toggle(a.id)} aria-pressed={sel.has(a.id)}
                  className={cn("flex min-h-11 items-center gap-1 rounded-xl border-2 px-3 text-sm font-bold", sel.has(a.id) ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>
                  {sel.has(a.id) && <Check className="size-3.5" strokeWidth={3} />}{a.categoria === "lechon" ? corto(a) : nom(a)}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {!grupos.length && <p className="text-sm text-muted-foreground">No hay animales para elegir.</p>}
      <p className="text-sm font-bold text-foreground">{value.length ? `${value.length} elegido${value.length > 1 ? "s" : ""}` : "Tocá los animales"}</p>
    </div>
  )
}

// ── Formularios de cada evento ─────────────────────────────────────────
function FormParto({ data, p, cerrar, madreInicial }: { data: Chiquero; p: Props; cerrar: () => void; madreInicial?: string }) {
  const [madre, setMadre] = useState(madreInicial ?? data.madres.find((m) => m.estado === "preñada")?.animal.id ?? "")
  const [fecha, setFecha] = useState(hoyISO())
  const [vivos, setVivos] = useState(10)
  const [muertos, setMuertos] = useState(0)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Pregunta>¿Qué cerda parió?</Pregunta>
        <div className="grid grid-cols-2 gap-2">
          {data.madres.map((m) => <Opcion key={m.animal.id} activo={madre === m.animal.id} onClick={() => setMadre(m.animal.id)}>{nom(m.animal)}</Opcion>)}
        </div>
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Contador label="¿Cuántos nacieron vivos?" value={vivos} onChange={setVivos} />
      <Contador label="¿Cuántos nacieron muertos?" value={muertos} onChange={setMuertos} />
      <p className="rounded-xl bg-muted px-3 py-2 text-sm">Se van a crear <b>{vivos} lechones</b> en la camada de esta cerda. Después podés dar de baja o agregar de a uno.</p>
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await registrarParto({ entornoId: p.entornoId, cicloId: p.cicloId, madreId: madre, fecha, vivos, muertos })
        if (r.error) toast.error(r.error); else { toast.success(`Parto anotado: ${vivos} lechones`); cerrar() }
      })}>Guardar parto</Guardar>
    </div>
  )
}

function FormServicio({ data, p, cerrar, madreInicial }: { data: Chiquero; p: Props; cerrar: () => void; madreInicial?: string }) {
  const [madre, setMadre] = useState(madreInicial ?? "")
  const [padre, setPadre] = useState(data.padrillos[0]?.id ?? "")
  const [fecha, setFecha] = useState(hoyISO())
  const [repite, setRepite] = useState(false)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Pregunta>¿Qué cerda?</Pregunta>
        <div className="grid grid-cols-2 gap-2">
          {data.madres.map((m) => <Opcion key={m.animal.id} activo={madre === m.animal.id} onClick={() => setMadre(m.animal.id)}>{nom(m.animal)}</Opcion>)}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Pregunta>¿Qué pasó?</Pregunta>
        <div className="grid grid-cols-2 gap-2">
          <Opcion activo={!repite} onClick={() => setRepite(false)}>Se sirvió</Opcion>
          <Opcion activo={repite} onClick={() => setRepite(true)}>Repitió celo y se volvió a servir</Opcion>
        </div>
      </div>
      {data.padrillos.length > 0 && (
        <div className="flex flex-col gap-2">
          <Pregunta>¿Con qué padrillo?</Pregunta>
          <div className="grid grid-cols-2 gap-2">
            {data.padrillos.map((a) => <Opcion key={a.id} activo={padre === a.id} onClick={() => setPadre(a.id)}>{nom(a)}</Opcion>)}
            <Opcion activo={padre === ""} onClick={() => setPadre("")}>Inseminación / otro</Opcion>
          </div>
        </div>
      )}
      <Fecha value={fecha} onChange={setFecha} />
      <p className="rounded-xl bg-muted px-3 py-2 text-sm">Parto esperado a los 114 días. A los 21 días te avisamos para mirar si repite celo.</p>
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await registrarServicio({ entornoId: p.entornoId, cicloId: p.cicloId, madreId: madre, padreId: padre || null, fecha, repiteCelo: repite })
        if (r.error) toast.error(r.error); else { toast.success("Servicio anotado"); cerrar() }
      })}>Guardar servicio</Guardar>
    </div>
  )
}

function FormBaja({ data, p, cerrar, idsIniciales }: { data: Chiquero; p: Props; cerrar: () => void; idsIniciales?: string[] }) {
  const [ids, setIds] = useState<string[]>(idsIniciales ?? [])
  const [motivo, setMotivo] = useState("murio")
  const [fecha, setFecha] = useState(hoyISO())
  const [obs, setObs] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Cuál o cuáles?</Pregunta><ElegirAnimales data={data} value={ids} onChange={setIds} /></div>
      <div className="flex flex-col gap-2">
        <Pregunta>¿Qué pasó?</Pregunta>
        <div className="grid grid-cols-2 gap-2">{MOTIVOS.map((m) => <Opcion key={m.v} activo={motivo === m.v} onClick={() => setMotivo(m.v)}>{m.l}</Opcion>)}</div>
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Algo para anotar (opcional)" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
      <Guardar peligro pending={pending} onClick={() => start(async () => {
        const r = await registrarBajas({ entornoId: p.entornoId, animalIds: ids, fecha, motivo, observaciones: obs })
        if (r.error) toast.error(r.error); else { toast.success(`Baja anotada (${ids.length})`); cerrar() }
      })}>Dar de baja {ids.length ? `(${ids.length})` : ""}</Guardar>
      <p className="text-center text-sm text-muted-foreground">Para vender o faenar usá “Faena o venta”.</p>
    </div>
  )
}

function FormDestete({ p, cerrar, partoId, n }: { p: Props; cerrar: () => void; partoId: string; n: number }) {
  const [fecha, setFecha] = useState(hoyISO())
  const [peso, setPeso] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl bg-muted px-3 py-3 text-base">Se destetan los <b>{n} lechones vivos</b> de la camada. Pasan a <b>Recría</b>.</p>
      <Fecha value={fecha} onChange={setFecha} />
      <label className="flex flex-col gap-2"><Pregunta>Peso promedio (kg, opcional)</Pregunta>
        <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="Ej: 6,5" className="min-h-12 rounded-xl border-2 border-border px-3 text-lg" />
      </label>
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await registrarDestete({ entornoId: p.entornoId, partoId, fecha, pesoPromedio: peso ? Number(peso.replace(",", ".")) : null })
        if (r.error) toast.error(r.error); else { toast.success("Destete anotado"); cerrar() }
      })}>Guardar destete</Guardar>
    </div>
  )
}

const SANIDAD = [
  { v: "desparasitacion", l: "Desparasitar" }, { v: "vacunacion", l: "Vacunar" }, { v: "hierro", l: "Hierro" }, { v: "tratamiento", l: "Curar / tratamiento" },
]
function FormSanidad({ data, p, cerrar, idsIniciales }: { data: Chiquero; p: Props; cerrar: () => void; idsIniciales?: string[] }) {
  const [ids, setIds] = useState<string[]>(idsIniciales ?? [])
  const [tipo, setTipo] = useState("desparasitacion")
  const [desc, setDesc] = useState("")
  const [prod, setProd] = useState("")
  const [dosis, setDosis] = useState("")
  const [fecha, setFecha] = useState(hoyISO())
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Qué se hizo?</Pregunta>
        <div className="grid grid-cols-2 gap-2">{SANIDAD.map((s) => <Opcion key={s.v} activo={tipo === s.v} onClick={() => setTipo(s.v)}>{s.l}</Opcion>)}</div>
      </div>
      <div className="flex flex-col gap-2"><Pregunta>¿A quiénes?</Pregunta><ElegirAnimales data={data} value={ids} onChange={setIds} /></div>
      <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="¿Contra qué / para qué? (ej: parásitos internos)" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
      <div className="grid grid-cols-2 gap-2">
        <input value={prod} onChange={(e) => setProd(e.target.value)} placeholder="Producto" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
        <input value={dosis} onChange={(e) => setDosis(e.target.value)} placeholder="Dosis" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await registrarSanidadGrupo({ entornoId: p.entornoId, cicloId: p.cicloId, animalIds: ids, fecha, tipo, descripcion: desc || SANIDAD.find((s) => s.v === tipo)!.l, producto: prod, dosis })
        if (r.error) toast.error(r.error); else { toast.success(`Anotado a ${ids.length} animal${ids.length > 1 ? "es" : ""}`); cerrar() }
      })}>Guardar {ids.length ? `(${ids.length})` : ""}</Guardar>
    </div>
  )
}

type LineaUI = { clave: string; cantidad: string; precio: string; nuevo: string }
function FormFaena({ data, p, cerrar, idsIniciales }: { data: Chiquero; p: Props; cerrar: () => void; idsIniciales?: string[] }) {
  const [ids, setIds] = useState<string[]>(idsIniciales ?? [])
  const [modo, setModo] = useState<"faena" | "en_pie">("faena")
  const [kg, setKg] = useState("")
  const [fecha, setFecha] = useState(hoyISO())
  const [lineas, setLineas] = useState<LineaUI[]>([])
  const [comprador, setComprador] = useState("")
  const [tel, setTel] = useState("")
  const [cuotas, setCuotas] = useState(1)
  const [pending, start] = useTransition()
  const nKg = Number(kg.replace(",", ".")) || 0
  const plata = lineas.reduce((s2, l) => s2 + (Number(l.cantidad.replace(",", ".")) || 0) * (Number(l.precio.replace(",", ".")) || 0), 0)
  const esVenta = lineas.some((l) => l.clave && !["comedor", "stock", "descarte"].includes(l.clave))
  const sonLechones = ids.length > 0 && ids.every((id) => data.camadas.some((c) => c.vivos.some((a) => a.id === id)) || data.activos.find((a) => a.id === id)?.categoria === "lechon")
  const total = modo === "faena" ? nKg : ids.length
  const repartido = lineas.reduce((s, l) => s + (Number(l.cantidad.replace(",", ".")) || 0), 0)
  const unidad = modo === "faena" ? "kg" : "animales"
  const upd = (i: number, k: keyof LineaUI, v: string) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2">
        <Opcion activo={modo === "faena"} onClick={() => setModo("faena")}>Faena (carne)</Opcion>
        <Opcion activo={modo === "en_pie"} onClick={() => setModo("en_pie")}>Venta en pie</Opcion>
      </div>
      <div className="flex flex-col gap-2"><Pregunta>¿Qué animales?</Pregunta><ElegirAnimales data={data} value={ids} onChange={setIds} /></div>
      {modo === "faena" && (
        <label className="flex flex-col gap-2"><Pregunta>{sonLechones ? "¿Cuánto pesaron? (kg de faena, en total)" : "¿Cuántos kg de carne salieron en total?"}</Pregunta>
          <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" className="min-h-14 rounded-xl border-2 border-border px-3 text-center font-mono text-3xl font-semibold" />
        </label>
      )}
      <div className="flex flex-col gap-2">
        <Pregunta>¿A dónde fue? <span className="text-sm font-medium text-muted-foreground">(podés repartir en varios)</span></Pregunta>
        {lineas.map((l, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-2xl border-2 border-primary/30 p-3">
            <div className="flex gap-2">
              <select value={l.clave} onChange={(e) => upd(i, "clave", e.target.value)} className="min-h-12 flex-1 rounded-xl border-2 border-border bg-card px-2 text-base font-semibold" aria-label="Destino">
                <option value="">Elegí destino…</option>
                {data.destinos.map((d) => <option key={d.clave} value={d.clave}>{d.label}</option>)}
                <option value="nuevo">+ Otro (nuevo)</option>
              </select>
              <button type="button" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} aria-label="Quitar destino" className="flex size-12 items-center justify-center rounded-xl text-danger"><X className="size-5" /></button>
            </div>
            {l.clave === "nuevo" && <input value={l.nuevo} onChange={(e) => upd(i, "nuevo", e.target.value)} placeholder="¿Quién?" className="min-h-12 rounded-xl border-2 border-border px-3" />}
            <div className="grid grid-cols-2 gap-2">
              <input inputMode="decimal" value={l.cantidad} onChange={(e) => upd(i, "cantidad", e.target.value.replace(/[^\d.,]/g, ""))} placeholder={unidad} className="min-h-12 rounded-xl border-2 border-border px-3 text-lg" aria-label={`Cantidad en ${unidad}`} />
              <input inputMode="decimal" value={l.precio} onChange={(e) => upd(i, "precio", e.target.value.replace(/[^\d.,]/g, ""))} placeholder={modo === "faena" ? "$ por kg" : "$ por animal"} className="min-h-12 rounded-xl border-2 border-border px-3 text-lg" aria-label="Precio" />
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setLineas((ls) => [...ls, { clave: "", cantidad: ls.length ? "" : String(total || ""), precio: "", nuevo: "" }])} className="min-h-12 rounded-xl border-2 border-dashed border-border text-base font-bold text-muted-foreground">+ Agregar destino</button>
        {lineas.length > 0 && <p className={cn("rounded-xl px-3 py-2 text-sm font-bold", repartido > total ? "bg-danger-muted text-danger" : "bg-muted")}>{repartido > total ? `Te pasaste por ${repartido - total} ${unidad}` : `Quedan ${total - repartido} ${unidad} sin repartir`}</p>}
      </div>
      {plata > 0 && <p className="rounded-xl bg-success-muted px-3 py-2 text-base font-bold text-success">Total de la venta: $ {plata.toLocaleString("es-AR")}</p>}
      {esVenta && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border p-3">
          <Pregunta>¿Quién lo compra? <span className="text-sm font-medium text-muted-foreground">(opcional)</span></Pregunta>
          <div className="grid grid-cols-2 gap-2">
            <input value={comprador} onChange={(e) => setComprador(e.target.value)} placeholder="Nombre y apellido" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
            <input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" placeholder="Teléfono" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />
          </div>
          <Pregunta>¿En cuántas cuotas lo paga?</Pregunta>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((n) => <Opcion key={n} activo={cuotas === n} onClick={() => setCuotas(n)}>{n === 1 ? "Contado" : `${n} cuotas`}</Opcion>)}
          </div>
          {cuotas > 1 && plata > 0 && <p className="text-sm text-muted-foreground">{cuotas} cuotas de $ {Math.round(plata / cuotas).toLocaleString("es-AR")}</p>}
        </div>
      )}
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await registrarFaenaVenta({
          comprador: esVenta && comprador.trim() ? { nombre: comprador, telefono: tel } : null, cuotas: esVenta ? cuotas : null,
          entornoId: p.entornoId, cicloId: p.cicloId, animalIds: ids, fecha, modo, kgCarne: nKg,
          destinos: lineas.filter((l) => l.clave).map((l) => ({ clave: l.clave, cantidad: Number(l.cantidad.replace(",", ".")) || 0, precioUnitario: l.precio ? Number(l.precio.replace(",", ".")) : null, nuevoNombre: l.nuevo })),
        })
        if (r.error) toast.error(r.error); else { toast.success(modo === "faena" ? "Faena anotada" : "Venta anotada"); cerrar() }
      })}>Guardar {modo === "faena" ? "faena" : "venta"}</Guardar>
    </div>
  )
}

function FormAnimal({ p, cerrar, animal }: { p: Props; cerrar: () => void; animal?: Animal }) {
  const [caravana, setCaravana] = useState(animal?.caravana ?? "")
  const [nombre, setNombre] = useState(animal?.nombre ?? "")
  const [cat, setCat] = useState(animal?.categoria ?? "engorde")
  const [sexo, setSexo] = useState(animal?.sexo ?? "hembra")
  const [nac, setNac] = useState(animal?.fecha_nacimiento ?? "")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Qué es?</Pregunta>
        <div className="grid grid-cols-3 gap-2">{Object.entries(CAT).map(([v, l]) => <Opcion key={v} activo={cat === v} onClick={() => setCat(v)}>{l}</Opcion>)}</div>
      </div>
      <div className="flex flex-col gap-2"><Pregunta>Sexo</Pregunta>
        <div className="grid grid-cols-3 gap-2">
          <Opcion activo={sexo === "hembra"} onClick={() => setSexo("hembra")}>Hembra</Opcion>
          <Opcion activo={sexo === "macho"} onClick={() => setSexo("macho")}>Macho</Opcion>
          <Opcion activo={sexo === "sin_determinar"} onClick={() => setSexo("sin_determinar")}>No sé</Opcion>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-sm font-bold">Caravana / N°<input value={caravana} onChange={(e) => setCaravana(e.target.value)} className="min-h-12 rounded-xl border-2 border-border px-3 text-base font-normal" /></label>
        <label className="flex flex-col gap-1 text-sm font-bold">Nombre (opcional)<input value={nombre} onChange={(e) => setNombre(e.target.value)} className="min-h-12 rounded-xl border-2 border-border px-3 text-base font-normal" /></label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-bold">Fecha de nacimiento (opcional)<input type="date" max={hoyISO()} value={nac} onChange={(e) => setNac(e.target.value)} className="min-h-12 rounded-xl border-2 border-border px-3 text-base font-normal" /></label>
      <Guardar pending={pending} onClick={() => start(async () => {
        const r = await guardarAnimal({ entornoId: p.entornoId, id: animal?.id, caravana, nombre, categoria: cat, sexo, fechaNacimiento: nac || null })
        if (r.error) toast.error(r.error); else { toast.success(animal ? "Cambios guardados" : "Animal agregado"); cerrar() }
      })}>{animal ? "Guardar cambios" : "Agregar animal"}</Guardar>
    </div>
  )
}

function FormEditarEvento({ ev, data, p, cerrar }: { ev: Evento; data: Chiquero; p: Props; cerrar: () => void }) {
  const d = ev.datos ?? {}
  const [fecha, setFecha] = useState(String(d.fecha ?? hoyISO()))
  const [muertos, setMuertos] = useState(Number(d.muertos ?? 0))
  const [motivo, setMotivo] = useState(String(d.motivo ?? "murio"))
  const [padre, setPadre] = useState(String(d.padre_id ?? ""))
  const [desc, setDesc] = useState(String(d.descripcion ?? ""))
  const [prod, setProd] = useState(String(d.producto ?? ""))
  const [dosis, setDosis] = useState(String(d.dosis ?? ""))
  const [pending, start] = useTransition()
  const guardar = () => start(async () => {
    const r =
      ev.tipo === "parto" ? await editarParto({ entornoId: p.entornoId, partoId: ev.ref, fecha, muertos })
      : ev.tipo === "servicio" ? await editarServicio({ entornoId: p.entornoId, id: ev.ref, fecha, padreId: padre || null })
      : ev.tipo === "baja" ? await editarBaja({ entornoId: p.entornoId, animalId: ev.ref, fecha, motivo })
      : await editarSanidadGrupo({ entornoId: p.entornoId, grupo: ev.ref, fecha, descripcion: desc, producto: prod, dosis })
    if (r.error) toast.error(r.error); else { toast.success("Corregido"); cerrar() }
  })
  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl bg-muted px-3 py-2 text-base font-semibold">{ev.titulo}</p>
      <Fecha value={fecha} onChange={setFecha} />
      {ev.tipo === "parto" && <><Contador label="Nacidos muertos" value={muertos} onChange={setMuertos} /><p className="text-sm text-muted-foreground">Para cambiar los vivos: dale de baja a un lechón o agregá uno desde la camada.</p></>}
      {ev.tipo === "baja" && <div className="grid grid-cols-2 gap-2">{MOTIVOS.map((m) => <Opcion key={m.v} activo={motivo === m.v} onClick={() => setMotivo(m.v)}>{m.l}</Opcion>)}</div>}
      {ev.tipo === "servicio" && <div className="grid grid-cols-2 gap-2">{data.padrillos.map((a) => <Opcion key={a.id} activo={padre === a.id} onClick={() => setPadre(a.id)}>{nom(a)}</Opcion>)}<Opcion activo={!padre} onClick={() => setPadre("")}>Inseminación / otro</Opcion></div>}
      {ev.tipo === "sanidad" && <>
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Qué se aplicó" className="min-h-12 rounded-xl border-2 border-border px-3" />
        <div className="grid grid-cols-2 gap-2"><input value={prod} onChange={(e) => setProd(e.target.value)} placeholder="Producto" className="min-h-12 rounded-xl border-2 border-border px-3" /><input value={dosis} onChange={(e) => setDosis(e.target.value)} placeholder="Dosis" className="min-h-12 rounded-xl border-2 border-border px-3" /></div>
      </>}
      <Guardar pending={pending} onClick={guardar}>Guardar corrección</Guardar>
    </div>
  )
}

const TITULOS: Record<string, string> = {
  parto: "Parió una cerda", servicio: "Servicio o repitió celo", baja: "Se murió / baja", destete: "Destete",
  sanidad: "Desparasitar / vacunar", faena: "Faena o venta", animal: "Entró un animal", editarEvento: "Corregir",
}

// ── Vista principal ─────────────────────────────────────────────────────
export function ChiqueroView(p: Props) {
  const { data } = p
  const [modal, setModal] = useState<Modal>(null)
  const [verTodo, setVerTodo] = useState(false)
  const [pending, start] = useTransition()
  const cerrar = () => setModal(null)
  const run = (fn: () => Promise<{ error?: string }>, ok: string) => start(async () => { const r = await fn(); if (r.error) toast.error(r.error); else toast.success(ok) })

  const ACCIONES = [
    { t: "parto", l: "Parió una cerda", icon: Baby, color: "bg-[#a03c36]" },
    { t: "baja", l: "Se murió / baja", icon: Skull, color: "bg-[#4d5e53]" },
    { t: "servicio", l: "Servicio o repitió celo", icon: HeartPulse, color: "bg-[#8a3b6b]" },
    { t: "sanidad", l: "Desparasitar / vacunar", icon: Syringe, color: "bg-[#2f5d50]" },
    { t: "faena", l: "Faena o venta", icon: Scissors, color: "bg-[#8a5d0c]" },
    { t: "animal", l: "Entró un animal", icon: PackageOpen, color: "bg-[#3f5f72]" },
  ] as const

  const acciones = p.soloReproduccion ? ACCIONES.filter((a) => a.t === "parto" || a.t === "servicio") : ACCIONES
  const tono = { con_cria: "info", "preñada": "exito", servida: "atencion", vacia: "neutral" } as const
  const [historiaAbierta, setHistoriaAbierta] = useState<Record<string, boolean>>({})
  const [filtroMadre, setFiltroMadre] = useState<"todas" | "con_cria" | "servidas" | "sin_servir" | "vacias">("todas")
  const FILTROS_MADRE: { id: typeof filtroMadre; l: string; ok: (m: (typeof data.madres)[number]) => boolean }[] = [
    { id: "todas", l: "Todas", ok: () => true },
    { id: "servidas", l: "Servidas / preñadas", ok: (m) => m.servida },
    { id: "con_cria", l: "Con cría", ok: (m) => m.conCria },
    { id: "sin_servir", l: "Con cría sin servir", ok: (m) => m.conCria && !m.servida },
    { id: "vacias", l: "Vacías", ok: (m) => !m.conCria && !m.servida },
  ]
  const madresVisibles = data.madres.filter(FILTROS_MADRE.find((x) => x.id === filtroMadre)!.ok)
  const evento = (key: string) => data.eventos.find((e) => e.key === key)
  const eventos = verTodo ? data.eventos : data.eventos.slice(0, 8)

  return (
    <div className="flex flex-col gap-6">
      {/* Conteos */}
      {!p.soloReproduccion && <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {[["Total", data.conteos.total], ["Madres", data.conteos.madres], ["Padrillos", data.conteos.padrillos], ["Lechones", data.conteos.lechones], ["Recría", data.conteos.recria], ["Engorde", data.conteos.engorde]].map(([l, n]) => (
          <div key={l} className="rounded-2xl border border-border bg-card px-3 py-2.5 text-center">
            <p className="font-mono text-2xl font-semibold text-foreground">{n}</p>
            <p className="text-xs font-semibold text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>}

      {/* ¿Qué pasó? */}
      {p.puedeEditar && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-extrabold text-foreground">¿Qué pasó?</h3>
          <div className={cn("grid grid-cols-2 gap-2", p.soloReproduccion ? "lg:grid-cols-2" : "lg:grid-cols-6")}>
            {acciones.map((a) => (
              <button key={a.t} type="button" onClick={() => setModal({ t: a.t } as Modal)}
                className={cn("flex min-h-24 flex-col items-start justify-between rounded-2xl p-3 text-left text-white active:opacity-90", a.color)}>
                <a.icon className="size-7" strokeWidth={1.8} />
                <span className="text-base font-extrabold leading-tight">{a.l}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Camadas */}
      {!p.soloReproduccion && data.camadas.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-extrabold text-foreground">Lechones con la madre</h3>
          {data.camadas.map((c) => (
            <div key={c.partoId} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-extrabold">Camada de {c.madre ? nom(c.madre) : "—"}</p>
                  <p className="text-sm text-muted-foreground">Nacieron el {new Date(c.fecha + "T12:00:00").toLocaleDateString("es-AR")} · día {c.diasDeVida} · <b className="text-foreground">{c.vivos.length} vivos</b>{c.bajas.length ? ` · ${c.bajas.length} bajas` : ""}</p>
                </div>
                {c.diasDeVida >= 21 && <StatusChip tono="atencion" size="sm" dot>Para destetar</StatusChip>}
              </div>
              <div className="flex flex-wrap gap-2">
                {c.vivos.map((a) => (
                  <span key={a.id} className="flex items-center gap-1 rounded-xl border border-border bg-muted/50 py-1 pl-3 pr-1 text-sm font-bold">
                    {corto(a)}
                    {p.puedeEditar && <button type="button" onClick={() => setModal({ t: "baja", ids: [a.id] })} className="flex min-h-9 items-center rounded-lg px-2 text-xs font-bold text-danger" aria-label={`Dar de baja ${corto(a)}`}>Baja</button>}
                  </span>
                ))}
                {c.bajas.map((a) => (
                  <span key={a.id} className="flex items-center gap-1 rounded-xl border border-dashed border-border py-1 pl-3 pr-1 text-sm text-muted-foreground line-through decoration-1">
                    {corto(a)}
                    {p.puedeEditar && <button type="button" onClick={() => run(() => deshacerBaja(p.entornoId, a.id), "Volvió a la camada")} className="flex min-h-9 items-center rounded-lg px-2 text-xs font-bold text-primary no-underline" disabled={pending}>Deshacer</button>}
                  </span>
                ))}
              </div>
              {p.puedeEditar && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <button type="button" onClick={() => setModal({ t: "faena", ids: [] })} className="col-span-2 min-h-12 rounded-xl bg-[#8a5d0c] text-sm font-bold text-white sm:col-span-1">Faenar / vender lechones</button>
                  <button type="button" onClick={() => setModal({ t: "baja", ids: [] })} className="min-h-12 rounded-xl border-2 border-danger/30 text-sm font-bold text-danger">Baja de varios</button>
                  <button type="button" disabled={pending} onClick={() => run(() => agregarLechon(p.entornoId, c.partoId), "Lechón agregado")} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">+ Un lechón</button>
                  <button type="button" onClick={() => setModal({ t: "sanidad", ids: c.vivos.map((a) => a.id) })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Hierro / vacuna</button>
                  <button type="button" onClick={() => setModal({ t: "destete", partoId: c.partoId, titulo: c.madre ? nom(c.madre) : "", n: c.vivos.length })} className="min-h-12 rounded-xl bg-primary text-sm font-bold text-white">Destetar</button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Madres */}
      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-extrabold text-foreground">Madres</h3>
        <div role="group" aria-label="Filtrar madres" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTROS_MADRE.map((x) => {
            const n = data.madres.filter(x.ok).length
            return (
              <button key={x.id} type="button" aria-pressed={filtroMadre === x.id} onClick={() => setFiltroMadre(x.id)}
                className={cn("h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold", filtroMadre === x.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>
                {x.l} · {n}
              </button>
            )
          })}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {madresVisibles.length === 0 && <p className="text-sm text-muted-foreground">Ninguna madre en este filtro.</p>}
          {madresVisibles.map((m) => (
            <div key={m.animal.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg font-extrabold">{nom(m.animal)}</p>
                <span className="flex flex-wrap justify-end gap-1">
                  {m.conCria && <StatusChip tono="info" size="sm" dot>Con cría</StatusChip>}
                  {m.estado !== "con_cria" && (m.servida || !m.conCria) && <StatusChip tono={tono[m.estado]} size="sm" dot>{{ con_cria: "Con cría", "preñada": "Preñada", servida: "Servida", vacia: "Vacía" }[m.estado]}</StatusChip>}
                </span>
              </div>
              <p className="text-base text-foreground">{m.texto}</p>
              {m.historial.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {(p.soloReproduccion || historiaAbierta[m.animal.id] ? m.historial : m.historial.slice(0, 1)).map((h) => {
                    const evParto = h.tieneParto ? evento(`parto:${h.id}`) : undefined
                    const evServ = !h.tieneParto ? evento(`servicio:${h.id}`) : undefined
                    const ev = evParto ?? evServ
                    return (
                      <div key={h.id} className={cn("rounded-xl border-l-4 bg-muted/50 px-3 py-2",
                        h.tono === "riesgo" ? "border-l-danger" : h.tono === "atencion" ? "border-l-warning" : h.tono === "exito" ? "border-l-success" : h.tono === "info" ? "border-l-info" : "border-l-border")}>
                        <p className="text-sm leading-snug text-foreground">{h.texto}</p>
                        {p.puedeEditar && ev && (
                          <div className="mt-1.5 flex gap-1.5">
                            <button type="button" onClick={() => setModal({ t: "editarEvento", ev })} className="flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-bold"><Pencil className="size-3" /> Corregir</button>
                            <button type="button" disabled={pending} onClick={() => {
                              if (!confirm(h.tieneParto ? "¿Deshacer este parto? Se borran el parto y sus lechones (el servicio queda)." : "¿Borrar este servicio?")) return
                              run(() => (h.tieneParto ? borrarParto(p.entornoId, h.id) : borrarServicio(p.entornoId, h.id)), "Deshecho")
                            }} className="flex min-h-9 items-center gap-1 rounded-lg border border-danger/30 bg-card px-2.5 text-xs font-bold text-danger"><Undo2 className="size-3" /> Deshacer</button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {!p.soloReproduccion && m.historial.length > 1 && (
                    <button type="button" onClick={() => setHistoriaAbierta((s) => ({ ...s, [m.animal.id]: !s[m.animal.id] }))} className="self-start text-sm font-bold text-primary">
                      {historiaAbierta[m.animal.id] ? "Ver menos" : `Ver toda la historia (${m.historial.length})`}
                    </button>
                  )}
                </div>
              )}
              {p.puedeEditar && (
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => setModal({ t: "parto", madreId: m.animal.id })} className="min-h-11 rounded-xl border-2 border-border text-sm font-bold">Parió</button>
                  <button type="button" onClick={() => setModal({ t: "servicio", madreId: m.animal.id })} className="min-h-11 rounded-xl border-2 border-border text-sm font-bold">Servicio</button>
                  <button type="button" onClick={() => setModal({ t: "animal", animal: m.animal })} className="min-h-11 rounded-xl border-2 border-border text-sm font-bold">Editar</button>
                </div>
              )}
            </div>
          ))}
          {!data.madres.length && <p className="text-sm text-muted-foreground">No hay madres cargadas. Usá “Entró un animal”.</p>}
        </div>
      </section>

      {/* Resto de los animales */}
      {!p.soloReproduccion && (data.otros.length > 0 || data.padrillos.length > 0) && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-extrabold text-foreground">Padrillos, recría y engorde</h3>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {[...data.padrillos, ...data.otros].map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold">{nom(a)}</p>
                  <p className="text-sm text-muted-foreground">{CAT[a.categoria] ?? a.categoria}{a.fecha_nacimiento ? ` · nació ${new Date(a.fecha_nacimiento + "T12:00:00").toLocaleDateString("es-AR")}` : ""}</p>
                </div>
                {p.puedeEditar && (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => setModal({ t: "animal", animal: a })} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-border px-3 text-sm font-bold"><Pencil className="size-3.5" /> Editar</button>
                    <button type="button" onClick={() => setModal({ t: "baja", ids: [a.id] })} className="flex min-h-11 items-center rounded-xl border-2 border-danger/30 px-3 text-sm font-bold text-danger">Baja</button>
                    <button type="button" disabled={pending} onClick={() => { if (confirm(`¿Borrar ${nom(a)}? Solo si se cargó por error. Si murió o se vendió, usá Baja.`)) run(() => borrarAnimal(p.entornoId, a.id), "Animal borrado") }} aria-label="Borrar" className="flex size-11 items-center justify-center rounded-xl text-muted-foreground hover:text-danger"><Trash2 className="size-4" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lo que pasó */}
      {!p.soloReproduccion && <section className="flex flex-col gap-3">
        <h3 className="text-lg font-extrabold text-foreground">Lo que pasó</h3>
        <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {eventos.map((ev) => (
            <li key={ev.key} className="flex flex-wrap items-center gap-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">{new Date(ev.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric" })}</p>
                <p className="text-base font-bold">{ev.titulo}</p>
                {ev.detalle && <p className="text-sm text-muted-foreground">{ev.detalle}</p>}
              </div>
              {p.puedeEditar && (
                <div className="flex gap-1.5">
                  {ev.editable && <button type="button" onClick={() => setModal({ t: "editarEvento", ev })} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-border px-3 text-sm font-bold"><Pencil className="size-3.5" /> Editar</button>}
                  {ev.tipo !== "alta" && (
                    <button type="button" disabled={pending} onClick={() => {
                      const q = { parto: "Se borran el parto y sus lechones.", servicio: "Se borra el servicio.", baja: "El animal vuelve a estar vivo.", destete: "Los lechones vuelven a estar con la madre.", sanidad: "Se borra el tratamiento.", faena: "Los animales vuelven y se borran los destinos." }[ev.tipo as "parto"]
                      if (!confirm(`¿Deshacer “${ev.titulo}”? ${q}`)) return
                      const fn = { parto: () => borrarParto(p.entornoId, ev.ref), servicio: () => borrarServicio(p.entornoId, ev.ref), baja: () => deshacerBaja(p.entornoId, ev.ref), destete: () => deshacerDestete(p.entornoId, ev.ref), sanidad: () => borrarSanidadGrupo(p.entornoId, ev.ref), faena: () => borrarFaenaGrupo(p.entornoId, ev.ref) }[ev.tipo as "parto"]
                      run(fn, "Deshecho")
                    }} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-danger/30 px-3 text-sm font-bold text-danger"><Undo2 className="size-3.5" /> Deshacer</button>
                  )}
                </div>
              )}
            </li>
          ))}
          {!data.eventos.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">Todavía no hay nada anotado.</li>}
        </ol>
        {data.eventos.length > 8 && (
          <button type="button" onClick={() => setVerTodo(!verTodo)} className="flex min-h-12 items-center justify-center gap-1 rounded-xl border-2 border-border text-base font-bold">
            <ChevronDown className={cn("size-4 transition-transform", verTodo && "rotate-180")} /> {verTodo ? "Ver menos" : `Ver todo (${data.eventos.length})`}
          </button>
        )}
      </section>}

      <Dialog open={!!modal} onOpenChange={(o) => !o && cerrar()}>
        <DialogContent className="border-border bg-card sm:max-w-lg">
          <DialogHeader><DialogTitle className="text-xl font-extrabold">{modal ? (modal.t === "destete" ? `Destetar camada de ${modal.titulo}` : TITULOS[modal.t]) : ""}</DialogTitle></DialogHeader>
          {modal?.t === "parto" && <FormParto data={data} p={p} cerrar={cerrar} madreInicial={modal.madreId} />}
          {modal?.t === "servicio" && <FormServicio data={data} p={p} cerrar={cerrar} madreInicial={modal.madreId} />}
          {modal?.t === "baja" && <FormBaja data={data} p={p} cerrar={cerrar} idsIniciales={modal.ids} />}
          {modal?.t === "destete" && <FormDestete p={p} cerrar={cerrar} partoId={modal.partoId} n={modal.n} />}
          {modal?.t === "sanidad" && <FormSanidad data={data} p={p} cerrar={cerrar} idsIniciales={modal.ids} />}
          {modal?.t === "faena" && <FormFaena data={data} p={p} cerrar={cerrar} idsIniciales={modal.ids} />}
          {modal?.t === "animal" && <FormAnimal p={p} cerrar={cerrar} animal={modal.animal} />}
          {modal?.t === "editarEvento" && <FormEditarEvento ev={modal.ev} data={data} p={p} cerrar={cerrar} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
