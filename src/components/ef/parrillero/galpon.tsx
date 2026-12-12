"use client"

import { useState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { StatusChip } from "@/components/ui/status-chip"
import { Bird, Skull, Scale, Wheat, Syringe, Scissors, Pencil, Undo2, ChevronDown } from "lucide-react"
import {
  entraronPollitos, borrarLoteVacio, guardarMortandad, borrarMortandad, guardarPesada, borrarPesada,
  guardarAlimento, borrarAlimento, guardarSanidadLote, borrarSanidadLote, registrarFaenaGalpon, borrarFaenaGalpon,
} from "@/lib/actions/galpon"
import type { Galpon, LoteGalpon, EventoGalpon } from "@/lib/queries/galpon"
import { Pregunta, Opcion, Fecha, Contador, Guardar, Campo, hoyISO } from "@/components/carga/piezas"
import { DestinosEditor, lineasAPayload, type LineaDestinoUI } from "@/components/carga/destinos-editor"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

type Modal =
  | { t: "pollitos" }
  | { t: "mortandad"; loteId?: string; ev?: EventoGalpon }
  | { t: "pesada"; loteId?: string; ev?: EventoGalpon }
  | { t: "alimento"; loteId?: string; ev?: EventoGalpon }
  | { t: "sanidad"; loteId?: string; ev?: EventoGalpon }
  | { t: "faena"; loteId?: string }
  | null

interface Props { data: Galpon; entornoId: string; puedeEditar: boolean }
const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })

function ElegirLote({ lotes, value, onChange }: { lotes: LoteGalpon[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Pregunta>¿De qué lote?</Pregunta>
      <div className="grid grid-cols-2 gap-2">
        {lotes.map((l) => <Opcion key={l.id} activo={value === l.id} onClick={() => onChange(l.id)}>{l.nombre} <span className="font-normal text-muted-foreground">({l.vivos})</span></Opcion>)}
      </div>
      {!lotes.length && <p className="text-sm text-muted-foreground">No hay lotes activos. Cargá “Entraron pollitos”.</p>}
    </div>
  )
}

const cerrarCon = (cerrar: () => void, ok: string) => (r: { error?: string }) => { if (r.error) toast.error(r.error); else { toast.success(ok); cerrar() } }

function FormPollitos({ p, cerrar }: { p: Props; cerrar: () => void }) {
  const [nombre, setNombre] = useState(`Lote ${p.data.lotes.length + p.data.cerrados.length + 1}`)
  const [fecha, setFecha] = useState(hoyISO())
  const [cantidad, setCantidad] = useState(250)
  const [galpon, setGalpon] = useState(p.data.galpones[0]?.id ?? "")
  const [costo, setCosto] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <Contador label="¿Cuántos pollitos entraron?" value={cantidad} onChange={setCantidad} paso={10} />
      <Fecha value={fecha} onChange={setFecha} />
      {p.data.galpones.length > 0 && (
        <div className="flex flex-col gap-2"><Pregunta>¿En qué galpón?</Pregunta>
          <div className="grid grid-cols-2 gap-2">{p.data.galpones.map((g) => <Opcion key={g.id} activo={galpon === g.id} onClick={() => setGalpon(g.id)}>{g.nombre}</Opcion>)}</div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Campo label="Nombre del lote" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <Campo label="Costo pollitos $ (opc.)" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value.replace(/[^\d.,]/g, ""))} />
      </div>
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, "Lote nuevo anotado")(await entraronPollitos({ entornoId: p.entornoId, nombre, fecha, cantidad, galponId: galpon || null, costoPollos: costo ? Number(costo.replace(",", ".")) : null })))}>Guardar lote</Guardar>
    </div>
  )
}

function FormMortandad({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoGalpon }) {
  const [lote, setLote] = useState(ev?.loteId ?? loteId ?? p.data.lotes[0]?.id ?? "")
  const [fecha, setFecha] = useState(String(ev?.datos.fecha ?? hoyISO()))
  const [cantidad, setCantidad] = useState(Number(ev?.datos.cantidad ?? 1))
  const [causa, setCausa] = useState(String(ev?.datos.causa ?? ""))
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLote lotes={p.data.lotes} value={lote} onChange={setLote} />
      <Contador label="¿Cuántos murieron?" value={cantidad} onChange={setCantidad} min={1} />
      <div className="flex flex-col gap-2"><Pregunta>¿Por qué? (opcional)</Pregunta>
        <div className="grid grid-cols-2 gap-2">{["Calor", "Frío", "Aplastados", "Enfermedad", "No se sabe"].map((c) => <Opcion key={c} activo={causa === c} onClick={() => setCausa(causa === c ? "" : c)}>{c}</Opcion>)}</div>
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, ev ? "Corregido" : "Mortandad anotada")(await guardarMortandad({ entornoId: p.entornoId, id: ev?.id, loteId: lote, fecha, cantidad, causa })))}>{ev ? "Guardar corrección" : "Guardar"}</Guardar>
    </div>
  )
}

