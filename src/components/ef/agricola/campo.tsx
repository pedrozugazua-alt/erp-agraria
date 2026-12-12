"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { StatusChip } from "@/components/ui/status-chip"
import { Sprout, Tractor, Wheat, CloudOff, MapPinPlus, Pencil, Undo2, ChevronDown } from "lucide-react"
import {
  guardarLoteCampo, borrarLoteCampo, guardarSiembra, borrarSiembra, cerrarCultivo, reabrirCultivo,
  guardarLabor, borrarLabor, cosechar, borrarCosecha,
} from "@/lib/actions/campo"
import type { Campo, LoteCampo, EventoCampo } from "@/lib/queries/campo"
import { Pregunta, Opcion, Fecha, Contador, Guardar, Campo as CampoInput, hoyISO } from "@/components/carga/piezas"
import { DestinosEditor, lineasAPayload, type LineaDestinoUI } from "@/components/carga/destinos-editor"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

// Copia local (un client component no importa lib/queries en runtime)
const LABORES: Record<string, string> = {
  labranza: "Labranza", siembra: "Siembra", fertilizacion: "Fertilización", aplicacion_fitosanitaria: "Aplicación (herbicida, insecticida…)",
  cosecha: "Cosecha", riego: "Riego", implantacion_pasturas: "Implantación de pasturas", otro: "Otra labor",
}
const ESPECIES = ["Trigo", "Maíz", "Soja", "Girasol", "Avena", "Cebada", "Sorgo", "Pastura", "Festuca"]
const NUM = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 })

type Modal =
  | { t: "siembra"; loteId?: string; ev?: EventoCampo }
  | { t: "labor"; loteId?: string; ev?: EventoCampo }
  | { t: "cosecha"; campanaId?: string }
  | { t: "perdido"; campanaId?: string }
  | { t: "lote"; lote?: LoteCampo }
  | null

interface Props { data: Campo; entornoId: string; puedeEditar: boolean }
const fin = (cerrar: () => void, ok: string) => (r: { error?: string }) => { if (r.error) toast.error(r.error); else { toast.success(ok); cerrar() } }

function ElegirLotes({ lotes, value, onChange, multiple }: { lotes: LoteCampo[]; value: string[]; onChange: (v: string[]) => void; multiple?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Pregunta>{multiple ? "¿En qué lote(s)?" : "¿En qué lote?"} {multiple && <span className="text-sm font-medium text-muted-foreground">(podés elegir varios)</span>}</Pregunta>
      <div className="grid grid-cols-2 gap-2">
        {lotes.map((l) => {
          const on = value.includes(l.id)
          return <Opcion key={l.id} activo={on} onClick={() => onChange(multiple ? (on ? value.filter((x) => x !== l.id) : [...value, l.id]) : [l.id])}>{l.nombre}{l.activa ? <span className="font-normal text-muted-foreground"> · {l.activa.especie}</span> : null}</Opcion>
        })}
      </div>
    </div>
  )
}

