"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Receipt, FileText, Search } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RegistrarMovimientoDialog } from "@/components/cooperadora/registrar-movimiento-dialog"
import { AnularMovimientoButton } from "@/components/cooperadora/anular-movimiento-button"
import { ExcelButton } from "@/components/export/excel-button"
import type { CajaMovimiento } from "@/lib/queries/caja"

const ENTRAN = ["venta", "ingreso"]
const esIngreso = (tipo: string) => ENTRAN.includes(tipo)

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

const TIPO_STYLE: Record<string, string> = {
  venta:   "bg-success-muted text-success",
  ingreso: "bg-success-muted text-success",
  gasto:   "bg-danger-muted text-warning",
  compra:  "bg-warning-muted text-warning",
}
const TIPO_LABEL: Record<string, string> = { venta: "Venta", ingreso: "Ingreso", gasto: "Gasto", compra: "Compra" }
const ESTADO_STYLE: Record<string, string> = {
  cobrado:   "bg-success-muted text-success",
  pagado:    "bg-success-muted text-success",
  pendiente: "bg-warning-muted text-warning",
  anulado:   "bg-muted text-muted-foreground",
}
const MEDIO_LABEL: Record<string, string> = {
  efectivo: "Efectivo", transferencia: "Transferencia", cuenta_corriente: "Cta. corriente", tarjeta: "Tarjeta / débito", cheque: "Cheque",
}

const SELECT_CLS = "rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

interface Props {
  movimientos: CajaMovimiento[]
  productos: { id: string; nombre: string; unidad_medida: string }[]
  proximoNumero: string
  puedeRegistrar: boolean
  periodo: string
}

