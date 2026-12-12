import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getMovimientos, getEntornos, getProductos, getStock, getRecursosEscuela } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { NuevoMovimientoDialog } from "@/components/movimientos/nuevo-movimiento-dialog"
import { MovimientosFilters } from "@/components/movimientos/movimientos-filters"
import { MovimientosListView } from "@/components/movimientos/movimientos-list-view"

const PUEDE_REGISTRAR = ["directora", "jefe_area", "maestro_seccion", "director_provincial", "inspector"]

const TIPO_LABEL: Record<string, { label: string; color: string }> = {
  produccion:      { label: "Producción", color: "bg-success-muted text-success" },
  traslado:        { label: "Traslados",  color: "bg-info-muted text-info" },
  venta:           { label: "Ventas",     color: "bg-warning-muted text-warning" },
  consumo:         { label: "Consumos",   color: "bg-danger-muted text-danger" },
  ingreso_externo: { label: "Ingresos",   color: "bg-warning-muted text-muted-foreground" },
}

function MovimientosKpiStrip({ movimientos }: { movimientos: { tipo: string; fecha: string }[] }) {
  const inicioMes = new Date()
  inicioMes.setDate(1)
  inicioMes.setHours(0, 0, 0, 0)
  const delMes = movimientos.filter((m) => new Date(m.fecha + "T12:00:00Z") >= inicioMes)
  const conteo: Record<string, number> = {}
  for (const m of delMes) conteo[m.tipo] = (conteo[m.tipo] ?? 0) + 1

  const tipos = Object.keys(TIPO_LABEL).filter((t) => (conteo[t] ?? 0) > 0)

  if (!tipos.length) return null

  return (
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
      {tipos.map((t) => {
        const cfg = TIPO_LABEL[t]
        return (
          <div key={t} className={`px-3 py-2 rounded-lg border border-border bg-card`}>
            <div className="flex items-center gap-2">
              <span className={`text-xl font-mono font-semibold text-foreground`}>{conteo[t]}</span>
              <div>
                <p className={`text-[10px] px-1.5 py-0 rounded font-semibold ${cfg.color}`}>{cfg.label}</p>
                <p className="text-[9px] text-muted-foreground">este mes</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default async function MovimientosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tipo?: string }>
}) {
  const g = await requireVer("movimientos")
  const { activeRole, escuelaId } = g
  const { q, tipo } = await searchParams
  const query = q?.toLowerCase().trim() ?? ""

  const [movimientos, entornos, productos, stock, recursos] = await Promise.all([
    getMovimientos(escuelaId, { limit: 200 }).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getProductos(escuelaId).catch(() => []),
    getStock(escuelaId).catch(() => []),
    getRecursosEscuela(escuelaId).catch(() => []),
  ])

  const puedeRegistrar = editarModulo("movimientos", g.rol, g.permisos, PUEDE_REGISTRAR)

  // Filter server-side
  const movimientosFiltrados = movimientos.filter((m) => {
    if (tipo && m.tipo !== tipo) return false
    if (query) {
      const prod = (m.productos as { nombre: string } | null)?.nombre?.toLowerCase() ?? ""
      const origen = (m.entorno_origen_rel as { nombre: string } | null)?.nombre?.toLowerCase() ?? ""
      const destino = (m.entorno_destino_rel as { nombre: string } | null)?.nombre?.toLowerCase() ?? ""
      const alumno = m.alumnos as { nombre: string; apellido: string } | null
      const alumnoStr = alumno ? `${alumno.apellido} ${alumno.nombre}`.toLowerCase() : ""
      const lote = (m.lotes as { codigo: string } | null)?.codigo?.toLowerCase() ?? ""
      if (
        !prod.includes(query) &&
        !origen.includes(query) &&
        !destino.includes(query) &&
        !alumnoStr.includes(query) &&
        !lote.includes(query)
      )
        return false
    }
    return true
  })

  return (
    <>
      <Topbar
        titulo="Movimientos"
        subtitulo="Producción, traslados y consumos"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      >
        {puedeRegistrar && (
          <NuevoMovimientoDialog
            entornos={entornos.map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }))}
            productos={productos.map((p) => ({ id: p.id, nombre: p.nombre, unidad_medida: p.unidad_medida }))}
            stock={stock.map((s) => ({
              producto_id: (s.productos as { id: string; nombre: string; unidad_medida: string }).id,
              nombre: (s.productos as { id: string; nombre: string; unidad_medida: string }).nombre,
              unidad_medida: (s.productos as { id: string; nombre: string; unidad_medida: string }).unidad_medida,
              cantidad: s.cantidad,
              entorno_id: (s.entornos as { id: string }).id,
            }))}
            recursos={recursos}
          />
        )}
      </Topbar>

      <main className="p-3 sm:p-6">
        {movimientos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">📋</div>
            <h3 className="text-base font-semibold text-foreground mb-1">Sin movimientos registrados</h3>
            <p className="text-sm text-muted-foreground">
              {puedeRegistrar
                ? "Registrá el primer movimiento de producción."
                : "Los movimientos aparecerán aquí una vez registrados."}
            </p>
          </div>
        ) : (
          <>
            {/* KPIs del mes */}
            <MovimientosKpiStrip movimientos={movimientos} />

            <MovimientosFilters total={movimientos.length} />

            {movimientosFiltrados.length === 0 ? (
              <div className="text-center py-12 bg-card rounded-lg border border-border">
                <div className="text-3xl mb-2">🔎</div>
                <p className="text-sm text-muted-foreground">Sin resultados para los filtros aplicados.</p>
              </div>
            ) : (
              <>
                <MovimientosListView movimientos={movimientosFiltrados} />
                <p className="text-[10px] text-muted-foreground text-center pt-2">
                  {movimientosFiltrados.length}
                  {movimientosFiltrados.length !== movimientos.length && ` de ${movimientos.length}`}
                  {" "}registros · click para expandir detalles
                </p>
              </>
            )}
          </>
        )}
      </main>
    </>
  )
}
