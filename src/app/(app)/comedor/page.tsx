import { redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getMenuSemana, getInsumosSemana, getMenuPlantilla } from "@/lib/queries/comedor"
import { Topbar } from "@/components/shell/topbar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MenuGrid, PlantillaGrid } from "@/components/comedor/menu-grid"
import { ChevronLeft, ChevronRight } from "lucide-react"

const PUEDE_GESTIONAR = ["directora", "administrativo", "jefe_area", "maestro_seccion", "director_provincial", "inspector"]

const DIA_LABEL = ["Lun", "Mar", "Mié", "Jue", "Vie"]

function getMondayOfWeek(date: Date): string {
  const d = new Date(date)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d.toISOString().split("T")[0]
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

function formatFechaCorta(dateStr: string): string {
  const [, m, d] = dateStr.split("-")
  return `${parseInt(d)}`
}

function formatRangoSemana(inicio: string, fin: string): string {
  const dInicio = new Date(inicio + "T12:00:00Z")
  const dFin = new Date(fin + "T12:00:00Z")
  const mesInicio = dInicio.toLocaleDateString("es-AR", { month: "long", timeZone: "UTC" })
  const mesFin = dFin.toLocaleDateString("es-AR", { month: "long", timeZone: "UTC" })
  const anio = dFin.getUTCFullYear()
  if (mesInicio === mesFin) {
    return `${dInicio.getUTCDate()} al ${dFin.getUTCDate()} de ${mesInicio} ${anio}`
  }
  return `${dInicio.getUTCDate()} de ${mesInicio} al ${dFin.getUTCDate()} de ${mesFin} ${anio}`
}

export default async function ComedorPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>
}) {
  const params = await searchParams
  const g = await requireVer("comedor")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  const puedeGestionar = editarModulo("comedor", g.rol, g.permisos, PUEDE_GESTIONAR)

  const hoy = new Date().toISOString().split("T")[0]
  const semanaActual = getMondayOfWeek(new Date())
  const semanaInicio = params.semana ?? semanaActual
  const semanaFin = addDays(semanaInicio, 4) // Friday

  const prevSemana = addDays(semanaInicio, -7)
  const nextSemana = addDays(semanaInicio, 7)

  const [menuItems, insumos, plantilla] = await Promise.all([
    getMenuSemana(escuelaId, semanaInicio, semanaFin).catch(() => []),
    getInsumosSemana(escuelaId, semanaInicio, semanaFin).catch(() => []),
    getMenuPlantilla(escuelaId).catch(() => []),
  ])

  // Build days array Mon-Fri
  const diasSemana = Array.from({ length: 5 }, (_, i) => {
    const fecha = addDays(semanaInicio, i)
    return {
      fecha,
      label: `${DIA_LABEL[i]} ${formatFechaCorta(fecha)}`,
      esHoy: fecha === hoy,
    }
  })

  const esSemanActual = semanaInicio === semanaActual

  // Insumos summary
  const totalInsumos = insumos.reduce((s, r) => s + r.cantidad, 0)
  const montoInsumos = insumos.reduce(
    (s, r) => s + (r.precio_unitario ? r.cantidad * r.precio_unitario : 0),
    0
  )

  return (
    <>
      <Topbar
        titulo="Comedor"
        subtitulo={`Semana del ${formatRangoSemana(semanaInicio, semanaFin)}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6 space-y-4">
        {/* Navegación semanal */}
        <div className="flex items-center gap-2">
          <Link href={`/comedor?semana=${prevSemana}`}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-foreground border border-border rounded-lg bg-card hover:bg-muted transition-colors">
            <ChevronLeft className="w-4 h-4" /> Anterior
          </Link>
          {!esSemanActual && (
            <Link href={`/comedor?semana=${semanaActual}`}
              className="px-3 py-1.5 text-sm text-primary border border-success/30 rounded-lg bg-success-muted hover:bg-success-muted transition-colors font-medium">
              Semana actual
            </Link>
          )}
          <Link href={`/comedor?semana=${nextSemana}`}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-foreground border border-border rounded-lg bg-card hover:bg-muted transition-colors">
            Siguiente <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <Tabs defaultValue="menu">
          <TabsList className="bg-muted border border-border">
            <TabsTrigger value="menu" className="data-[state=active]:bg-card data-[state=active]:text-primary">
              Menú semanal
            </TabsTrigger>
            {puedeGestionar && (
              <TabsTrigger value="plantilla" className="data-[state=active]:bg-card data-[state=active]:text-primary">
                Plantilla
                {plantilla.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-warning-muted text-warning">
                    {plantilla.length}
                  </span>
                )}
              </TabsTrigger>
            )}
            <TabsTrigger value="insumos" className="data-[state=active]:bg-card data-[state=active]:text-primary">
              Insumos recibidos
              {insumos.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-success-muted text-success">
                  {insumos.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Tab menú */}
          <TabsContent value="menu" className="mt-4">
            <MenuGrid
              diasSemana={diasSemana}
              items={menuItems}
              puedeGestionar={puedeGestionar}
              semanaInicio={semanaInicio}
            />
            {menuItems.length === 0 && !puedeGestionar && (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Sin menú planificado para esta semana.
              </p>
            )}
          </TabsContent>

          {/* Tab plantilla */}
          {puedeGestionar && (
            <TabsContent value="plantilla" className="mt-4">
              <PlantillaGrid items={plantilla} puedeGestionar={puedeGestionar} />
            </TabsContent>
          )}

          {/* Tab insumos */}
          <TabsContent value="insumos" className="mt-4">
            {insumos.length === 0 ? (
              <div className="py-10 text-center bg-card rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Sin insumos registrados para esta semana.</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Los insumos se registran desde cada entorno formativo en la tab de Salidas.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-card border border-border rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Entregas</p>
                    <p className="text-xl font-mono font-semibold text-foreground">{insumos.length}</p>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Cantidad total</p>
                    <p className="text-xl font-mono font-semibold text-primary">
                      {totalInsumos.toLocaleString("es-AR")}
                    </p>
                  </div>
                  {montoInsumos > 0 && (
                    <div className="bg-card border border-border rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Valorizado</p>
                      <p className="text-xl font-mono font-semibold text-primary">
                        {new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(montoInsumos)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Tabla */}
                <div className="bg-card rounded-lg border border-border overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-background border-b border-border">
                        <th className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground">Fecha</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground">Entorno</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground">Producto</th>
                        <th className="text-right px-4 py-2 text-xs font-semibold text-muted-foreground">Cantidad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {insumos.map((ins, i) => (
                        <tr key={i} className="hover:bg-background">
                          <td className="px-4 py-2.5 text-sm text-muted-foreground">
                            {new Date(ins.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}
                          </td>
                          <td className="px-4 py-2.5 text-sm font-medium text-foreground">{ins.entorno_nombre}</td>
                          <td className="px-4 py-2.5 text-sm text-foreground">{ins.producto}</td>
                          <td className="px-4 py-2.5 text-sm font-mono text-right text-primary">
                            {ins.cantidad.toLocaleString("es-AR")} {ins.unidad}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </>
  )
}
