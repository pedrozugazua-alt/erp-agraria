"use client"

import { conCarga } from "@/lib/navegacion"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusChip } from "@/components/ui/status-chip"
import { ClipboardCheck, Fuel, Pencil, Plus, ShieldCheck, Trash2, Wrench, FileText } from "lucide-react"
import { eliminarRegistroVehiculo, eliminarVehiculo } from "@/lib/actions/vehiculos"
import type { Vehiculo, VehiculoRegistro, VehiculoDocumento } from "@/lib/queries/vehiculos"
import { estadoVencimiento, labelRegistro, labelTipoVehiculo } from "@/lib/vehiculos-estado"
import { fmtFecha, cn } from "@/lib/utils"
import { toast } from "sonner"
import { RegistroDialog, VehiculoDialog } from "./vehiculo-dialogs"
import { VehiculoDocumentos } from "./vehiculo-documentos"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

const ICONO: Record<string, React.ElementType> = { vtv: ClipboardCheck, mantenimiento: Wrench, seguro: ShieldCheck, otro: FileText }

interface Props {
  vehiculo: Vehiculo
  registros: VehiculoRegistro[]
  cargas: { id: string; fecha: string; tipo: string; litros: number; precio_litro: number | null }[]
  documentos: VehiculoDocumento[]
  escuelaId: string
  puedeEditar: boolean
}