function FormPesada({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoGalpon }) {
  const [lote, setLote] = useState(ev?.loteId ?? loteId ?? p.data.lotes[0]?.id ?? "")
  const [fecha, setFecha] = useState(String(ev?.datos.fecha ?? hoyISO()))
  const [peso, setPeso] = useState(Number(ev?.datos.peso ?? p.data.lotes.find((l) => l.id === lote)?.pesoPromedioKg ?? 1))
  const [cantidad, setCantidad] = useState(Number(ev?.datos.cantidad ?? 10))
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLote lotes={p.data.lotes} value={lote} onChange={setLote} />
      <Contador label="Peso promedio" value={peso} onChange={setPeso} paso={0.1} unidad="kg por ave" />
      <Contador label="¿Cuántas aves pesaste?" value={cantidad} onChange={setCantidad} min={1} />
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, ev ? "Corregido" : "Pesada anotada")(await guardarPesada({ entornoId: p.entornoId, id: ev?.id, loteId: lote, fecha, pesoKg: peso, cantidad })))}>{ev ? "Guardar corrección" : "Guardar"}</Guardar>
    </div>
  )
}

function FormAlimento({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoGalpon }) {
  const [lote, setLote] = useState(ev?.loteId ?? loteId ?? p.data.lotes[0]?.id ?? "")
  const [fecha, setFecha] = useState(String(ev?.datos.fecha ?? hoyISO()))
  const [kg, setKg] = useState(Number(ev?.datos.kg ?? 25))
  const [tipo, setTipo] = useState(String(ev?.datos.tipo ?? "Iniciador"))
  const [costo, setCosto] = useState(ev?.datos.costo ? String(ev.datos.costo) : "")
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLote lotes={p.data.lotes} value={lote} onChange={setLote} />
      <div className="flex flex-col gap-2"><Pregunta>¿Qué alimento?</Pregunta>
        <div className="grid grid-cols-3 gap-2">{["Iniciador", "Terminador", "Balanceado"].map((t) => <Opcion key={t} activo={tipo === t} onClick={() => setTipo(t)}>{t}</Opcion>)}</div>
      </div>
      <Contador label="¿Cuántos kg?" value={kg} onChange={setKg} paso={25} unidad="kg (una bolsa = 25)" />
      <Campo label="Costo total $ (opcional)" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value.replace(/[^\d.,]/g, ""))} />
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, ev ? "Corregido" : "Alimento anotado")(await guardarAlimento({ entornoId: p.entornoId, id: ev?.id, loteId: lote || null, fecha, kg, tipo, costo: costo ? Number(costo.replace(",", ".")) : null })))}>{ev ? "Guardar corrección" : "Guardar"}</Guardar>
    </div>
  )
}

function FormSanidad({ p, cerrar, loteId, ev }: { p: Props; cerrar: () => void; loteId?: string; ev?: EventoGalpon }) {
  const [lote, setLote] = useState(ev?.loteId ?? loteId ?? p.data.lotes[0]?.id ?? "")
  const [fecha, setFecha] = useState(String(ev?.datos.fecha ?? hoyISO()))
  const [tipo, setTipo] = useState(String(ev?.datos.tipo ?? "vacunacion"))
  const [desc, setDesc] = useState(String(ev?.datos.descripcion ?? ""))
  const [prod, setProd] = useState(String(ev?.datos.producto ?? ""))
  const [dosis, setDosis] = useState(String(ev?.datos.dosis ?? ""))
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLote lotes={p.data.lotes} value={lote} onChange={setLote} />
      <div className="grid grid-cols-2 gap-2">
        <Opcion activo={tipo === "vacunacion"} onClick={() => setTipo("vacunacion")}>Vacuna</Opcion>
        <Opcion activo={tipo === "tratamiento"} onClick={() => setTipo("tratamiento")}>Tratamiento</Opcion>
      </div>
      <Campo label="¿Qué se aplicó?" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej: Gumboro, Newcastle, vitaminas" />
      <div className="grid grid-cols-2 gap-2">
        <Campo label="Producto" value={prod} onChange={(e) => setProd(e.target.value)} />
        <Campo label="Dosis" value={dosis} onChange={(e) => setDosis(e.target.value)} />
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, ev ? "Corregido" : "Anotado")(await guardarSanidadLote({ entornoId: p.entornoId, id: ev?.id, loteId: lote, fecha, tipo, descripcion: desc, producto: prod, dosis })))}>{ev ? "Guardar corrección" : "Guardar"}</Guardar>
    </div>
  )
}

