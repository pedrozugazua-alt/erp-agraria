"use client"

import { useState, useMemo } from "react"
import { Search } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ExcelButton } from "@/components/export/excel-button"
import { AnularVentaButton } from "@/components/ventas/anular-venta-button"
import type { VentaListItem } from "@/lib/queries/ventas"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

const MEDIO_LABEL: Record<string, string> = {
  efectivo: "Efectivo", debito: "Débito", credito: "Crédito", transferencia: "Transferencia",
  mercado_pago: "MP / QR", cuenta_corriente: "Cta. cte.", otro: "Otro",
}
const ESTADO_STYLE: Record<string, string> = {
  confirmada: "bg-success-muted text-success",
  anulada:    "bg-red-50 text-red-600",
  facturada:  "bg-blue-50 text-blue-700",
}
const SELECT_CLS = "rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function VentasPanel({ ventas }: { ventas: VentaListItem[] }) {
  const [q, setQ] = useState("")
  const [mes, setMes] = useState("todos")
  const [estado, setEstado] = useState("todos")
  const [medio, setMedio] = useState("todos")

  const meses = useMemo(() => {
    const set = new Set(ventas.map((v) => v.fecha.slice(0, 7)))
    return [...set].sort((a, b) => b.localeCompare(a))
  }, [ventas])

  const filtradas = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return ventas.filter((v) => {
      if (mes !== "todos" && !v.fecha.startsWith(mes)) return false
      if (estado !== "todos" && v.estado !== estado) return false
      if (medio !== "todos" && v.medio_pago !== medio) return false
      if (needle) {
        const hay = `${v.cliente_nombre ?? ""} ${v.cliente_apellido ?? ""} ${v.cliente_cuit_cuil ?? ""} ${v.comprobante_numero ?? ""}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [ventas, q, mes, estado, medio])

  const excelHeaders = ["Fecha", "Cliente", "CUIT/CUIL", "Ítems", "Medio de pago", "Total", "Estado", "Comprobante"]
  const excelRows = filtradas.map((v) => [
    new Date(v.fecha + "T12:00:00Z").toLocaleDateString("es-AR"),
    `${v.cliente_apellido ?? ""} ${v.cliente_nombre ?? ""}`.trim() || "—",
    v.cliente_cuit_cuil ?? "",
    v._items_count,
    MEDIO_LABEL[v.medio_pago] ?? v.medio_pago,
    v.total,
    v.estado,
    v.comprobante_numero ?? "",
  ] as (string | number)[])

  const totalFiltrado = filtradas.filter((v) => v.estado !== "anulada").reduce((s, v) => s + v.total, 0)
  const hayFiltro = q.trim() !== "" || mes !== "todos" || estado !== "todos" || medio !== "todos"

  return (
    <div className="bg-card rounded-lg border border-border overflow-hidden">
      {/* Barra de filtros */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-border bg-card">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente, CUIT, comprobante…"
            className="w-full rounded-lg border border-border bg-card pl-8 pr-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <select value={mes} onChange={(e) => setMes(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todos los meses</option>
          {meses.map((m) => {
            const [a, mm] = m.split("-").map(Number)
            return <option key={m} value={m}>{MESES[mm - 1]} {a}</option>
          })}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todo estado</option>
          <option value="confirmada">Confirmada</option>
          <option value="facturada">Facturada</option>
          <option value="anulada">Anulada</option>
        </select>
        <select value={medio} onChange={(e) => setMedio(e.target.value)} className={SELECT_CLS}>
          <option value="todos">Todo medio</option>
          {Object.entries(MEDIO_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <ExcelButton filename="ventas" sheetName="Ventas" headers={excelHeaders} rows={excelRows} />
      </div>

      {hayFiltro && filtradas.length > 0 && (
        <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground">
          {filtradas.length} venta{filtradas.length !== 1 ? "s" : ""} · recaudado <span className="font-mono font-semibold text-success">{ARS.format(totalFiltrado)}</span>
        </div>
      )}

      {filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🛒</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">{hayFiltro ? "Sin resultados" : "Sin ventas registradas"}</h3>
          <p className="text-xs text-muted-foreground">{hayFiltro ? "Probá ajustar los filtros." : 'Usá "Nueva venta" para registrar la primera.'}</p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-background hover:bg-background">
              <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium">Cliente</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Ítems</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Pago</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium text-right">Total</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium">Estado</TableHead>
              <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Comprobante</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtradas.map((v) => (
              <TableRow key={v.id} className={`hover:bg-background ${v.estado === "anulada" ? "opacity-50" : ""}`}>
                <TableCell className="text-xs font-mono text-foreground">
                  {new Date(v.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}
                </TableCell>
                <TableCell className="text-sm text-foreground">
                  {v.cliente_nombre || v.cliente_apellido
                    ? `${v.cliente_apellido ?? ""} ${v.cliente_nombre ?? ""}`.trim()
                    : <span className="text-muted-foreground">—</span>}
                  {v.cliente_cuit_cuil && <p className="text-[10px] text-muted-foreground font-mono">{v.cliente_cuit_cuil}</p>}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                  {v._items_count} ítem{v._items_count !== 1 ? "s" : ""}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded font-medium">
                    {MEDIO_LABEL[v.medio_pago] ?? v.medio_pago}
                  </span>
                </TableCell>
                <TableCell className="text-sm font-mono font-semibold text-right text-foreground">{ARS.format(v.total)}</TableCell>
                <TableCell>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-semibold capitalize ${ESTADO_STYLE[v.estado] ?? "bg-muted text-muted-foreground"}`}>
                    {v.estado}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground font-mono hidden lg:table-cell">
                  {v.comprobante_numero
                    ? <span className="text-blue-600">{v.comprobante_numero}</span>
                    : <span className="text-muted-foreground italic">sin comprobante</span>}
                </TableCell>
                <TableCell className="w-12">
                  {v.estado === "confirmada" && <AnularVentaButton ventaId={v.id} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
