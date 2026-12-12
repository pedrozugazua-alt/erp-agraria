"use client"

// UI principal del módulo de plagas: tabs (Dashboard / Mapa / Trampas / Cuevas /
// Hallazgos) con los diálogos de alta. Cada alta usa el PinPicker para poner el
// pin en el mapa de la escuela. Pensado para que lo lean y mantengan alumnos:
// cada bloque está separado y comentado.

import { useState, useActionState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { MapPin, Bug, Skull, Home as HomeIcon, ChevronRight } from "lucide-react"
import dynamic from "next/dynamic"
import { PlagasDashboard } from "./plagas-dashboard"
import { ConfirmDeleteButton } from "./confirm-delete"
import {
  crearTrampa, eliminarTrampa, crearCueva, cambiarEstadoCueva, eliminarCueva, crearHallazgo, eliminarHallazgo,
} from "@/lib/actions/plagas"
import type { TrampaConResumen, Cueva, Hallazgo, Inspeccion } from "@/lib/queries/plagas"
import type { EscuelaCentro } from "@/lib/queries/escuela"

// Leaflet usa `window` al importarse: el mapa se carga solo en el navegador
// (si no, el render del servidor tira 500 "window is not defined").
const cargandoMapa = () => (
  <div className="flex h-64 w-full items-center justify-center rounded-lg border border-border bg-background">
    <p className="text-sm text-muted-foreground">Cargando mapa…</p>
  </div>
)
const PlagasMapa = dynamic(() => import("./plagas-map").then((m) => m.PlagasMapa), { ssr: false, loading: cargandoMapa })
const PinPicker = dynamic(() => import("./plagas-map").then((m) => m.PinPicker), { ssr: false, loading: cargandoMapa })

const INPUT = "w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
const BTN_PRIMARY = "px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50"
const ESTADO_STYLE: Record<string, string> = {
  activa:   "bg-success-muted text-success",
  inactiva: "bg-muted text-muted-foreground",
}

interface Props {
  trampas: TrampaConResumen[]
  cuevas: Cueva[]
  hallazgos: Hallazgo[]
  inspecciones: Inspeccion[]
  escuelaCentro: EscuelaCentro | null
}

export function PlagasCliente({ trampas, cuevas, hallazgos, inspecciones, escuelaCentro }: Props) {
  return (
    <Tabs defaultValue="dashboard">
      <div className="overflow-x-auto -mx-3 sm:mx-0 px-3 sm:px-0">
        <TabsList className="bg-muted border border-border inline-flex gap-1 p-1">
          <TabsTrigger value="dashboard" className="data-[state=active]:bg-card data-[state=active]:text-primary">Dashboard</TabsTrigger>
          <TabsTrigger value="mapa" className="data-[state=active]:bg-card data-[state=active]:text-primary">Mapa</TabsTrigger>
          <TabsTrigger value="trampas" className="data-[state=active]:bg-card data-[state=active]:text-primary">Trampas ({trampas.length})</TabsTrigger>
          <TabsTrigger value="cuevas" className="data-[state=active]:bg-card data-[state=active]:text-primary">Cuevas ({cuevas.length})</TabsTrigger>
          <TabsTrigger value="hallazgos" className="data-[state=active]:bg-card data-[state=active]:text-primary">Hallazgos ({hallazgos.length})</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="dashboard" className="mt-4">
        <PlagasDashboard trampas={trampas} inspecciones={inspecciones} hallazgos={hallazgos} cuevas={cuevas} />
      </TabsContent>

      <TabsContent value="mapa" className="mt-4">
        <PlagasMapa
          trampas={trampas.filter((t) => t.lat != null && t.lng != null).map((t) => ({ id: t.id, codigo: t.codigo, lat: t.lat!, lng: t.lng!, estado: t.estado }))}
          cuevas={cuevas.filter((c) => c.lat != null && c.lng != null).map((c) => ({ id: c.id, lat: c.lat!, lng: c.lng!, estado: c.estado, fecha_deteccion: c.fecha_deteccion }))}
          hallazgos={hallazgos.filter((h) => h.lat != null && h.lng != null).map((h) => ({ id: h.id, lat: h.lat!, lng: h.lng!, tipo: h.tipo, cantidad: h.cantidad, fecha: h.fecha }))}
          escuelaCentro={escuelaCentro}
        />
      </TabsContent>

      <TabsContent value="trampas" className="mt-4"><TrampasTab trampas={trampas} escuelaCentro={escuelaCentro} /></TabsContent>
      <TabsContent value="cuevas" className="mt-4"><CuevasTab cuevas={cuevas} escuelaCentro={escuelaCentro} /></TabsContent>
      <TabsContent value="hallazgos" className="mt-4"><HallazgosTab hallazgos={hallazgos} escuelaCentro={escuelaCentro} /></TabsContent>
    </Tabs>
  )
}

// ── TRAMPAS ───────────────────────────────────────────────────────────────────
function TrampasTab({ trampas, escuelaCentro }: { trampas: TrampaConResumen[]; escuelaCentro: EscuelaCentro | null }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{trampas.length} trampa{trampas.length !== 1 ? "s" : ""}</p>
        <NuevaTrampaDialog escuelaCentro={escuelaCentro} />
      </div>
      {trampas.length === 0 ? (
        <Empty icon={<Bug className="w-8 h-8" />} titulo="Sin trampas" texto="Creá la primera estación de cebo." />
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Código</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Lugar</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Estado</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Inspecciones</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden md:table-cell">Consumo total</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Última</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {trampas.map((t) => (
                <TableRow key={t.id} className="hover:bg-background">
                  <TableCell>
                    <Link href={`/plagas/trampa/${t.id}`} className="text-sm font-mono font-semibold text-primary hover:underline inline-flex items-center gap-1">
                      {t.codigo} <ChevronRight className="w-3 h-3" />
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-foreground">{t.descripcion_lugar ?? "—"}</TableCell>
                  <TableCell><span className={`text-label px-2 py-0.5 rounded font-medium ${ESTADO_STYLE[t.estado]}`}>{t.estado}</span></TableCell>
                  <TableCell className="text-sm font-mono text-right text-muted-foreground hidden sm:table-cell">{t.cant_inspecciones}</TableCell>
                  <TableCell className="text-sm font-mono text-right text-foreground hidden md:table-cell">{t.total_consumido.toLocaleString("es-AR", { maximumFractionDigits: 1 })}</TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground hidden md:table-cell">{t.ultima_inspeccion ? new Date(t.ultima_inspeccion + "T12:00:00Z").toLocaleDateString("es-AR") : "—"}</TableCell>
                  <TableCell className="text-right"><ConfirmDeleteButton action={eliminarTrampa} fields={{ trampa_id: t.id }} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function NuevaTrampaDialog({ escuelaCentro }: { escuelaCentro: EscuelaCentro | null }) {
  const [result, action, pending] = useActionState(crearTrampa, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Trampa creada")
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Nueva trampa</button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Nueva trampa / estación de cebo</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          {pin && (<><input type="hidden" name="lat" value={pin.lat} /><input type="hidden" name="lng" value={pin.lng} /></>)}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Código (opcional)"><input name="codigo" placeholder="Se genera solo (T-001)" className={INPUT} /></Field>
            <Field label="Fecha de colocación"><input type="date" name="fecha_colocacion" defaultValue={new Date().toISOString().split("T")[0]} className={INPUT} /></Field>
          </div>
          <Field label="Descripción del lugar"><input name="descripcion_lugar" placeholder="Ej: depósito de alimentos" className={INPUT} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo de veneno"><input name="tipo_veneno" placeholder="Ej: bromadiolona" className={INPUT} /></Field>
            <Field label="Cantidad inicial (g/dosis)"><input type="number" name="cantidad_inicial" min={0} step="0.01" defaultValue={0} className={INPUT} /></Field>
          </div>
          <Field label="Estado">
            <select name="estado" defaultValue="activa" className={INPUT}><option value="activa">Activa</option><option value="inactiva">Inactiva</option></select>
          </Field>
          <Field label="Ubicación en el mapa"><PinPicker value={pin} onChange={(lat, lng) => setPin({ lat, lng })} escuelaCentro={escuelaCentro} /></Field>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1"><button type="submit" disabled={pending} className={BTN_PRIMARY}>{pending ? "Guardando…" : "Crear trampa"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── CUEVAS ────────────────────────────────────────────────────────────────────
function CuevasTab({ cuevas, escuelaCentro }: { cuevas: Cueva[]; escuelaCentro: EscuelaCentro | null }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{cuevas.length} cueva{cuevas.length !== 1 ? "s" : ""}</p>
        <NuevaCuevaDialog escuelaCentro={escuelaCentro} />
      </div>
      {cuevas.length === 0 ? (
        <Empty icon={<HomeIcon className="w-8 h-8" />} titulo="Sin cuevas" texto="Registrá las madrigueras detectadas." />
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Detección</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Descripción</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Estado</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Cambio</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cuevas.map((c) => (
                <TableRow key={c.id} className="hover:bg-background">
                  <TableCell className="text-xs font-mono text-foreground">{new Date(c.fecha_deteccion + "T12:00:00Z").toLocaleDateString("es-AR")}</TableCell>
                  <TableCell className="text-sm text-foreground">{c.descripcion ?? "—"}</TableCell>
                  <TableCell><span className={`text-label px-2 py-0.5 rounded font-medium ${ESTADO_STYLE[c.estado]}`}>{c.estado}</span></TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground hidden sm:table-cell">{c.fecha_cambio_estado ? new Date(c.fecha_cambio_estado + "T12:00:00Z").toLocaleDateString("es-AR") : "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <ToggleCuevaBtn cueva={c} />
                      <ConfirmDeleteButton action={eliminarCueva} fields={{ cueva_id: c.id }} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

/** Botón para alternar el estado de una cueva (activa ↔ inactiva) con la fecha del cambio. */
function ToggleCuevaBtn({ cueva }: { cueva: Cueva }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const nuevo = cueva.estado === "activa" ? "inactiva" : "activa"
  function toggle() {
    const fd = new FormData()
    fd.set("cueva_id", cueva.id)
    fd.set("estado", nuevo)
    start(async () => { await cambiarEstadoCueva(null, fd); router.refresh() })
  }
  return (
    <button type="button" onClick={toggle} disabled={pending}
      className="text-label px-2 py-0.5 rounded border border-border text-foreground hover:bg-card disabled:opacity-50">
      {pending ? "…" : nuevo === "inactiva" ? "Marcar inactiva" : "Reactivar"}
    </button>
  )
}

function NuevaCuevaDialog({ escuelaCentro }: { escuelaCentro: EscuelaCentro | null }) {
  const [result, action, pending] = useActionState(crearCueva, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cueva registrada")
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button className="inline-flex items-center gap-1 rounded-lg bg-danger px-3 py-1.5 text-xs font-medium text-danger-foreground hover:bg-danger/90"><HomeIcon className="w-3.5 h-3.5" /> Nueva cueva</button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Registrar cueva / madriguera</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          {pin && (<><input type="hidden" name="lat" value={pin.lat} /><input type="hidden" name="lng" value={pin.lng} /></>)}
          <Field label="Fecha de detección"><input type="date" name="fecha_deteccion" defaultValue={new Date().toISOString().split("T")[0]} className={INPUT} /></Field>
          <Field label="Descripción"><input name="descripcion" placeholder="Opcional" className={INPUT} /></Field>
          <Field label="Ubicación en el mapa"><PinPicker value={pin} onChange={(lat, lng) => setPin({ lat, lng })} escuelaCentro={escuelaCentro} /></Field>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1"><button type="submit" disabled={pending} className={BTN_PRIMARY}>{pending ? "Guardando…" : "Registrar cueva"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── HALLAZGOS ─────────────────────────────────────────────────────────────────
function HallazgosTab({ hallazgos, escuelaCentro }: { hallazgos: Hallazgo[]; escuelaCentro: EscuelaCentro | null }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{hallazgos.length} hallazgo{hallazgos.length !== 1 ? "s" : ""}</p>
        <NuevoHallazgoDialog escuelaCentro={escuelaCentro} />
      </div>
      {hallazgos.length === 0 ? (
        <Empty icon={<Skull className="w-8 h-8" />} titulo="Sin hallazgos" texto="Registrá ratas muertas o avistamientos." />
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Observaciones</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {hallazgos.map((h) => (
                <TableRow key={h.id} className="hover:bg-background">
                  <TableCell className="text-xs font-mono text-foreground">{new Date(h.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</TableCell>
                  <TableCell><span className={`text-label px-2 py-0.5 rounded font-medium ${h.tipo === "muerta" ? "bg-danger-muted text-danger" : "bg-warning-muted text-warning"}`}>Rata {h.tipo}</span></TableCell>
                  <TableCell className="text-sm font-mono font-semibold text-right text-foreground">{h.cantidad}</TableCell>
                  <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">{h.observaciones ?? "—"}</TableCell>
                  <TableCell className="text-right"><ConfirmDeleteButton action={eliminarHallazgo} fields={{ hallazgo_id: h.id }} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function NuevoHallazgoDialog({ escuelaCentro }: { escuelaCentro: EscuelaCentro | null }) {
  const [result, action, pending] = useActionState(crearHallazgo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Hallazgo registrado")
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button className="px-3 py-1.5 bg-info text-white text-xs font-medium rounded-lg hover:bg-info inline-flex items-center gap-1"><Skull className="w-3.5 h-3.5" /> Nuevo hallazgo</button>} />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Registrar hallazgo de roedor</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          {pin && (<><input type="hidden" name="lat" value={pin.lat} /><input type="hidden" name="lng" value={pin.lng} /></>)}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Fecha"><input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]} className={INPUT} /></Field>
            <Field label="Tipo"><select name="tipo" defaultValue="muerta" className={INPUT}><option value="muerta">Muerta</option><option value="viva">Viva</option></select></Field>
            <Field label="Cantidad"><input type="number" name="cantidad" min={0} defaultValue={1} className={INPUT} /></Field>
          </div>
          <Field label="Observaciones"><input name="observaciones" placeholder="Opcional" className={INPUT} /></Field>
          <Field label="Ubicación en el mapa"><PinPicker value={pin} onChange={(lat, lng) => setPin({ lat, lng })} escuelaCentro={escuelaCentro} /></Field>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-1"><button type="submit" disabled={pending} className={BTN_PRIMARY}>{pending ? "Guardando…" : "Registrar hallazgo"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Helpers de UI ──────────────────────────────────────────────────────────────
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><label className="text-xs text-muted-foreground">{label}</label>{children}</div>
}

function Empty({ icon, titulo, texto }: { icon: React.ReactNode; titulo: string; texto: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
      <div className="mb-3">{icon}</div>
      <h3 className="text-sm font-semibold text-foreground mb-1">{titulo}</h3>
      <p className="text-xs text-muted-foreground">{texto}</p>
    </div>
  )
}
