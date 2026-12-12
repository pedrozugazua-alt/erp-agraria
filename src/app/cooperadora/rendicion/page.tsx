import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/auth/actions"
import { getCajaMovimientos, esIngreso } from "@/lib/queries/caja"
import { PrintButton } from "@/components/export/print-button"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]
const TIPO_LABEL: Record<string, string> = { venta: "Venta", ingreso: "Ingreso", gasto: "Gasto", compra: "Compra" }

export default async function RendicionPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaNombre = activeRole.escuelas?.nombre ?? "Escuela Agraria"

  const { mes: mesParam } = await searchParams
  const hoy = new Date()
  // Período: YYYY-MM (default mes actual)
  const mes = /^\d{4}-\d{2}$/.test(mesParam ?? "") ? mesParam! : hoy.toISOString().slice(0, 7)
  const [anio, mesNum] = mes.split("-").map(Number)
  const periodoLabel = `${MESES[mesNum - 1]} ${anio}`

  const movimientos = await getCajaMovimientos(activeRole.escuela_id).catch(() => [])
  const delMes = movimientos
    .filter((m) => m.fecha.startsWith(mes))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.created_at.localeCompare(b.created_at))

  const vivos = delMes.filter((m) => m.estado !== "anulado")
  const ingresos = vivos.filter((m) => esIngreso(m.tipo)).reduce((s, m) => s + m.total, 0)
  const egresos = vivos.filter((m) => !esIngreso(m.tipo)).reduce((s, m) => s + m.total, 0)
  const saldo = ingresos - egresos

  const emision = hoy.toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })

  return (
    <div className="min-h-screen bg-[#f2f7f2] print:bg-white p-4 sm:p-8 print:p-0">
      {/* Toolbar (no se imprime) */}
      <div className="print:hidden flex items-center justify-between max-w-[800px] mx-auto mb-4">
        <Link href="/cooperadora" className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#111827] transition-colors">
          <ArrowLeft className="w-4 h-4" /> Volver
        </Link>
        <PrintButton label="Imprimir / Guardar PDF" />
      </div>

      {/* Documento */}
      <div className="max-w-[800px] mx-auto bg-white print:bg-white border border-[#e8e4dc] print:border-0 rounded-xl print:rounded-none shadow-sm print:shadow-none p-6 sm:p-10">
        <header className="flex items-start justify-between border-b border-[#e8e4dc] pb-4 mb-6">
          <div>
            <h1 className="text-lg font-bold text-[#111827]">Rendición de Cooperadora</h1>
            <p className="text-sm text-[#6b7280]">{escuelaNombre}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-[#111827] capitalize">{periodoLabel}</p>
            <p className="text-[11px] text-[#9ca3af]">Emitido {emision}</p>
          </div>
        </header>

        {/* Resumen */}
        <div className="grid grid-cols-3 gap-3 mb-6 print-keep">
          <div className="rounded-lg border border-[#e8e4dc] p-3">
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide">Ingresos</p>
            <p className="text-lg font-mono font-bold text-[#16803c] mt-0.5">{ARS.format(ingresos)}</p>
          </div>
          <div className="rounded-lg border border-[#e8e4dc] p-3">
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide">Egresos</p>
            <p className="text-lg font-mono font-bold text-[#dc2626] mt-0.5">{ARS.format(egresos)}</p>
          </div>
          <div className={`rounded-lg border p-3 ${saldo >= 0 ? "border-[#86efac] bg-[#f0fdf4]" : "border-[#fecaca] bg-[#fef2f2]"}`}>
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide">Saldo del período</p>
            <p className={`text-lg font-mono font-bold mt-0.5 ${saldo >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"}`}>{ARS.format(saldo)}</p>
          </div>
        </div>

        {/* Detalle */}
        {delMes.length === 0 ? (
          <p className="text-sm text-[#6b7280] text-center py-10">Sin movimientos registrados en {periodoLabel}.</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-y border-[#e8e4dc] text-[#9ca3af] uppercase text-[9px] tracking-wide">
                <th className="text-left font-semibold py-2 pr-2">Fecha</th>
                <th className="text-left font-semibold py-2 pr-2">Comp.</th>
                <th className="text-left font-semibold py-2 pr-2">Tipo</th>
                <th className="text-left font-semibold py-2 pr-2">Detalle</th>
                <th className="text-left font-semibold py-2 pr-2">Contraparte</th>
                <th className="text-right font-semibold py-2 pl-2">Ingreso</th>
                <th className="text-right font-semibold py-2 pl-2">Egreso</th>
              </tr>
            </thead>
            <tbody>
              {delMes.map((m) => {
                const it = m.items[0]
                const detalle = it ? `${it.concepto}${m.items.length > 1 ? ` +${m.items.length - 1}` : ""}` : "—"
                const contraparte = `${m.contraparte_apellido ?? ""} ${m.contraparte_nombre ?? ""}`.trim() || "—"
                const anulado = m.estado === "anulado"
                const entra = esIngreso(m.tipo)
                return (
                  <tr key={m.id} className={`border-b border-[#f0ece4] ${anulado ? "text-[#c0b8a8] line-through" : "text-[#374151]"}`}>
                    <td className="py-1.5 pr-2 font-mono whitespace-nowrap">{new Date(m.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</td>
                    <td className="py-1.5 pr-2 font-mono text-[#9ca3af]">{m.comprobante_numero ?? "—"}</td>
                    <td className="py-1.5 pr-2">{TIPO_LABEL[m.tipo] ?? m.tipo}</td>
                    <td className="py-1.5 pr-2 max-w-[180px] truncate">{detalle}</td>
                    <td className="py-1.5 pr-2">{contraparte}</td>
                    <td className="py-1.5 pl-2 text-right font-mono">{!anulado && entra ? ARS.format(m.total) : ""}</td>
                    <td className="py-1.5 pl-2 text-right font-mono">{!anulado && !entra ? ARS.format(m.total) : ""}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#111827] font-semibold text-[#111827]">
                <td colSpan={5} className="py-2 text-right pr-2 uppercase text-[10px] tracking-wide">Totales</td>
                <td className="py-2 pl-2 text-right font-mono text-[#16803c]">{ARS.format(ingresos)}</td>
                <td className="py-2 pl-2 text-right font-mono text-[#dc2626]">{ARS.format(egresos)}</td>
              </tr>
            </tfoot>
          </table>
        )}

        {/* Firmas */}
        <div className="grid grid-cols-2 gap-12 mt-16 print-keep">
          {["Tesorero/a", "Presidente/a"].map((cargo) => (
            <div key={cargo} className="text-center">
              <div className="border-t border-[#9ca3af] pt-1.5" />
              <p className="text-[11px] text-[#6b7280]">{cargo} · Cooperadora</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
