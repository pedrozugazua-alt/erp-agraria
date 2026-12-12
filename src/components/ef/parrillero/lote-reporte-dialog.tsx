"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { ParrilleroLote, ParrilleroFaena } from "@/lib/queries/parrillero"
import { fechaLocal } from "@/lib/utils"

interface Props {
  lote: ParrilleroLote
  faenas: ParrilleroFaena[]
  open: boolean
  onClose: () => void
}

function fmt(n: number | null | undefined, decimals = 0) {
  if (n == null) return "—"
  return n.toLocaleString("es-AR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtPeso(n: number | null | undefined) {
  if (n == null) return "—"
  return `${(n / 1000).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`
}

export function LoteReporteDialog({ lote, faenas, open, onClose }: Props) {
  const fechaIngreso = fechaLocal(lote.fecha_ingreso).toLocaleDateString("es-AR")
  const fechaCierre = lote.fecha_cierre
    ? fechaLocal(lote.fecha_cierre).toLocaleDateString("es-AR")
    : null

  const diasVida = lote.fecha_cierre
    ? Math.floor((fechaLocal(lote.fecha_cierre).getTime() - fechaLocal(lote.fecha_ingreso).getTime()) / 86400000)
    : Math.floor((Date.now() - fechaLocal(lote.fecha_ingreso).getTime()) / 86400000)

  // Faena totals
  const totalFaenados = faenas.reduce((s, f) => s + f.cantidad_faenados, 0)
  const totalPesoVivoKg = faenas.reduce((s, f) => s + (f.peso_vivo_total_kg ?? 0), 0)
  const totalPesoCanalKg = faenas.reduce((s, f) => s + (f.peso_canal_total_kg ?? 0), 0)

  // Revenue = sum(precio_kg × peso_canal_total_kg) — only for faenas that have both
  const ingresosVenta = faenas.reduce((s, f) => {
    if (f.precio_kg != null && f.peso_canal_total_kg != null) {
      return s + f.precio_kg * f.peso_canal_total_kg
    }
    return s
  }, 0)

  const rendimientoCanal = totalPesoVivoKg > 0 ? (totalPesoCanalKg / totalPesoVivoKg) * 100 : null

  // Promedios PONDERADOS por la cantidad de aves de cada faena (no promedio simple
  // de los promedios): una faena de 42 aves pesa el doble que una de 21 en el resultado.
  const pesoParaProm = totalPesoCanalKg > 0 ? totalPesoCanalKg : totalPesoVivoKg
  const promKgPorAve = totalFaenados > 0 && pesoParaProm > 0 ? pesoParaProm / totalFaenados : null
  const promDias = totalFaenados > 0
    ? faenas.reduce((s, f) => {
        const d = Math.round(
          (fechaLocal(f.fecha_faena).getTime() - fechaLocal(lote.fecha_ingreso).getTime()) / 86400000
        )
        return s + f.cantidad_faenados * d
      }, 0) / totalFaenados
    : null

  // Conversion alimenticia
  const gananciaKgTotal = totalFaenados > 0 && lote.peso_ingreso_gr
    ? ((lote.ultimo_peso_gr ?? (totalPesoVivoKg > 0 ? (totalPesoVivoKg / totalFaenados) * 1000 : null) ?? 0) - lote.peso_ingreso_gr) / 1000 * lote.aves_actuales
    : null
  const ca = lote.total_alimento_kg > 0 && gananciaKgTotal && gananciaKgTotal > 0
    ? lote.total_alimento_kg / gananciaKgTotal
    : null

  // Costs
  const costoPollosBB = lote.costo_pollos_bb ?? 0
  const costoAlimento = lote.total_costo_alimento ?? 0
  const costoSanitarios = lote.costo_sanitarios ?? 0
  const costoOperario = lote.costo_operario ?? 0
  const costoTransporte = lote.costo_transporte ?? 0
  const costoOtros = lote.costo_otros ?? 0
  const costoTotal = costoPollosBB + costoAlimento + costoSanitarios + costoOperario + costoTransporte + costoOtros

  const utilidad = ingresosVenta > 0 || costoTotal > 0 ? ingresosVenta - costoTotal : null
  const utilidadPorAve = utilidad != null && totalFaenados > 0 ? utilidad / totalFaenados : null

  const costoRows = [
    { label: "Pollos BB", value: costoPollosBB },
    { label: "Alimento", value: costoAlimento },
    { label: "Sanitarios", value: costoSanitarios },
    { label: "Operario / Mano de obra", value: costoOperario },
    { label: "Transporte / Flete", value: costoTransporte },
    { label: "Otros", value: costoOtros },
  ]

  const hasCostos = costoTotal > 0
  const hasVenta = ingresosVenta > 0

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-lg bg-white border-[#d4e8d4] overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-[#111827]">Reporte de lote</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-1">
          {/* Encabezado */}
          <div className="bg-[#f2f7f2] rounded-lg px-4 py-3 space-y-0.5">
            <p className="font-semibold text-[#111827]">{lote.nombre}</p>
            <p className="text-xs text-[#6b7280]">
              {[lote.raza, lote.proveedor].filter(Boolean).join(" · ") || "Sin datos de línea"}
            </p>
            <p className="text-xs text-[#9ca3af]">
              Ingreso: {fechaIngreso}
              {fechaCierre && <> · Cierre: {fechaCierre}</>}
              {" "}· {diasVida} días
            </p>
          </div>

          {/* Resumen productivo */}
          <section>
            <p className="text-xs font-semibold text-[#6b7280] uppercase tracking-wide mb-2">Resultado productivo</p>
            <div className="grid grid-cols-2 gap-2">
              <StatCell label="Ingresaron" value={fmt(lote.cantidad_inicial)} />
              <StatCell label="Bajas (mortalidad)" value={`${fmt(lote.bajas_acumuladas)} (${lote.cantidad_inicial > 0 ? ((lote.bajas_acumuladas / lote.cantidad_inicial) * 100).toFixed(1) : "—"}%)`} />
              <StatCell label="Faenados" value={fmt(totalFaenados || null)} />
              <StatCell label="Días de vida" value={fmt(diasVida)} />
            </div>

            {(totalPesoVivoKg > 0 || totalPesoCanalKg > 0) && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                {totalPesoVivoKg > 0 && <StatCell label="Peso vivo total" value={`${fmt(totalPesoVivoKg, 1)} kg`} />}
                {totalPesoCanalKg > 0 && <StatCell label="Peso canal total" value={`${fmt(totalPesoCanalKg, 1)} kg`} />}
                {rendimientoCanal != null && <StatCell label="Rendimiento canal" value={`${rendimientoCanal.toFixed(1)}%`} />}
                {lote.total_alimento_kg > 0 && <StatCell label="Total alimento" value={`${fmt(lote.total_alimento_kg, 0)} kg`} />}
                {promKgPorAve != null && <StatCell label="Promedio por ave" value={`${promKgPorAve.toFixed(3)} kg`} />}
                {promDias != null && <StatCell label="Días promedio" value={promDias.toFixed(1)} />}
              </div>
            )}

            {ca != null && (
              <div className="mt-2 bg-[#dcfce7] rounded-lg px-3 py-2 flex items-center justify-between">
                <span className="text-xs text-[#15803d] font-medium">Conversión alimenticia (CA)</span>
                <span className="font-mono font-bold text-[#15803d]">{ca.toFixed(2)}</span>
              </div>
            )}

            {lote.ultimo_peso_gr && (
              <div className="mt-2 text-xs text-[#9ca3af] text-right">
                Último peso registrado: <span className="font-mono text-[#6b7280]">{fmtPeso(lote.ultimo_peso_gr)}/ave</span>
              </div>
            )}
          </section>

          {/* Detalle de faenas */}
          {faenas.length > 0 && (
            <section>
              <p className="text-xs font-semibold text-[#6b7280] uppercase tracking-wide mb-2">Faenas</p>
              <div className="rounded-lg border border-[#d4e8d4] overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#f2f7f2] text-[#6b7280]">
                      <th className="px-3 py-2 text-left font-medium">Fecha</th>
                      <th className="px-3 py-2 text-right font-medium">Cant.</th>
                      <th className="px-3 py-2 text-right font-medium hidden sm:table-cell">Canal (kg)</th>
                      <th className="px-3 py-2 text-right font-medium">$/kg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {faenas.map((f) => (
                      <tr key={f.id} className="border-t border-[#f0f5f0]">
                        <td className="px-3 py-2 font-mono">{fechaLocal(f.fecha_faena).toLocaleDateString("es-AR")}</td>
                        <td className="px-3 py-2 text-right font-mono">{f.cantidad_faenados}</td>
                        <td className="px-3 py-2 text-right font-mono hidden sm:table-cell">
                          {f.peso_canal_total_kg != null ? fmt(f.peso_canal_total_kg, 1) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {f.precio_kg != null ? `$${fmt(f.precio_kg, 2)}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Costos */}
          <section>
            <p className="text-xs font-semibold text-[#6b7280] uppercase tracking-wide mb-2">Costos</p>
            {!hasCostos ? (
              <p className="text-xs text-[#9ca3af] italic">
                No hay costos cargados. Usá el botón <strong>$ Costos</strong> en la tarjeta del lote para ingresarlos.
              </p>
            ) : (
              <div className="rounded-lg border border-[#d4e8d4] overflow-hidden">
                <table className="w-full text-xs">
                  <tbody>
                    {costoRows.map((r) => r.value > 0 && (
                      <tr key={r.label} className="border-b border-[#f0f5f0]">
                        <td className="px-3 py-2 text-[#374151]">{r.label}</td>
                        <td className="px-3 py-2 text-right font-mono text-[#1f2937]">${fmt(r.value, 0)}</td>
                      </tr>
                    ))}
                    <tr className="bg-[#f2f7f2]">
                      <td className="px-3 py-2 font-semibold text-[#111827]">Total costos</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-[#111827]">${fmt(costoTotal, 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Resultado económico */}
          {(hasCostos || hasVenta) && (
            <section>
              <p className="text-xs font-semibold text-[#6b7280] uppercase tracking-wide mb-2">Resultado económico</p>
              <div className="rounded-lg border border-[#d4e8d4] overflow-hidden">
                <table className="w-full text-xs">
                  <tbody>
                    {hasVenta && (
                      <tr className="border-b border-[#f0f5f0]">
                        <td className="px-3 py-2 text-[#374151]">Ingresos por venta</td>
                        <td className="px-3 py-2 text-right font-mono text-[#15803d] font-semibold">${fmt(ingresosVenta, 0)}</td>
                      </tr>
                    )}
                    {hasCostos && (
                      <tr className="border-b border-[#f0f5f0]">
                        <td className="px-3 py-2 text-[#374151]">Total costos</td>
                        <td className="px-3 py-2 text-right font-mono text-red-600 font-semibold">−${fmt(costoTotal, 0)}</td>
                      </tr>
                    )}
                    {utilidad != null && (
                      <tr className={utilidad >= 0 ? "bg-[#dcfce7]" : "bg-[#fee2e2]"}>
                        <td className="px-3 py-2 font-bold text-[#111827]">Utilidad</td>
                        <td className={`px-3 py-2 text-right font-mono font-bold text-lg ${utilidad >= 0 ? "text-[#15803d]" : "text-red-600"}`}>
                          {utilidad >= 0 ? "" : "−"}${fmt(Math.abs(utilidad), 0)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {utilidadPorAve != null && (
                <p className="text-xs text-[#9ca3af] text-right mt-1">
                  Utilidad por ave faenada:{" "}
                  <span className={`font-mono font-semibold ${utilidadPorAve >= 0 ? "text-[#15803d]" : "text-red-600"}`}>
                    {utilidadPorAve >= 0 ? "" : "−"}${Math.abs(utilidadPorAve).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </p>
              )}
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#f2f7f2] rounded-lg px-3 py-2">
      <p className="text-[10px] text-[#9ca3af]">{label}</p>
      <p className="font-mono font-semibold text-[#111827] text-sm">{value}</p>
    </div>
  )
}
