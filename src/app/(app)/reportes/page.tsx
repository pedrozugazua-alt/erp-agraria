import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { getReporteProduccionPorEntorno, getReporteFinancieroMensual, getReporteDistribuciones } from "@/lib/queries/reportes"
import { Topbar } from "@/components/shell/topbar"
import { EntornoTipoBadge } from "@/components/entornos/entorno-tipo-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { EntornoTipo } from "@/types/database"

function formatPesos(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n)
}

function mesLabel(yyyymm: string) {
  const [y, m] = yyyymm.split("-")
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" })
}

export default async function ReportesPage() {
  const session = (await requireVer("reportes")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const [produccion, financiero, salidas] = await Promise.all([
    getReporteProduccionPorEntorno(escuelaId).catch(() => []),
    getReporteFinancieroMensual(escuelaId).catch(() => []),
    getReporteDistribuciones(escuelaId).catch(() => []),
  ])

  return (
    <>
      <Topbar
        titulo="Reportes"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <Tabs defaultValue="produccion">
          <TabsList className="bg-muted border border-border mb-6">
            <TabsTrigger value="produccion" className="data-[state=active]:bg-card data-[state=active]:text-primary">
              Producción por entorno
            </TabsTrigger>
            <TabsTrigger value="salidas" className="data-[state=active]:bg-card data-[state=active]:text-primary">
              Salidas / Distribuciones
            </TabsTrigger>
            <TabsTrigger value="financiero" className="data-[state=active]:bg-card data-[state=active]:text-primary">
              Financiero mensual
            </TabsTrigger>
          </TabsList>

          {/* Reporte producción */}
          <TabsContent value="produccion">
            {produccion.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Sin datos de producción.</p>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-background">
                  <h3 className="text-sm font-semibold text-foreground">Producción acumulada por entorno</h3>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-background hover:bg-background">
                      <TableHead className="text-xs text-muted-foreground font-medium">Entorno</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Movimientos</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Producción</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Consumo</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Ventas</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {produccion.map((r) => (
                      <TableRow key={r.entornoNombre} className="hover:bg-background">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <EntornoTipoBadge tipo={r.entornoTipo as EntornoTipo} />
                            <span className="text-sm font-medium text-foreground">{r.entornoNombre}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-foreground">
                          {r.totalMovimientos}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold text-primary">
                          {r.produccion.toLocaleString("es-AR")}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-warning">
                          {r.consumo.toLocaleString("es-AR")}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-danger">
                          {r.ventas.toLocaleString("es-AR")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Reporte salidas */}
          <TabsContent value="salidas">
            {salidas.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Sin salidas registradas.</p>
            ) : (
              (() => {
                const totalMonto = salidas.reduce((s, r) => s + r.total_monto, 0)
                const totalCantidad = salidas.reduce((s, r) => s + r.total_cantidad, 0)
                const porEntorno = salidas.reduce<Record<string, (typeof salidas)[number][]>>((acc, r) => {
                  if (!acc[r.entorno_id]) acc[r.entorno_id] = []
                  acc[r.entorno_id].push(r)
                  return acc
                }, {})

                return (
                  <div className="space-y-6">
                    {/* Resumen global */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-card border border-border rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">Registros totales</p>
                        <p className="text-2xl font-mono font-semibold text-foreground">{salidas.length}</p>
                      </div>
                      <div className="bg-card border border-border rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">Cantidad total distribuida</p>
                        <p className="text-2xl font-mono font-semibold text-primary">
                          {totalCantidad.toLocaleString("es-AR")}
                        </p>
                      </div>
                      <div className="bg-card border border-border rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">Monto total facturado</p>
                        <p className="text-2xl font-mono font-semibold text-primary">
                          {formatPesos(totalMonto)}
                        </p>
                      </div>
                    </div>

                    {/* Por entorno */}
                    {Object.entries(porEntorno).map(([, rows]) => {
                      const first = rows[0]
                      const subtotalMonto = rows.reduce((s, r) => s + r.total_monto, 0)
                      const subtotalCantidad = rows.reduce((s, r) => s + r.total_cantidad, 0)
                      return (
                        <div key={first.entorno_id} className="bg-card rounded-lg border border-border overflow-hidden">
                          <div className="px-4 py-3 border-b border-border bg-background flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <EntornoTipoBadge tipo={first.entorno_tipo as EntornoTipo} />
                              <h3 className="text-sm font-semibold text-foreground">{first.entorno_nombre}</h3>
                            </div>
                            <span className="text-xs text-muted-foreground font-mono">
                              {subtotalCantidad.toLocaleString("es-AR")} uds · {formatPesos(subtotalMonto)}
                            </span>
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-background hover:bg-background">
                                <TableHead className="text-xs text-muted-foreground font-medium">Producto</TableHead>
                                <TableHead className="text-xs text-muted-foreground font-medium">Destino</TableHead>
                                <TableHead className="text-xs text-muted-foreground font-medium text-right">Cantidad</TableHead>
                                <TableHead className="text-xs text-muted-foreground font-medium text-right">Monto</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {rows.map((r, i) => (
                                <TableRow key={i} className="hover:bg-background">
                                  <TableCell className="text-sm font-medium text-foreground">
                                    {r.producto}
                                    <span className="ml-1 text-xs text-muted-foreground">{r.unidad}</span>
                                  </TableCell>
                                  <TableCell>
                                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${r.es_descarte ? "bg-warning-muted text-warning" : "bg-muted text-foreground"}`}>
                                      {r.cliente_nombre}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-sm text-foreground">
                                    {r.total_cantidad.toLocaleString("es-AR")}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-sm text-primary">
                                    {r.total_monto > 0 ? formatPesos(r.total_monto) : "—"}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )
                    })}
                  </div>
                )
              })()
            )}
          </TabsContent>

          {/* Reporte financiero */}
          <TabsContent value="financiero">
            {financiero.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Sin movimientos financieros registrados.</p>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-background">
                  <h3 className="text-sm font-semibold text-foreground">Balance mensual</h3>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-background hover:bg-background">
                      <TableHead className="text-xs text-muted-foreground font-medium">Mes</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Ingresos</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Egresos</TableHead>
                      <TableHead className="text-xs text-muted-foreground font-medium text-right">Saldo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {financiero.map((r) => (
                      <TableRow key={r.mes} className="hover:bg-background">
                        <TableCell className="text-sm font-medium text-foreground capitalize">
                          {mesLabel(r.mes)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-primary">
                          {formatPesos(r.ingresos)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-danger">
                          {formatPesos(r.egresos)}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className={`font-mono text-sm font-semibold ${r.saldo >= 0 ? "text-success" : "text-danger"}`}>
                            {formatPesos(r.saldo)}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </>
  )
}
