"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DataList, type DataListColumn } from "@/components/ui/data-list"
import { EmptyState } from "@/components/ui/empty-state"
import { Encabezado, KpiStrip, KpiCell, FiltrosBar, Segmented, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { StatusChip } from "@/components/ui/status-chip"
import { ExcelButton } from "@/components/export/excel-button"
import { Fuel, Pencil, Plus, Trash2, X } from "lucide-react"
import { eliminarCargaCombustible } from "@/lib/actions/combustibles"
import type { CargaCombustible } from "@/lib/queries/combustibles"
import { claveDestino } from "@/lib/vehiculos-estado"
import { fmtFecha, cn } from "@/lib/utils"
import { toast } from "sonner"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
interface Props {
  cargas: CargaCombustible[]
  desde: string
  hasta: string
  puedeEditar: boolean
}

const importe = (c: CargaCombustible) => (c.precio_litro ?? 0) * c.litros

interface Grupo { clave: string; nombre: string; gasoil: number; nafta: number; importe: number; cargas: number; ultima: string }

export function CombustiblesView({ cargas, desde, hasta, puedeEditar }: Props) {
  const [filtroDestino, setFiltroDestino] = useState<string | null>(null)

  const tot = useMemo(() => ({
    gasoil: cargas.filter((c) => c.tipo === "gasoil").reduce((s, c) => s + c.litros, 0),
    nafta: cargas.filter((c) => c.tipo === "nafta").reduce((s, c) => s + c.litros, 0),
    importe: cargas.reduce((s, c) => s + importe(c), 0),
  }), [cargas])

  // Agrupado por destino ("ford", "Ford " → mismo grupo). Nombre = el primero que aparece.
  const grupos = useMemo(() => {
    const m = new Map<string, Grupo>()
    for (const c of cargas) {
      const k = claveDestino(c.destino)
      const g = m.get(k) ?? { clave: k, nombre: c.destino.trim(), gasoil: 0, nafta: 0, importe: 0, cargas: 0, ultima: c.fecha }
      g[c.tipo] += c.litros
      g.importe += importe(c)
      g.cargas++
      if (c.fecha > g.ultima) g.ultima = c.fecha
      m.set(k, g)
    }
    return [...m.values()].sort((a, b) => b.gasoil + b.nafta - (a.gasoil + a.nafta))
  }, [cargas])

  const porMes = useMemo(() => {
    const m = new Map<string, { gasoil: number; nafta: number; importe: number }>()
    for (const c of cargas) {
      const k = c.fecha.slice(0, 7)
      const r = m.get(k) ?? { gasoil: 0, nafta: 0, importe: 0 }
      r[c.tipo] += c.litros
      r.importe += importe(c)
      m.set(k, r)
    }
    return [...m.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [cargas])

  const visibles = filtroDestino ? cargas.filter((c) => claveDestino(c.destino) === filtroDestino) : cargas
  const nombreFiltro = grupos.find((g) => g.clave === filtroDestino)?.nombre
  const maxLitros = Math.max(1, ...grupos.map((g) => g.gasoil + g.nafta))

  const hoy = new Date().toLocaleDateString("en-CA")
  const anio = hoy.slice(0, 4)
  const rangos = [
    { label: "Este mes", desde: `${hoy.slice(0, 7)}-01`, hasta: hoy },
    { label: "Este año", desde: `${anio}-01-01`, hasta: hoy },
    { label: "Año anterior", desde: `${Number(anio) - 1}-01-01`, hasta: `${Number(anio) - 1}-12-31` },
  ]

  return (
    <div className="space-y-4">
      <Encabezado
        descripcion="Cada carga de gasoil o nafta, a qué vehículo o máquina fue y cuánto se gastó."
        acciones={<>
          <ExcelButton
            filename="combustibles"
            label="Excel"
            className={BOTON_SECUNDARIO}
            headers={["Fecha", "Tipo", "Destino", "Litros", "Precio/L", "Importe", "Responsable", "Observaciones"]}
            rows={cargas.map((c) => [fmtFecha(c.fecha), c.tipo, c.destino, c.litros, c.precio_litro, importe(c) || null, c.responsable, c.observaciones])}
          />
          {puedeEditar && (
            <Link href="/cargar/combustible" className={BOTON_PRINCIPAL}><Plus className="size-4" /> Nueva carga</Link>
          )}
        </>}
      />

      <KpiStrip>
        <KpiCell label="Gasoil" valor={NUM.format(tot.gasoil)} unidad="L" tono="info" />
        <KpiCell label="Nafta" valor={NUM.format(tot.nafta)} unidad="L" tono="atencion" />
        <KpiCell label="Gasto registrado" valor={ARS.format(tot.importe)} sub="solo cargas con precio" />
        <KpiCell label="Cargas" valor={cargas.length} sub={`${fmtFecha(desde)} → ${fmtFecha(hasta)}`} />
      </KpiStrip>

      <FiltrosBar>
        <Segmented label="Período" opciones={rangos.map((r) => ({ label: r.label, href: `/combustibles?desde=${r.desde}&hasta=${r.hasta}`, activo: r.desde === desde && r.hasta === hasta }))} />
        <form method="get" className="flex flex-wrap items-center gap-2">
          <Input type="date" name="desde" defaultValue={desde} aria-label="Desde" className="h-10 w-[150px] border-border" />
          <span className="text-xs text-muted-foreground">a</span>
          <Input type="date" name="hasta" defaultValue={hasta} aria-label="Hasta" className="h-10 w-[150px] border-border" />
          <Button type="submit" variant="outline" className="h-10 border-border">Ver</Button>
        </form>
      </FiltrosBar>

      {cargas.length === 0 ? (
        <EmptyState
          icon={Fuel}
          title="Sin cargas en el período"
          subtitle="Tocá «Nueva carga» para registrar la primera: día, a qué le cargaste y litros."
        />
      ) : (
        <>
          {/* Informe: agrupado por destino */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">Consumo por destino</h3>
              <ExcelButton
                filename="combustibles-por-destino"
                label="Excel del informe"
                headers={["Destino", "Gasoil (L)", "Nafta (L)", "Total (L)", "Importe", "Cargas", "Última carga"]}
                rows={grupos.map((g) => [g.nombre, g.gasoil, g.nafta, g.gasoil + g.nafta, g.importe || null, g.cargas, fmtFecha(g.ultima)])}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-label uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2 text-left font-medium">Destino</th>
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Gasoil</th>
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Nafta</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Importe</th>
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Cargas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {grupos.map((g) => {
                    const total = g.gasoil + g.nafta
                    const activo = filtroDestino === g.clave
                    return (
                      <tr
                        key={g.clave}
                        onClick={() => setFiltroDestino(activo ? null : g.clave)}
                        className={cn("cursor-pointer hover:bg-muted/50", activo && "bg-muted")}
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-foreground">{g.nombre}</p>
                          <div className="mt-1 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-muted">
                            <div className="flex h-full" style={{ width: `${(total / maxLitros) * 100}%` }}>
                              <div className="h-full bg-info" style={{ width: `${(g.gasoil / total) * 100}%` }} />
                              <div className="h-full bg-warning" style={{ width: `${(g.nafta / total) * 100}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{g.gasoil ? NUM.format(g.gasoil) : "—"}</td>
                        <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{g.nafta ? NUM.format(g.nafta) : "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">{NUM.format(total)} L</td>
                        <td className="hidden px-3 py-2.5 text-right tabular-nums text-muted-foreground sm:table-cell">{g.importe ? ARS.format(g.importe) : "—"}</td>
                        <td className="hidden px-3 py-2.5 text-right tabular-nums text-muted-foreground sm:table-cell">{g.cargas}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold">
                    <td className="px-4 py-2.5">Total</td>
                    <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{NUM.format(tot.gasoil)}</td>
                    <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{NUM.format(tot.nafta)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{NUM.format(tot.gasoil + tot.nafta)} L</td>
                    <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{tot.importe ? ARS.format(tot.importe) : "—"}</td>
                    <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{cargas.length}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-border px-4 py-2 text-label text-muted-foreground">
              <span className="mr-1 inline-block size-2 rounded-full bg-info" /> gasoil
              <span className="ml-3 mr-1 inline-block size-2 rounded-full bg-warning" /> nafta · Tocá un destino para ver sus cargas.
            </p>
          </section>

          {/* Por mes */}
          {porMes.length > 1 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">Por mes</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-label uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-2 text-left font-medium">Mes</th>
                      <th className="px-3 py-2 text-right font-medium">Gasoil</th>
                      <th className="px-3 py-2 text-right font-medium">Nafta</th>
                      <th className="px-3 py-2 text-right font-medium">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {porMes.map(([k, r]) => (
                      <tr key={k}>
                        <td className="px-4 py-2">{MESES[Number(k.slice(5, 7)) - 1]} {k.slice(0, 4)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.gasoil ? `${NUM.format(r.gasoil)} L` : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.nafta ? `${NUM.format(r.nafta)} L` : "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.importe ? ARS.format(r.importe) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Listado */}
          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">Cargas</h3>
              {filtroDestino && (
                <button
                  onClick={() => setFiltroDestino(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground hover:bg-muted/70"
                >
                  {nombreFiltro} <X className="size-3" />
                </button>
              )}
            </div>
            <DataList
              rows={visibles}
              columns={COLUMNAS}
              rowKey={(c) => c.id}
              rowTono={(c) => (c.tipo === "gasoil" ? "info" : "atencion")}
              rowActions={puedeEditar ? (c) => (
                <div className="flex items-center gap-0.5">
                  <Link href={`/cargar/combustible?editar=${c.id}`} title="Editar carga" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                    <Pencil className="size-3.5" />
                  </Link>
                  <BorrarCarga carga={c} />
                </div>
              ) : undefined}
            />
          </section>
        </>
      )}
    </div>
  )
}

const COLUMNAS: DataListColumn<CargaCombustible>[] = [
  {
    id: "destino",
    header: "Destino",
    prioridad: "primary",
    cell: (c) => <span className="font-medium">{c.destino}</span>,
  },
  {
    id: "fecha",
    header: "Fecha",
    prioridad: "secondary",
    cell: (c) => fmtFecha(c.fecha),
  },
  {
    id: "tipo",
    header: "Tipo",
    prioridad: "badge",
    cell: (c) => (
      <StatusChip tono={c.tipo === "gasoil" ? "info" : "atencion"} size="sm">
        {c.tipo === "gasoil" ? "Gasoil" : "Nafta"}
      </StatusChip>
    ),
  },
  {
    id: "litros",
    header: "Litros",
    prioridad: "meta",
    numeric: true,
    cell: (c) => <span className="font-mono font-semibold">{NUM.format(c.litros)} L</span>,
  },
  {
    id: "importe",
    header: "Importe",
    prioridad: "meta",
    numeric: true,
    cell: (c) => (c.precio_litro ? ARS.format(importe(c)) : <span className="text-muted-foreground">—</span>),
  },
  {
    id: "resp",
    header: "Responsable",
    cell: (c) => <span className="text-muted-foreground">{[c.responsable, c.observaciones].filter(Boolean).join(" · ") || "—"}</span>,
  },
]

function BorrarCarga({ carga: c }: { carga: CargaCombustible }) {
  const [pending, start] = useTransition()
  return (
    <button
      onClick={() => {
        if (!confirm(`¿Borrar la carga de ${NUM.format(c.litros)} L a ${c.destino}?`)) return
        start(async () => {
          const r = await eliminarCargaCombustible(c.id)
          if (r?.error) toast.error(r.error)
          else toast.success("Carga eliminada")
        })
      }}
      disabled={pending}
      title="Eliminar carga"
      className="rounded p-1.5 text-muted-foreground hover:bg-danger-muted hover:text-danger disabled:opacity-50"
    >
      <Trash2 className="size-3.5" />
    </button>
  )
}
