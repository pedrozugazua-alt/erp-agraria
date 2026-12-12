"use client"

import Link from "next/link"
import { Encabezado, KpiStrip, KpiCell, BOTON_PRINCIPAL } from "@/components/ui/molde"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusChip } from "@/components/ui/status-chip"
import { Car, Plus, Tractor, Wrench, AlertTriangle } from "lucide-react"
import type { VehiculoResumen } from "@/lib/queries/vehiculos"
import { estadoVencimiento, labelTipoVehiculo, labelDocumento } from "@/lib/vehiculos-estado"
import { fmtFecha, cn } from "@/lib/utils"
import { VehiculoDialog } from "./vehiculo-dialogs"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 })

interface DocVenc { vehiculo_id: string; tipo: string; titular: string | null; vencimiento: string }

export function VehiculosView({ vehiculos, documentos = [], puedeEditar }: { vehiculos: VehiculoResumen[]; documentos?: DocVenc[]; puedeEditar: boolean }) {
  const activos = vehiculos.filter((v) => v.activo)
  const bajas = vehiculos.filter((v) => !v.activo)

  // Avisos: VTV/seguro vencidos o por vencer (solo de los que tienen registro)
  const avisos = activos.flatMap((v) =>
    (["vtv", "seguro"] as const).flatMap((k) => {
      const r = v[k]
      if (!r?.vencimiento) return []
      const e = estadoVencimiento(r.vencimiento)
      return e.tono === "riesgo" || e.tono === "atencion" ? [{ v, k, e, venc: r.vencimiento }] : []
    })
  )
  // + documentos adjuntos con vencimiento (carnet del chofer, seguro, cédula azul…)
  const porId = new Map(activos.map((v) => [v.id, v]))
  const avisosDocs = documentos.flatMap((d) => {
    const v = porId.get(d.vehiculo_id)
    if (!v) return []
    const e = estadoVencimiento(d.vencimiento)
    return e.tono === "riesgo" || e.tono === "atencion"
      ? [{ key: `doc-${d.vehiculo_id}-${d.tipo}-${d.titular ?? ""}`, v, texto: `${labelDocumento(d.tipo)}${d.titular ? ` (${d.titular})` : ""}`, e, venc: d.vencimiento }]
      : []
  })
  const todosAvisos = [
    ...avisos.map(({ v, k, e, venc }) => ({ key: `${v.id}-${k}`, v, texto: k === "vtv" ? "VTV" : "Seguro", e, venc })),
    ...avisosDocs,
  ]

  return (
    <div className="space-y-4">
      <Encabezado
        descripcion="Cada vehículo guarda su VTV, seguros, documentos y mantenimientos. Sus cargas de combustible se ven en la ficha."
        acciones={puedeEditar ? (
          <VehiculoDialog trigger={<button type="button" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Nuevo vehículo</button>} />
        ) : undefined}
      />

      {vehiculos.length > 0 && (
        <KpiStrip>
          <KpiCell label="Vehículos activos" valor={activos.length} sub={bajas.length ? `${bajas.length} dado${bajas.length > 1 ? "s" : ""} de baja` : "todos en uso"} />
          <KpiCell label="Vencidos" valor={todosAvisos.filter((a) => a.e.tono === "riesgo").length} tono={todosAvisos.some((a) => a.e.tono === "riesgo") ? "riesgo" : "exito"} sub="VTV, seguro o documentos" />
          <KpiCell label="Por vencer" valor={todosAvisos.filter((a) => a.e.tono === "atencion").length} tono={todosAvisos.some((a) => a.e.tono === "atencion") ? "atencion" : "neutral"} sub="próximos 30 días" />
          <KpiCell label="Combustible este año" valor={NUM.format(activos.reduce((s, v) => s + (v.litrosAnio ?? 0), 0))} unidad="L" href="/combustibles" />
        </KpiStrip>
      )}

      {todosAvisos.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-warning/30 bg-warning-muted p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-warning">
            <AlertTriangle className="size-4" /> Vencimientos a atender
          </p>
          {todosAvisos.map(({ key, v, texto, e, venc }) => (
            <Link key={key} href={`/vehiculos/${v.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
              <span className="text-foreground">{v.nombre} · {texto} ({fmtFecha(venc)})</span>
              <StatusChip tono={e.tono} size="sm" dot>{e.label}</StatusChip>
            </Link>
          ))}
        </div>
      )}

      {vehiculos.length === 0 ? (
        <EmptyState
          icon={Car}
          title="Sin vehículos cargados"
          subtitle="Agregá la Ford, la combi, los tractores… y después cargá su VTV y mantenimientos."
        />
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {[...activos, ...bajas].map((v) => <VehiculoCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  )
}

function VehiculoCard({ v }: { v: VehiculoResumen }) {
  const Icon = v.tipo === "tractor" || v.tipo === "maquina" ? Tractor : Car
  const vtv = estadoVencimiento(v.vtv?.vencimiento ?? null)
  const seguro = estadoVencimiento(v.seguro?.vencimiento ?? null)
  const sub = [v.marca, v.modelo, v.anio].filter(Boolean).join(" ")

  return (
    <Link
      href={`/vehiculos/${v.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
        !v.activo && "opacity-60"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground">{v.nombre}</p>
          <p className="truncate text-xs text-muted-foreground">
            {labelTipoVehiculo(v.tipo)}{sub ? ` · ${sub}` : ""}{v.patente ? ` · ${v.patente}` : ""}
          </p>
        </div>
        {!v.activo && <StatusChip size="sm">Baja</StatusChip>}
      </div>

      <div className="space-y-1.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">VTV</span>
          <span className="flex items-center gap-2">
            {v.vtv?.vencimiento && <span className="text-xs text-muted-foreground">vence {fmtFecha(v.vtv.vencimiento)}</span>}
            <StatusChip tono={vtv.tono} size="sm" dot>{vtv.label}</StatusChip>
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Seguro</span>
          <StatusChip tono={seguro.tono} size="sm" dot>{seguro.label}</StatusChip>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-muted-foreground"><Wrench className="size-3" /> Último service</span>
          <span className="text-xs text-foreground">{v.ultimoMantenimiento ? fmtFecha(v.ultimoMantenimiento.fecha) : "—"}</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted-foreground">
        <span>{v.registros} registro{v.registros === 1 ? "" : "s"}</span>
        <span>{v.litrosAnio ? `${NUM.format(v.litrosAnio)} L este año` : "sin cargas este año"}</span>
      </div>
    </Link>
  )
}