function FormFaena({ p, cerrar, loteId }: { p: Props; cerrar: () => void; loteId?: string }) {
  const [lote, setLote] = useState(loteId ?? p.data.lotes[0]?.id ?? "")
  const vivos = p.data.lotes.find((l) => l.id === lote)?.vivos ?? 0
  const [aves, setAves] = useState(vivos)
  const [kg, setKg] = useState(0)
  const [fecha, setFecha] = useState(hoyISO())
  const [lineas, setLineas] = useState<LineaDestinoUI[]>([])
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-5">
      <ElegirLote lotes={p.data.lotes} value={lote} onChange={(id) => { setLote(id); setAves(p.data.lotes.find((l) => l.id === id)?.vivos ?? 0) }} />
      <Contador label="¿Cuántas aves se faenaron?" value={aves} onChange={setAves} min={1} />
      {aves >= vivos && vivos > 0 && <p className="rounded-xl bg-muted px-3 py-2 text-sm">Son todas las que quedan: el lote se va a cerrar solo.</p>}
      <Contador label="¿Cuántos kg de carne salieron?" value={kg} onChange={setKg} paso={5} unidad="kg" />
      <div className="flex flex-col gap-2">
        <Pregunta>¿A dónde fue? <span className="text-sm font-medium text-muted-foreground">(podés repartir en varios)</span></Pregunta>
        <DestinosEditor opciones={p.data.destinos} lineas={lineas} onChange={setLineas} total={kg} unidad="kg" etiquetaPrecio="$ por kg" />
      </div>
      <Fecha value={fecha} onChange={setFecha} />
      <Guardar pending={pending} onClick={() => start(async () => cerrarCon(cerrar, "Faena anotada")(await registrarFaenaGalpon({ entornoId: p.entornoId, loteId: lote, fecha, aves, kgCarne: kg, destinos: lineasAPayload(lineas) })))}>Guardar faena</Guardar>
    </div>
  )
}

const TITULO: Record<string, string> = { pollitos: "Entraron pollitos", mortandad: "Murieron pollos", pesada: "Pesada", alimento: "Alimento", sanidad: "Vacuna / tratamiento", faena: "Faena" }