function FormSiembra({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoCampo }) {
  const d = ev?.datos ?? {}
  const libres = p.data.lotes.filter((l) => !l.activa || l.id === d.loteId)
  const [lote, setLote] = useState(String(d.loteId ?? loteId ?? libres[0]?.id ?? ""))
  const [especie, setEspecie] = useState(String(d.especie ?? "Trigo"))
  const [otra, setOtra] = useState(!!d.especie && !ESPECIES.includes(String(d.especie)))
  const [variedad, setVariedad] = useState(String(d.variedad ?? ""))
  const [fecha, setFecha] = useState(String(d.fecha ?? hoyISO()))
  const haLote = p.data.lotes.find((l) => l.id === lote)?.ha ?? 0
  const [ha, setHa] = useState(Number(d.ha ?? haLote))
  const [estimada, setEstimada] = useState(String(d.cosechaEstimada ?? ""))
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLotes lotes={libres} value={[lote]} onChange={(v) => { setLote(v[0]); setHa(p.data.lotes.find((l) => l.id === v[0])?.ha ?? 0) }} />
      <div className="flex flex-col gap-2"><Pregunta>¿Qué se sembró?</Pregunta>
        <div className="grid grid-cols-3 gap-2">
          {ESPECIES.map((e) => <Opcion key={e} activo={!otra && especie === e} onClick={() => { setOtra(false); setEspecie(e) }}>{e}</Opcion>)}
          <Opcion activo={otra} onClick={() => { setOtra(true); setEspecie("") }}>Otro</Opcion>
        </div>
        {otra && <input value={especie} onChange={(e) => setEspecie(e.target.value)} placeholder="¿Qué cultivo?" className="min-h-12 rounded-xl border-2 border-border px-3 text-base" />}
      </div>
      <Contador label="¿Cuántas hectáreas?" value={ha} onChange={setHa} paso={0.5} unidad="ha (viene la del lote)" />
      <Fecha value={fecha} onChange={setFecha} />
      <div className="grid grid-cols-2 gap-2">
        <CampoInput label="Variedad (opcional)" value={variedad} onChange={(e) => setVariedad(e.target.value)} />
        <CampoInput label="Cosecha estimada (opc.)" type="date" value={estimada} onChange={(e) => setEstimada(e.target.value)} />
      </div>
      <Guardar pending={pending} onClick={() => start(async () => fin(cerrar, ev ? "Corregido" : "Siembra anotada")(await guardarSiembra({ entornoId: p.entornoId, id: ev?.id, loteId: lote, especie, variedad, fecha, ha: ha || null, cosechaEstimada: estimada || null })))}>{ev ? "Guardar corrección" : "Guardar siembra"}</Guardar>
    </div>
  )
}

function FormLabor({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoCampo }) {
  const d = ev?.datos ?? {}
  const [lotes, setLotes] = useState<string[]>(d.loteId ? [String(d.loteId)] : loteId ? [loteId] : [])
  const [tipo, setTipo] = useState(String(d.tipo ?? "aplicacion_fitosanitaria"))
  const [desc, setDesc] = useState(String(d.descripcion ?? ""))
  const [insumo, setInsumo] = useState(String(d.insumo ?? ""))
  const [cant, setCant] = useState(d.cantidad != null ? String(d.cantidad) : "")
  const [unidad, setUnidad] = useState(String(d.unidad ?? "L"))
  const [maq, setMaq] = useState(String(d.maquinaria ?? ""))
  const [fecha, setFecha] = useState(String(d.fecha ?? hoyISO()))
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Qué se hizo?</Pregunta>
        <div className="grid grid-cols-2 gap-2">{Object.entries(LABORES).filter(([k]) => k !== "cosecha" && k !== "siembra").map(([k, l]) => <Opcion key={k} activo={tipo === k} onClick={() => setTipo(k)}>{l}</Opcion>)}</div>
      </div>
      <ElegirLotes lotes={p.data.lotes} value={lotes} onChange={setLotes} multiple={!ev} />
      <CampoInput label="Detalle (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej: rastra de disco, 2 pasadas" />
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-3 sm:col-span-1"><CampoInput label="Producto / insumo" value={insumo} onChange={(e) => setInsumo(e.target.value)} placeholder="Glifosato" /></div>
        <CampoInput label="Cantidad" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value.replace(/[^\d.,]/g, ""))} />
        <label className="flex flex-col gap-1 text-sm font-bold">Unidad
          <select value={unidad} onChange={(e) => setUnidad(e.target.value)} className="min-h-12 rounded-xl border-2 border-border bg-card px-2 text-base font-normal">
            {["L", "kg", "L/ha", "kg/ha", "bolsas"].map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
      </div>
      <CampoInput label="Máquina (opcional)" value={maq} onChange={(e) => setMaq(e.target.value)} placeholder="Tractor Deutz + pulverizadora" />
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => fin(cerrar, ev ? "Corregido" : `Labor anotada${lotes.length > 1 ? ` en ${lotes.length} lotes` : ""}`)(await guardarLabor({ entornoId: p.entornoId, id: ev?.id, loteIds: lotes, fecha, tipo, descripcion: desc, insumo, cantidad: cant ? Number(cant.replace(",", ".")) : null, unidad, maquinaria: maq })))}>{ev ? "Guardar corrección" : "Guardar labor"}</Guardar>
    </div>
  )
}

