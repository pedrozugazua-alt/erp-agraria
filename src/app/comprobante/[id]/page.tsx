import { redirect, notFound } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCajaMovimiento, getCajaAdjuntos, esIngreso } from "@/lib/queries/caja"
import { ComprobanteToolbar } from "@/components/cooperadora/print-button"
import { CajaAdjuntos } from "@/components/cooperadora/caja-adjuntos"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 })

const TIPO_LABEL: Record<string, string> = { venta: "Venta", ingreso: "Ingreso", gasto: "Gasto", compra: "Compra" }
const CLASE_LABEL: Record<string, string> = { remito: "Remito", factura: "Factura", recibo: "Recibo" }
const MEDIO_LABEL: Record<string, string> = {
  efectivo: "Efectivo", transferencia: "Transferencia", cuenta_corriente: "Cuenta corriente", tarjeta: "Tarjeta / débito",
}

export default async function ComprobantePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaNombre = activeRole.escuelas?.nombre ?? "Cooperadora Escolar"

  const { id } = await params
  const mov = await getCajaMovimiento(id, activeRole.escuela_id)
  if (!mov) notFound()

  const adjuntos = await getCajaAdjuntos(id, activeRole.escuela_id).catch(() => [])
  const permitirAdjuntar = mov.tipo === "gasto" || mov.tipo === "compra"

  const entra = esIngreso(mov.tipo)
  const esCliente = mov.contraparte_tipo === "cliente"
  const contraparte = `${mov.contraparte_apellido ?? ""} ${mov.contraparte_nombre ?? ""}`.trim() || "Consumidor final"
  const fecha = new Date(mov.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })

  return (
    <div className="min-h-screen bg-[#f2f7f2] print:bg-white p-4 sm:p-8 print:p-0">
      <ComprobanteToolbar />

      <div className="max-w-[800px] mx-auto bg-white border border-[#e8e4dc] print:border-0 rounded-xl print:rounded-none overflow-hidden">
        {/* Cabecera */}
        <div className="flex items-start justify-between px-8 pt-8 pb-5 border-b-2 border-[#16803c]">
          <div>
            <h1 className="text-xl font-bold text-[#111827]">{escuelaNombre}</h1>
            <p className="text-xs text-[#6b7280] mt-0.5">Cooperadora · Comercialización de excedentes</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#16803c]">
              {CLASE_LABEL[mov.comprobante_clase ?? ""] ?? "Comprobante"}
            </p>
            {mov.comprobante_numero && (
              <p className="text-lg font-mono font-bold text-[#111827]">N° {mov.comprobante_numero}</p>
            )}
            <p className="text-xs text-[#6b7280] mt-1">{fecha}</p>
          </div>
        </div>

        {/* Datos */}
        <div className="grid grid-cols-2 gap-6 px-8 py-5 text-sm">
          <div>
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1">
              {esCliente ? "Cliente" : "Proveedor"}
            </p>
            <p className="text-[#111827] font-medium">{contraparte}</p>
            {mov.contraparte_cuit && <p className="text-xs text-[#6b7280]">CUIT/CUIL: {mov.contraparte_cuit}</p>}
            {mov.contraparte_contacto && <p className="text-xs text-[#6b7280]">{mov.contraparte_contacto}</p>}
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1">Operación</p>
            <p className="text-[#111827] font-medium">{TIPO_LABEL[mov.tipo] ?? mov.tipo}</p>
            <p className="text-xs text-[#6b7280]">Pago: {MEDIO_LABEL[mov.medio_pago] ?? mov.medio_pago}</p>
            <p className="text-xs text-[#6b7280] capitalize">Estado: {mov.estado}</p>
          </div>
        </div>

        {/* Ítems */}
        <div className="px-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e8e4dc] text-[10px] text-[#9ca3af] uppercase tracking-wide">
                <th className="text-left font-semibold py-2">Concepto</th>
                <th className="text-center font-semibold py-2 w-20">Cant.</th>
                <th className="text-right font-semibold py-2 w-28">Precio u.</th>
                <th className="text-right font-semibold py-2 w-28">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {mov.items.map((it) => (
                <tr key={it.id} className="border-b border-[#f3f0ea]">
                  <td className="py-2 text-[#111827]">{it.concepto}</td>
                  <td className="py-2 text-center text-[#6b7280] tabular-nums">{it.cantidad}</td>
                  <td className="py-2 text-right text-[#6b7280] tabular-nums">{ARS.format(it.precio_unitario)}</td>
                  <td className="py-2 text-right text-[#111827] font-medium tabular-nums">{ARS.format(it.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totales */}
        <div className="flex justify-end px-8 py-5">
          <div className="w-64 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#6b7280]">
              <span>Subtotal</span>
              <span className="tabular-nums">{ARS.format(mov.subtotal)}</span>
            </div>
            {!!mov.descuento && mov.descuento > 0 && (
              <div className="flex justify-between text-[#6b7280]">
                <span>Descuento</span>
                <span className="tabular-nums">− {ARS.format(mov.descuento)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t-2 border-[#16803c]">
              <span className="font-semibold text-[#374151] uppercase text-xs">Total</span>
              <span className="text-2xl font-bold font-mono" style={{ color: entra ? "#16803c" : "#b45309" }}>
                {ARS.format(mov.total)}
              </span>
            </div>
          </div>
        </div>

        {mov.observaciones && (
          <div className="px-8 pb-5 text-sm">
            <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1">Observaciones</p>
            <p className="text-[#6b7280]">{mov.observaciones}</p>
          </div>
        )}

        {/* Pie */}
        <div className="px-8 py-4 border-t border-[#f0ece4] bg-[#faf8f4] print:bg-white">
          <p className="text-[10px] text-[#9ca3af] text-center">
            Comprobante interno de cooperadora escolar · No válido como factura fiscal
          </p>
        </div>
      </div>

      <CajaAdjuntos movimientoId={id} adjuntos={adjuntos} permitirSubir={permitirAdjuntar} />
    </div>
  )
}