export function CajaMovimientosPanel({ movimientos, productos, proximoNumero, puedeRegistrar, periodo }: Props) {
  const [tipo, setTipo] = useState("todos")
  const [estado, setEstado] = useState("todos")
  const [mes, setMes] = useState("todos")
  const [q, setQ] = useState("")

  // Meses presentes en los datos (para el selector)
  const meses = useMemo(() => {
    const set = new Set(movimientos.map((m) => m.fecha.slice(0, 7)))
    return [...set].sort((a, b) => b.localeCompare(a))
  }, [movimientos])

  const filtradas = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return movimientos.filter((m) => {
      if (tipo === "ingresos" && !esIngreso(m.tipo)) return false
      if (tipo === "egresos" && esIngreso(m.tipo)) return false
      if (["venta", "gasto", "compra", "ingreso"].includes(tipo) && m.tipo !== tipo) return false
      if (estado !== "todos" && m.estado !== estado) return false
      if (mes !== "todos" && !m.fecha.startsWith(mes)) return false
      if (needle) {
        const hay = `${m.items.map((i) => i.concepto).join(" ")} ${m.contraparte_nombre ?? ""} ${m.contraparte_apellido ?? ""} ${m.comprobante_numero ?? ""}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [movimientos, tipo, estado, mes, q])

  const excelHeaders = ["Fecha", "Comprobante", "Tipo", "Detalle", "Contraparte", "Medio de pago", "Estado", "Ingreso", "Egreso"]
  const excelRows = filtradas.map((m) => {
    const it = m.items[0]
    const detalle = it ? `${it.concepto}${m.items.length > 1 ? ` +${m.items.length - 1}` : ""}` : "—"
    const contraparte = `${m.contraparte_apellido ?? ""} ${m.contraparte_nombre ?? ""}`.trim() || "—"
    const vivo = m.estado !== "anulado"
    const entra = esIngreso(m.tipo)
    return [
      new Date(m.fecha + "T12:00:00Z").toLocaleDateString("es-AR"),
      m.comprobante_numero ?? "",
      TIPO_LABEL[m.tipo] ?? m.tipo,
      detalle,
      contraparte,
      MEDIO_LABEL[m.medio_pago] ?? m.medio_pago,
      m.estado,
      vivo && entra ? m.total : "",
      vivo && !entra ? m.total : "",
    ] as (string | number)[]
  })

  const totalIngresos = filtradas.filter((m) => m.estado !== "anulado" && esIngreso(m.tipo)).reduce((s, m) => s + m.total, 0)
  const totalEgresos = filtradas.filter((m) => m.estado !== "anulado" && !esIngreso(m.tipo)).reduce((s, m) => s + m.total, 0)
  const hayFiltro = tipo !== "todos" || estado !== "todos" || mes !== "todos" || q.trim() !== ""

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border">
        <div>
          <p className="text-sm font-semibold text-foreground">Movimientos de caja</p>
          <p className="text-label text-muted-foreground">
            {filtradas.length} de {movimientos.length} · {periodo}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExcelButton filename="rendicion-cooperadora" sheetName="Rendición" headers={excelHeaders} rows={excelRows} />
          <Link href="/cooperadora/rendicion"
            className="flex items-center gap-1.5 px-3 py-2 bg-card border border-border text-foreground text-sm font-medium rounded-lg hover:bg-card transition-colors">
            <FileText className="w-4 h-4" /> Rendición PDF
          </Link>
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-border bg-card">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar destino, cliente, producto…"
            className="w-full rounded-lg border border-border bg-card pl-8 pr-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <select value={mes} onChange={(e) => setMes(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todos los meses</option>
          {meses.map((m) => {
            const [a, mm] = m.split("-").map(Number)
            return <option key={m} value={m}>{MESES[mm - 1]} {a}</option>
          })}
        </select>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todo tipo</option>
          <option value="ingresos">Solo ingresos</option>
          <option value="egresos">Solo egresos</option>
          <option value="venta">Venta</option>
          <option value="gasto">Gasto</option>
          <option value="compra">Compra</option>
          <option value="ingreso">Ingreso</option>
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todo estado</option>
          <option value="cobrado">Cobrado</option>
          <option value="pagado">Pagado</option>
          <option value="pendiente">Pendiente</option>
          <option value="anulado">Anulado</option>
        </select>
      </div>

      {/* Totales del filtro */}
      {hayFiltro && filtradas.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 border-b border-border text-xs">
          <span className="text-muted-foreground">Ingresos: <span className="font-mono font-semibold text-success">{ARS.format(totalIngresos)}</span></span>
          <span className="text-muted-foreground">Egresos: <span className="font-mono font-semibold text-danger">{ARS.format(totalEgresos)}</span></span>
          <span className="text-muted-foreground">Saldo: <span className={`font-mono font-semibold ${totalIngresos - totalEgresos >= 0 ? "text-success" : "text-danger"}`}>{ARS.format(totalIngresos - totalEgresos)}</span></span>
        </div>
      )}

      {filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🧺</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">{hayFiltro ? "Sin resultados" : "Sin movimientos"}</h3>
          <p className="text-xs text-muted-foreground">
            {hayFiltro ? "Probá ajustar los filtros." : puedeRegistrar ? "Registrá la primera venta o gasto de la cooperadora." : "Los movimientos aparecerán acá."}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase">Fecha</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase">Tipo</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase">Detalle</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase hidden sm:table-cell">Contraparte</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase hidden md:table-cell">Pago</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase">Estado</TableHead>
              <TableHead className="text-[10px] text-muted-foreground font-semibold uppercase text-right">Monto</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtradas.map((m) => {
              const it = m.items[0]
              const detalle = it ? `${it.concepto}${m.items.length > 1 ? ` +${m.items.length - 1}` : ""}` : "—"
              const contraparte = `${m.contraparte_apellido ?? ""} ${m.contraparte_nombre ?? ""}`.trim() || "—"
              const entra = esIngreso(m.tipo)
              return (
                <TableRow key={m.id} className={`hover:bg-card ${m.estado === "anulado" ? "opacity-50" : ""}`}>
                  <TableCell className="text-xs font-mono text-foreground whitespace-nowrap">
                    {new Date(m.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })}
                  </TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center gap-1 text-label px-2 py-0.5 rounded-full font-medium ${TIPO_STYLE[m.tipo]}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />{TIPO_LABEL[m.tipo]}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-foreground max-w-[200px] truncate">{detalle}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">{contraparte}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden md:table-cell">{MEDIO_LABEL[m.medio_pago] ?? m.medio_pago}</TableCell>
                  <TableCell>
                    <span className={`text-label px-2 py-0.5 rounded-full font-medium ${ESTADO_STYLE[m.estado] ?? "bg-muted text-muted-foreground"}`}>
                      {m.estado}
                    </span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <span className={`text-sm font-mono font-semibold ${entra ? "text-primary" : "text-danger"}`}>
                      {entra ? "+" : "−"} {ARS.format(m.total)}
                    </span>
                  </TableCell>
                  <TableCell className="w-24">
                    <div className="flex items-center justify-end gap-2">
                      <Link href={`/comprobante/${m.id}`} title="Ver comprobante" className="text-muted-foreground hover:text-primary transition-colors">
                        <Receipt className="w-3.5 h-3.5" />
                      </Link>
                      {puedeRegistrar && m.estado !== "anulado" && (
                        <RegistrarMovimientoDialog variant="editar" movimiento={m} productos={productos} proximoNumero={proximoNumero} />
                      )}
                      {puedeRegistrar && m.estado !== "anulado" && <AnularMovimientoButton movimientoId={m.id} />}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