function FormCosecha({ p, cerrar, campanaId }: { p: Props; cerrar: () => void; campanaId?: string }) {
  const [camp, setCamp] = useState(campanaId ?? p.data.campanasActivas[0]?.id ?? "")
  const [enTn, setEnTn] = useState(true)
  const [cant, setCant] = useState(0)
  const [humedad, setHumedad] = useState("")
  const [terminar, setTerminar] = useState(true)
  const [fecha, setFecha] = useState(hoyISO())
  const [lineas, setLineas] = useState<LineaDestinoUI[]>([])
  const [pending, start] = useTransition()
  const factor = enTn ? 1000 : 1
  const nombreLote = (id: string | null) => p.data.lotes.find((l) => l.id === id)?.nombre ?? ""
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Qué se cosechó?</Pregunta>
        <div className="grid grid-cols-2 gap-2">{p.data.campanasActivas.map((c) => <Opcion key={c.id} activo={camp === c.id} onClick={() => setCamp(c.id)}>{c.especie} <span className="font-normal text-muted-foreground">· {nombreLote(c.loteId)}</span></Opcion>)}</div>
        {!p.data.campanasActivas.length && <p className="text-sm text-muted-foreground">No hay cultivos en crecimiento. Anotá primero la siembra.</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Opcion activo={enTn} onClick={() => setEnTn(true)}>En toneladas</Opcion>
        <Opcion activo={!enTn} onClick={() => setEnTn(false)}>En kilos</Opcion>
      </div>
      <Contador label="¿Cuánto se cosechó?" value={cant} onChange={setCant} paso={enTn ? 0.5 : 100} unidad={enTn ? "toneladas" : "kg"} />
      <CampoInput label="Humedad % (opcional)" inputMode="decimal" value={humedad} onChange={(e) => setHumedad(e.target.value.replace(/[^\d.,]/g, ""))} />
      <div className="flex flex-col gap-2">
        <Pregunta>¿A dónde fue? <span className="text-sm font-medium text-muted-foreground">(lo que no repartas queda en el campo)</span></Pregunta>
        <DestinosEditor opciones={p.data.destinos} lineas={lineas} onChange={setLineas} total={cant} unidad={enTn ? "t" : "kg"} etiquetaPrecio={enTn ? "$ por tonelada" : "$ por kg"} />
      </div>
      <div className="flex flex-col gap-2"><Pregunta>¿Terminó la cosecha de ese lote?</Pregunta>
        <div className="grid grid-cols-2 gap-2">
          <Opcion activo={terminar} onClick={() => setTerminar(true)}>Sí, terminó</Opcion>
          <Opcion activo={!terminar} onClick={() => setTerminar(false)}>No, falta</Opcion>
        </div>
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => fin(cerrar, "Cosecha anotada")(await cosechar({
        entornoId: p.entornoId, campanaId: camp, fecha, kg: cant * factor, humedad: humedad ? Number(humedad.replace(",", ".")) : null, terminar,
        destinos: lineasAPayload(lineas).map((l) => ({ ...l, cantidad: l.cantidad * factor, precioUnitario: l.precioUnitario != null ? l.precioUnitario / factor : null })),
      })))}>Guardar cosecha</Guardar>
    </div>
  )
}

function FormPerdido({ p, cerrar, campanaId }: { p: Props; cerrar: () => void; campanaId?: string }) {
  const [camp, setCamp] = useState(campanaId ?? p.data.campanasActivas[0]?.id ?? "")
  const [fecha, setFecha] = useState(hoyISO())
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2"><Pregunta>¿Qué cultivo se perdió?</Pregunta>
        <div className="grid grid-cols-2 gap-2">{p.data.campanasActivas.map((c) => <Opcion key={c.id} activo={camp === c.id} onClick={() => setCamp(c.id)}>{c.especie} <span className="font-normal text-muted-foreground">· {p.data.lotes.find((l) => l.id === c.loteId)?.nombre}</span></Opcion>)}</div>
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <p className="rounded-xl bg-muted px-3 py-2 text-sm">El lote queda libre para una nueva siembra. Si fue un error, se puede deshacer.</p>
      <Guardar peligro pending={pending} onClick={() => start(async () => fin(cerrar, "Anotado")(await cerrarCultivo({ entornoId: p.entornoId, campanaId: camp, estado: "perdido", fecha })))}>Se perdió</Guardar>
    </div>
  )
}