export function VehiculoDetalle({ vehiculo: v, registros, cargas, documentos, escuelaId, puedeEditar }: Props) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<string | null>(null)
  const [borrando, startBorrar] = useTransition()

  const ultimaVtv = registros.find((r) => r.tipo === "vtv") ?? null
  const ultimoSeguro = registros.find((r) => r.tipo === "seguro") ?? null
  const ultimoMant = registros.find((r) => r.tipo === "mantenimiento") ?? null
  const vtv = estadoVencimiento(ultimaVtv?.vencimiento ?? null)
  const seguro = estadoVencimiento(ultimoSeguro?.vencimiento ?? null)
  const gastoMant = registros.reduce((s, r) => s + Number(r.costo ?? 0), 0)
  const anio = new Date().getFullYear().toString()
  const litrosAnio = cargas.filter((c) => c.fecha.startsWith(anio)).reduce((s, c) => s + Number(c.litros), 0)
  const visibles = filtro ? registros.filter((r) => r.tipo === filtro) : registros

  const borrarVehiculo = () => {
    if (!confirm(`¿Borrar ${v.nombre} y TODO su historial? Si ya no se usa, mejor editalo y marcalo "Dado de baja".`)) return
    startBorrar(async () => {
      const r = await eliminarVehiculo(v.id)
      if (r?.error) toast.error(r.error)
      else { toast.success("Vehículo eliminado"); conCarga(router).push("/vehiculos") }
    })
  }

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card p-4">
        <div>
          <p className="text-lg font-semibold text-foreground">{v.nombre}</p>
          <p className="text-sm text-muted-foreground">
            {[labelTipoVehiculo(v.tipo), v.marca, v.modelo, v.anio, v.patente, v.combustible].filter(Boolean).join(" · ")}
          </p>
          {v.observaciones && <p className="mt-1 text-xs text-muted-foreground">{v.observaciones}</p>}
          {!v.activo && <StatusChip className="mt-2" size="sm">Dado de baja</StatusChip>}
        </div>
        {puedeEditar && (
          <div className="flex gap-2">
            <VehiculoDialog
              vehiculo={v}
              trigger={<Button variant="outline" className="gap-1.5 border-border"><Pencil className="size-3.5" /> Editar</Button>}
            />
            <Button variant="outline" onClick={borrarVehiculo} disabled={borrando} className="border-border text-danger hover:bg-danger-muted">
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Estado */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <EstadoBox titulo="VTV" estado={vtv} detalle={ultimaVtv ? `Hecha ${fmtFecha(ultimaVtv.fecha)} · vence ${fmtFecha(ultimaVtv.vencimiento!)}${ultimaVtv.resultado ? ` · ${ultimaVtv.resultado}` : ""}` : "Sin VTV registrada"} />
        <EstadoBox titulo="Seguro" estado={seguro} detalle={ultimoSeguro?.vencimiento ? `Vence ${fmtFecha(ultimoSeguro.vencimiento)}` : "Sin seguro registrado"} />
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Último mantenimiento</p>
          <p className="mt-1 font-semibold text-foreground">{ultimoMant ? fmtFecha(ultimoMant.fecha) : "—"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {ultimoMant?.vencimiento ? `Próximo: ${fmtFecha(ultimoMant.vencimiento)}` : ultimoMant?.descripcion ?? ""}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">Combustible {anio}</p>
          <p className="mt-1 font-semibold text-foreground">{NUM.format(litrosAnio)} L</p>
          <p className="text-xs text-muted-foreground">Gastos registrados: {ARS.format(gastoMant)}</p>
        </div>
      </div>

      <VehiculoDocumentos vehiculoId={v.id} escuelaId={escuelaId} documentos={documentos} puedeEditar={puedeEditar} />

      {/* Historial */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {[null, "vtv", "mantenimiento", "seguro", "otro"].map((t) => (
              <button
                key={t ?? "todos"}
                onClick={() => setFiltro(t)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium",
                  filtro === t ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                {t ? labelRegistro(t) : "Todo"}
              </button>
            ))}
          </div>
          {puedeEditar && (
            <div className="flex gap-2">
              <RegistroDialog
                vehiculoId={v.id}
                tipoInicial="vtv"
                trigger={<Button variant="outline" className="gap-1.5 border-border"><ClipboardCheck className="size-4" /> Cargar VTV</Button>}
              />
              <RegistroDialog
                vehiculoId={v.id}
                trigger={<Button className="gap-1.5 bg-primary text-white hover:bg-primary"><Plus className="size-4" /> Mantenimiento</Button>}
              />
            </div>
          )}
        </div>

        {visibles.length === 0 ? (
          <EmptyState icon={Wrench} title="Sin registros" subtitle="Cargá la VTV, el seguro o un mantenimiento para empezar el historial." />
        ) : (
          <ol className="divide-y divide-border rounded-lg border border-border bg-card">
            {visibles.map((r) => <RegistroItem key={r.id} r={r} vehiculoId={v.id} puedeEditar={puedeEditar} esUltimo={r === ultimaVtv || r === ultimoSeguro} />)}
          </ol>
        )}
      </section>

      {/* Cargas de combustible */}
      {cargas.length > 0 && (
        <section className="rounded-lg border border-border bg-card">
          <h3 className="flex items-center gap-1.5 border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
            <Fuel className="size-4" /> Cargas de combustible
          </h3>
          <ul className="max-h-72 divide-y divide-border overflow-auto text-sm">
            {cargas.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-4 py-2">
                <span className="text-muted-foreground">{fmtFecha(c.fecha)}</span>
                <span className="capitalize text-muted-foreground">{c.tipo}</span>
                <span className="font-mono font-semibold">{NUM.format(Number(c.litros))} L</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function EstadoBox({ titulo, estado, detalle }: { titulo: string; estado: ReturnType<typeof estadoVencimiento>; detalle: string }) {
  const franja = { riesgo: "border-l-danger", atencion: "border-l-warning", exito: "border-l-success", neutral: "" }[estado.tono]
  return (
    <div className={cn("rounded-lg border border-border bg-card p-3", franja && `border-l-[3px] ${franja}`)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{titulo}</p>
        <StatusChip tono={estado.tono} size="sm" dot>{estado.label}</StatusChip>
      </div>
      <p className="mt-1.5 text-xs text-foreground">{detalle}</p>
    </div>
  )
}

function RegistroItem({ r, vehiculoId, puedeEditar, esUltimo }: { r: VehiculoRegistro; vehiculoId: string; puedeEditar: boolean; esUltimo: boolean }) {
  const [pending, start] = useTransition()
  const Icon = ICONO[r.tipo] ?? FileText
  const venc = r.vencimiento && (r.tipo === "vtv" || r.tipo === "seguro") && esUltimo ? estadoVencimiento(r.vencimiento) : null

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{labelRegistro(r.tipo)}</span>
          <span className="text-xs text-muted-foreground">{fmtFecha(r.fecha)}</span>
          {r.resultado && <StatusChip size="sm" tono={r.resultado === "Apta" ? "exito" : r.resultado === "Rechazada" ? "riesgo" : "atencion"}>{r.resultado}</StatusChip>}
          {venc && <StatusChip size="sm" tono={venc.tono} dot>{venc.label}</StatusChip>}
        </div>
        {r.descripcion && <p className="text-sm text-foreground">{r.descripcion}</p>}
        <p className="text-xs text-muted-foreground">
          {[
            r.vencimiento && `${r.tipo === "mantenimiento" ? "Próximo" : "Vence"} ${fmtFecha(r.vencimiento)}`,
            r.taller,
            r.km != null && `${NUM.format(Number(r.km))} km/h`,
            r.costo != null && ARS.format(Number(r.costo)),
          ].filter(Boolean).join(" · ")}
        </p>
      </div>
      {puedeEditar && (
        <div className="flex shrink-0 items-center gap-0.5">
          <RegistroDialog
            vehiculoId={vehiculoId}
            registro={r}
            trigger={<button title="Editar" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="size-3.5" /></button>}
          />
          <button
            title="Eliminar"
            disabled={pending}
            onClick={() => {
              if (!confirm(`¿Borrar este registro de ${labelRegistro(r.tipo)}?`)) return
              start(async () => {
                const res = await eliminarRegistroVehiculo(r.id, vehiculoId)
                if (res?.error) toast.error(res.error)
                else toast.success("Registro eliminado")
              })
            }}
            className="rounded p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger disabled:opacity-50"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      )}
    </li>
  )
}
