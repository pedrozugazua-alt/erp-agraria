import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { getVentas } from "@/lib/queries/ventas"
import { getProductos } from "@/lib/queries/entornos"
import { getStockKiosco } from "@/lib/queries/kiosco"
import { Topbar } from "@/components/shell/topbar"
import { NuevaVentaDialog } from "@/components/ventas/nueva-venta-dialog"
import { VentasPanel } from "@/components/ventas/ventas-panel"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

export default async function VentasPage() {
  const session = (await requireVer("ventas")).session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]

  const [ventas, productosRaw, stockKiosco] = await Promise.all([
    getVentas(activeRole.escuela_id).catch(() => []),
    getProductos(activeRole.escuela_id).catch(() => []),
    getStockKiosco(activeRole.escuela_id).catch(() => []),
  ])

  const productos = productosRaw.map((p) => ({
    id:             p.id,
    nombre:         p.nombre,
    unidad_medida:  p.unidad_medida,
    categoria:      (p as unknown as { categorias_producto: { nombre: string } | null }).categorias_producto?.nombre ?? null,
    entorno_nombre: null,
  }))

  // KPIs
  const ventasConfirmadas = ventas.filter((v) => v.estado !== "anulada")
  const totalMes = ventasConfirmadas
    .filter((v) => v.fecha.startsWith(new Date().toISOString().slice(0, 7)))
    .reduce((s, v) => s + v.total, 0)
  const totalGeneral = ventasConfirmadas.reduce((s, v) => s + v.total, 0)

  return (
    <>
      <Topbar
        titulo="Ventas"
        subtitulo="Punto de venta"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      />

      <main className="p-3 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Punto de Venta</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Registrá ventas del kiosco escolar. Integración ARCA próximamente.
            </p>
          </div>
          <NuevaVentaDialog productos={productos} stockKiosco={stockKiosco} />
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-2xl font-mono font-semibold text-foreground">{ventasConfirmadas.length}</p>
            <p className="text-xs text-muted-foreground mt-1">ventas totales</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-2xl font-mono font-semibold text-foreground">
              {ventas.filter((v) => v.fecha.startsWith(new Date().toISOString().slice(0, 7)) && v.estado !== "anulada").length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">ventas este mes</p>
          </div>
          <div className="bg-success-muted rounded-xl border border-border p-4 text-center">
            <p className="text-xl font-mono font-semibold text-success">{ARS.format(totalMes)}</p>
            <p className="text-xs text-success mt-1">recaudado este mes</p>
          </div>
          <div className="bg-card rounded-xl border border-border p-4 text-center">
            <p className="text-xl font-mono font-semibold text-foreground">{ARS.format(totalGeneral)}</p>
            <p className="text-xs text-muted-foreground mt-1">total histórico</p>
          </div>
        </div>

        {/* Aviso ARCA */}
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
          <span className="text-blue-500 text-lg">🧾</span>
          <p className="text-xs text-blue-700">
            <span className="font-semibold">Integración ARCA / AFIP pendiente.</span>{" "}
            Las ventas registradas acá quedarán listas para generar comprobantes electrónicos cuando se active.
          </p>
        </div>

        {/* Tabla + filtros */}
        <VentasPanel ventas={ventas} />
      </main>
    </>
  )
}