function FormLote({ p, cerrar, lote }: { p: Props; cerrar: () => void; lote?: LoteCampo }) {
  const [nombre, setNombre] = useState(lote?.nombre ?? `Lote ${p.data.lotes.length + 1}`)
  const [ha, setHa] = useState(lote?.ha ?? 1)
  const [desc, setDesc] = useState(lote?.descripcion ?? "")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <CampoInput label="Nombre del lote" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <Contador label="Hectáreas" value={ha} onChange={setHa} paso={0.5} unidad="ha" />
      <CampoInput label="Descripción (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej: lote frente al galpón" />
      <p className="text-sm text-muted-foreground">Para marcar el contorno en el mapa usá la sección “Lotes de campo”.</p>
      <Guardar pending={pending} onClick={() => start(async () => fin(cerrar, lote ? "Lote actualizado" : "Lote agregado")(await guardarLoteCampo({ entornoId: p.entornoId, id: lote?.id, nombre, ha, descripcion: desc })))}>{lote ? "Guardar cambios" : "Agregar lote"}</Guardar>
      {lote && (
        <button type="button" disabled={pending} onClick={() => { if (confirm(`¿Borrar ${lote.nombre}? Solo si no tiene nada cargado.`)) start(async () => fin(cerrar, "Lote borrado")(await borrarLoteCampo(p.entornoId, lote.id))) }}
          className="min-h-12 rounded-xl border-2 border-danger/30 text-base font-bold text-danger">Borrar lote</button>
      )}
    </div>
  )
}

const TITULO: Record<string, string> = { siembra: "Sembré", labor: "Hice una labor", cosecha: "Coseché", perdido: "Se perdió el cultivo", lote: "Lote" }

