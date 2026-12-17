import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCajaMovimientos, calcularResumen } from "@/lib/queries/caja"
import { getProductos } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { RegistrarMovimientoDialog } from "@/components/cooperadora/registrar-movimiento-dialog"
import { CajaMovimientosPanel } from "@/components/cooperadora/caja-movimientos-panel"

const PUEDE_REGISTRAR = ["directora", "jefe_area", "administrativo", "presidente_cooperadora", "director_provincial", "inspector"]
const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

export default async function CooperadoraPage() {
  const g = await requireVer("cooperadora")
  const session = g.session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const [movimientos, productosRaw] = await Promise.all([
    getCajaMovimientos(escuelaId).catch(() => []),
    getProductos(escuelaId).catch(() => []),
  ])
  const productos = productosRaw.map((p) => ({ id: p.id, nombre: p.nombre, unidad_medida: p.unidad_medida }))
  const resumen = calcularResumen(movimientos)
  const puedeRegistrar = editarModulo("cooperadora", g.rol, g.permisos, PUEDE_REGISTRAR)

  // Próximo número de comprobante (preview)
  const proximoNumero = `0001-${String(movimientos.filter((m) => m.comprobante_numero).length + 1).padStart(8, "0")}`

  const hoy = new Date()
  const periodo = `${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`

  return (
    <>
      <Topbar titulo="Cooperadora" subtitulo="Comercialización de excedentes"
        rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}>
        {puedeRegistrar && (
          <div className="flex items-center gap-2">
            <RegistrarMovimientoDialog tipoInicial="gasto" productos={productos} proximoNumero={proximoNumero} variant="gasto" />
            <RegistrarMovimientoDialog tipoInicial="venta" productos={productos} proximoNumero={proximoNumero} variant="venta" />
          </div>
        )}
      </Topbar>

      <main className="p-3 sm:p-6 space-y-5">
        <p className="text-sm text-muted-foreground -mt-1">Comercialización de excedentes · {periodo}</p>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-card rounded-xl border-l-4 border-l-primary border-y border-r border-y-border border-r-border p-4">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Ingresos {resumen.mesLabel}</p>
            <p className="text-2xl font-mono font-bold text-foreground mt-1">{ARS.format(resumen.ingresosMes)}</p>
            {resumen.variacionPct != null && (
              <p className={`text-label mt-0.5 ${resumen.variacionPct >= 0 ? "text-success" : "text-red-600"}`}>
                {resumen.variacionPct >= 0 ? "+" : ""}{resumen.variacionPct}% vs. mes anterior
              </p>
            )}
          </div>
          <div className="bg-card rounded-xl border-l-4 border-l-warning border-y border-r border-y-border border-r-border p-4">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Comprobantes</p>
            <p className="text-2xl font-mono font-bold text-foreground mt-1">{resumen.comprobantes}</p>
            <p className="text-label text-muted-foreground mt-0.5">{resumen.comprobantesPendientes} pendientes</p>
          </div>
          <div className="bg-card rounded-xl border-l-4 border-l-warning border-y border-r border-y-border border-r-border p-4">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Producto estrella</p>
            <p className="text-lg font-semibold text-foreground mt-1 truncate">{resumen.productoEstrella ?? "—"}</p>
            <p className="text-label text-muted-foreground mt-0.5">
              {resumen.productoEstrellaPct != null ? `${resumen.productoEstrellaPct}% de ventas` : "sin ventas aún"}
            </p>
          </div>
          <div className="bg-card rounded-xl border-l-4 border-l-info border-y border-r border-y-border border-r-border p-4">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Clientes</p>
            <p className="text-2xl font-mono font-bold text-foreground mt-1">{resumen.clientes}</p>
            <p className="text-label text-muted-foreground mt-0.5">{resumen.clientesRecurrentes} recurrentes</p>
          </div>
        </div>

        {/* Caja — panel cliente con filtros + export */}
        <CajaMovimientosPanel
          movimientos={movimientos}
          productos={productos}
          proximoNumero={proximoNumero}
          puedeRegistrar={puedeRegistrar}
          periodo={periodo}
        />
      </main>
    </>
  )
}
