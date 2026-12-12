import Link from "next/link"
﻿import { requireVer } from "@/lib/auth/gate"
import { getCuentas, getMovimientosFinancieros, getBalanceResumen } from "@/lib/queries/finanzas"
import { getEntornos } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { NuevoMovimientoFinDialog } from "@/components/finanzas/nuevo-movimiento-fin-dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { fechaLocal } from "@/lib/utils"

function formatPesos(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n)
}

export default async function FinanzasPage() {
  const g = await requireVer("finanzas")
  const { activeRole, escuelaId } = g

  const [cuentas, movimientos, balance, entornos] = await Promise.all([
    getCuentas(escuelaId).catch(() => []),
    getMovimientosFinancieros(escuelaId).catch(() => []),
    getBalanceResumen(escuelaId).catch(() => ({ totalIngresos: 0, totalEgresos: 0, saldo: 0 })),
    getEntornos(escuelaId).catch(() => []),
  ])

  const puedeRegistrar = g.puedeEditar

  return (
    <>
      <Topbar
        titulo="Finanzas"
        subtitulo="Cooperadora escolar"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      >
        {puedeRegistrar && (
          <NuevoMovimientoFinDialog
            cuentas={cuentas}
            entornos={entornos.map((e) => ({ id: e.id, nombre: e.nombre }))}
          />
        )}
      </Topbar>

      <main className="p-3 sm:p-6 space-y-6">
        {/* Balance */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">Total ingresos</p>
            <p className="text-2xl font-mono font-semibold text-primary">
              {formatPesos(balance.totalIngresos)}
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1">Total egresos</p>
            <p className="text-2xl font-mono font-semibold text-danger">
              {formatPesos(balance.totalEgresos)}
            </p>
          </div>
          <div className={`rounded-lg p-4 border ${balance.saldo >= 0 ? "bg-success-muted border-success/30" : "bg-danger-muted border-danger/30"}`}>
            <p className="text-xs text-muted-foreground mb-1">Saldo actual</p>
            <p className={`text-2xl font-mono font-semibold ${balance.saldo >= 0 ? "text-success" : "text-danger"}`}>
              {formatPesos(balance.saldo)}
            </p>
          </div>
        </div>

        {/* Tabla de movimientos */}
        {movimientos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="text-5xl mb-4">💰</div>
            <h3 className="text-base font-semibold text-foreground mb-1">Sin movimientos financieros</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Las ventas, gastos y compras del día a día se registran en la <b>caja de Cooperadora</b>, con comprobante y medio de pago.
            </p>
            <Link href="/cooperadora" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90">
              Ir a la caja de Cooperadora →
            </Link>
          </div>
        ) : (
          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-background hover:bg-background">
                  <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">Tipo</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">Concepto</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Cuenta</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right">Monto</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Comprobante</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movimientos.map((m) => {
                  const cuenta = m.cuentas as { nombre: string; tipo: string } | null
                  return (
                    <TableRow key={m.id} className="hover:bg-background">
                      <TableCell className="text-xs font-mono text-foreground whitespace-nowrap">
                        {fechaLocal(m.fecha).toLocaleDateString("es-AR")}
                      </TableCell>
                      <TableCell>
                        <Badge className={
                          m.tipo === "ingreso"
                            ? "bg-success-muted text-success border-0 text-xs font-normal"
                            : "bg-danger-muted text-danger border-0 text-xs font-normal"
                        }>
                          {m.tipo === "ingreso" ? "Ingreso" : "Egreso"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-foreground max-w-[200px] truncate">{m.concepto}</TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
                        {cuenta?.nombre ?? "—"}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <span className={`text-sm font-mono font-semibold ${m.tipo === "ingreso" ? "text-primary" : "text-danger"}`}>
                          {m.tipo === "egreso" ? "−" : "+"}{formatPesos(m.monto)}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground hidden lg:table-cell">
                        {m.comprobante ?? "—"}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <div className="px-4 py-2 border-t border-border bg-background">
              <p className="text-xs text-muted-foreground">{movimientos.length} movimientos</p>
            </div>
          </div>
        )}
      </main>
    </>
  )
}