export function CampoView(p: Props) {
  const { data } = p
  const [modal, setModal] = useState<Modal>(null)
  const [verTodo, setVerTodo] = useState(false)
  const [pending, start] = useTransition()
  const cerrar = () => setModal(null)

  const ACCIONES = [
    { t: "siembra", l: "Sembré", icon: Sprout, color: "bg-[#4f6328]" },
    { t: "labor", l: "Hice una labor", icon: Tractor, color: "bg-[#3f5f72]" },
    { t: "cosecha", l: "Coseché", icon: Wheat, color: "bg-[#8a5d0c]" },
    { t: "perdido", l: "Se perdió el cultivo", icon: CloudOff, color: "bg-[#4d5e53]" },
    { t: "lote", l: "Lote nuevo", icon: MapPinPlus, color: "bg-[#16803c]" },
  ] as const

  const deshacer = (ev: EventoCampo) => {
    const q = { siembra: "Se borra la siembra (solo si no tiene cosechas).", labor: "Se borra la labor.", cosecha: "Se borran la cosecha, sus destinos y vuelve el stock.", cierre: "El cultivo vuelve a estar en crecimiento.", lote: "Se borra el lote (solo si no tiene nada)." }[ev.tipo]
    if (!confirm(`¿Deshacer “${ev.titulo}”? ${q}`)) return
    const fn = { siembra: borrarSiembra, labor: borrarLabor, cosecha: borrarCosecha, cierre: reabrirCultivo, lote: borrarLoteCampo }[ev.tipo]
    start(async () => { const r = await fn(p.entornoId, ev.id); if (r.error) toast.error(r.error); else toast.success("Deshecho") })
  }
  const eventos = verTodo ? data.eventos : data.eventos.slice(0, 8)

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-border bg-card px-3 py-2.5 text-center"><p className="font-mono text-2xl font-semibold">{NUM(data.haTotal)}</p><p className="text-xs font-semibold text-muted-foreground">ha en total</p></div>
        <div className="rounded-2xl border border-border bg-card px-3 py-2.5 text-center"><p className="font-mono text-2xl font-semibold">{NUM(data.haSembradas)}</p><p className="text-xs font-semibold text-muted-foreground">ha sembradas</p></div>
        <div className="rounded-2xl border border-border bg-card px-3 py-2.5 text-center"><p className="font-mono text-2xl font-semibold">{data.campanasActivas.length}</p><p className="text-xs font-semibold text-muted-foreground">cultivos creciendo</p></div>
      </div>

      {p.puedeEditar && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-extrabold text-foreground">¿Qué pasó?</h3>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {ACCIONES.map((a) => (
              <button key={a.t} type="button" onClick={() => setModal({ t: a.t } as Modal)}
                className={cn("flex min-h-24 flex-col items-start justify-between rounded-2xl p-3 text-left text-white active:opacity-90", a.color)}>
                <a.icon className="size-7" strokeWidth={1.8} />
                <span className="text-base font-extrabold leading-tight">{a.l}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-extrabold text-foreground">Los lotes</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.lotes.map((l) => (
            <div key={l.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xl font-extrabold">{l.nombre}</p>
                  <p className="truncate text-sm text-muted-foreground">{l.ha != null ? `${NUM(l.ha)} ha` : "sin superficie"}{l.descripcion ? ` · ${l.descripcion}` : ""}</p>
                </div>
                <StatusChip tono={l.activa ? "exito" : "neutral"} size="sm" dot>{l.activa ? l.activa.especie : "Libre"}</StatusChip>
              </div>
              <p className="text-base text-foreground">{l.texto}</p>
              {l.ultimaLabor && <p className="text-sm text-muted-foreground">Última labor: {LABORES[l.ultimaLabor.tipo]?.split(" (")[0] ?? l.ultimaLabor.tipo} el {new Date(l.ultimaLabor.fecha + "T12:00:00").toLocaleDateString("es-AR")}</p>}
              {p.puedeEditar && (
                <div className="mt-auto grid grid-cols-3 gap-2">
                  {l.activa
                    ? <button type="button" onClick={() => setModal({ t: "cosecha", campanaId: l.activa!.id })} className="min-h-12 rounded-xl bg-primary text-sm font-bold text-white">Cosechar</button>
                    : <button type="button" onClick={() => setModal({ t: "siembra", loteId: l.id })} className="min-h-12 rounded-xl bg-primary text-sm font-bold text-white">Sembrar</button>}
                  <button type="button" onClick={() => setModal({ t: "labor", loteId: l.id })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Labor</button>
                  <button type="button" onClick={() => setModal({ t: "lote", lote: l })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Editar</button>
                </div>
              )}
            </div>
          ))}
          {!data.lotes.length && <p className="rounded-2xl border-2 border-dashed border-border p-6 text-center text-muted-foreground">No hay lotes. Tocá “Lote nuevo”.</p>}
        </div>
      </section>

      <section className="flex flex-col gap-3">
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
                  {(ev.tipo === "siembra" || ev.tipo === "labor") && (
                    <button type="button" onClick={() => setModal({ t: ev.tipo as "siembra", ev })} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-border px-3 text-sm font-bold"><Pencil className="size-3.5" /> Editar</button>
                  )}
                  <button type="button" disabled={pending} onClick={() => deshacer(ev)} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-danger/30 px-3 text-sm font-bold text-danger"><Undo2 className="size-3.5" /> Deshacer</button>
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
      </section>

      <Dialog open={!!modal} onOpenChange={(o) => !o && cerrar()}>
        <DialogContent className="border-border bg-card sm:max-w-lg">
          <DialogHeader><DialogTitle className="text-xl font-extrabold">{modal ? (modal.t === "lote" ? (modal.lote ? `Editar ${modal.lote.nombre}` : "Lote nuevo") : ("ev" in modal && modal.ev ? `Corregir: ${TITULO[modal.t].toLowerCase()}` : TITULO[modal.t])) : ""}</DialogTitle></DialogHeader>
          {modal?.t === "siembra" && <FormSiembra p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "labor" && <FormLabor p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "cosecha" && <FormCosecha p={p} cerrar={cerrar} campanaId={modal.campanaId} />}
          {modal?.t === "perdido" && <FormPerdido p={p} cerrar={cerrar} campanaId={modal.campanaId} />}
          {modal?.t === "lote" && <FormLote p={p} cerrar={cerrar} lote={modal.lote} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