export function GalponView(p: Props) {
  const { data } = p
  const [modal, setModal] = useState<Modal>(null)
  const [verTodo, setVerTodo] = useState(false)
  const [pending, start] = useTransition()
  const cerrar = () => setModal(null)

  const ACCIONES = [
    { t: "mortandad", l: "Murieron pollos", icon: Skull, color: "bg-[#4d5e53]" },
    { t: "pesada", l: "Pesada", icon: Scale, color: "bg-[#3f5f72]" },
    { t: "alimento", l: "Alimento", icon: Wheat, color: "bg-[#8a5d0c]" },
    { t: "sanidad", l: "Vacuna / tratamiento", icon: Syringe, color: "bg-[#2f5d50]" },
    { t: "faena", l: "Faena", icon: Scissors, color: "bg-[#9c4528]" },
    { t: "pollitos", l: "Entraron pollitos", icon: Bird, color: "bg-[#16803c]" },
  ] as const

  const deshacer = (ev: EventoGalpon) => {
    const q = { mortandad: "Los pollos vuelven a contarse vivos.", pesada: "Se borra la pesada.", alimento: "Se borra el alimento.", sanidad: "Se borra el tratamiento.", faena: "Se borran la faena y sus destinos.", ingreso: "Se borra el lote (solo si no tiene nada cargado)." }[ev.tipo]
    if (!confirm(`¿Deshacer “${ev.titulo}”? ${q}`)) return
    const fn = { mortandad: borrarMortandad, pesada: borrarPesada, alimento: borrarAlimento, sanidad: borrarSanidadLote, faena: borrarFaenaGalpon, ingreso: borrarLoteVacio }[ev.tipo]
    start(async () => { const r = await fn(p.entornoId, ev.id); if (r.error) toast.error(r.error); else toast.success("Deshecho") })
  }
  const eventos = verTodo ? data.eventos : data.eventos.slice(0, 8)

  return (
    <div className="flex flex-col gap-6">
      {p.puedeEditar && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-extrabold text-foreground">¿Qué pasó?</h3>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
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
        <h3 className="text-lg font-extrabold text-foreground">Lotes en el galpón</h3>
        {!data.lotes.length && <p className="rounded-2xl border-2 border-dashed border-border p-6 text-center text-base text-muted-foreground">No hay lotes activos. Tocá “Entraron pollitos”.</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {data.lotes.map((l) => (
            <div key={l.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xl font-extrabold">{l.nombre}</p>
                  <p className="text-sm text-muted-foreground">{l.galpon ? `${l.galpon} · ` : ""}entraron {l.inicial} el {new Date(l.fechaIngreso + "T12:00:00").toLocaleDateString("es-AR")}</p>
                </div>
                <StatusChip tono={l.mortalidadPct > 8 ? "riesgo" : l.mortalidadPct > 4 ? "atencion" : "exito"} size="sm" dot>día {l.dias}</StatusChip>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-muted/60 px-1 py-2"><p className="font-mono text-2xl font-semibold">{l.vivos}</p><p className="text-[11px] font-semibold text-muted-foreground">vivos</p></div>
                <div className="rounded-xl bg-muted/60 px-1 py-2"><p className="font-mono text-2xl font-semibold">{l.muertos}</p><p className="text-[11px] font-semibold text-muted-foreground">murieron ({NUM.format(l.mortalidadPct)}%)</p></div>
                <div className="rounded-xl bg-muted/60 px-1 py-2"><p className="font-mono text-2xl font-semibold">{l.pesoPromedioKg != null ? NUM.format(l.pesoPromedioKg) : "—"}</p><p className="text-[11px] font-semibold text-muted-foreground">kg promedio</p></div>
                <div className="rounded-xl bg-muted/60 px-1 py-2"><p className="font-mono text-2xl font-semibold">{NUM.format(l.kgAlimento)}</p><p className="text-[11px] font-semibold text-muted-foreground">kg alimento</p></div>
              </div>
              {l.faenados > 0 && <p className="text-sm text-muted-foreground">Ya se faenaron {l.faenados}.</p>}
              {p.puedeEditar && (
                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => setModal({ t: "mortandad", loteId: l.id })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Murieron</button>
                  <button type="button" onClick={() => setModal({ t: "pesada", loteId: l.id })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Pesar</button>
                  <button type="button" onClick={() => setModal({ t: "alimento", loteId: l.id })} className="min-h-12 rounded-xl border-2 border-border text-sm font-bold">Alimento</button>
                  <button type="button" onClick={() => setModal({ t: "faena", loteId: l.id })} className="min-h-12 rounded-xl bg-primary text-sm font-bold text-white">Faena</button>
                </div>
              )}
            </div>
          ))}
        </div>
        {data.cerrados.length > 0 && (
          <p className="text-sm text-muted-foreground">Cerrados hace poco: {data.cerrados.map((l) => `${l.nombre} (${l.faenados} faenados, ${l.muertos} murieron)`).join(" · ")}</p>
        )}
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
                  {["mortandad", "pesada", "alimento", "sanidad"].includes(ev.tipo) && (
                    <button type="button" onClick={() => setModal({ t: ev.tipo as "mortandad", ev })} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-border px-3 text-sm font-bold"><Pencil className="size-3.5" /> Editar</button>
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
          <DialogHeader><DialogTitle className="text-xl font-extrabold">{modal ? (("ev" in modal && modal.ev) ? `Corregir: ${TITULO[modal.t].toLowerCase()}` : TITULO[modal.t]) : ""}</DialogTitle></DialogHeader>
          {modal?.t === "pollitos" && <FormPollitos p={p} cerrar={cerrar} />}
          {modal?.t === "mortandad" && <FormMortandad p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "pesada" && <FormPesada p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "alimento" && <FormAlimento p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "sanidad" && <FormSanidad p={p} cerrar={cerrar} loteId={modal.loteId} ev={modal.ev} />}
          {modal?.t === "faena" && <FormFaena p={p} cerrar={cerrar} loteId={modal.loteId} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
