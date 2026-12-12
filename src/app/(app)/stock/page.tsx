import { requireVer } from "@/lib/auth/gate"
import { getStock } from "@/lib/queries/entornos"
import { getStockKiosco, getStockDestino } from "@/lib/queries/kiosco"
import { Topbar } from "@/components/shell/topbar"
import { StockTabsView } from "@/components/stock/stock-tabs-view"
import type { EntornoTipo } from "@/types/database"

type StockRow = {
  id: string
  cantidad: number
  updated_at: string
  productos: { id: string; nombre: string; unidad_medida: string } | null
  entornos: { id: string; nombre: string; tipo: EntornoTipo } | null
}

export default async function StockPage() {
  const g = await requireVer("stock")
  const { activeRole } = g

  const [stock, stockKiosco, stockComedor, stockCooperadora] = await Promise.all([
    getStock(activeRole.escuela_id).catch(() => []),
    getStockKiosco(activeRole.escuela_id).catch(() => []),
    getStockDestino(activeRole.escuela_id, "comedor").catch(() => []),
    getStockDestino(activeRole.escuela_id, "cooperadora").catch(() => []),
  ])

  // Sumar totales para KPI strip
  const totalProductos = new Set(stock.map((s) => (s.productos as { id: string } | null)?.id).filter(Boolean)).size
  const totalEntornos = new Set(stock.map((s) => (s.entornos as { id: string } | null)?.id).filter(Boolean)).size
  const totalAlertas = stock.filter((s) => s.cantidad > 0 && s.cantidad < 5).length
  const totalDestinos = stockKiosco.length + stockComedor.length + stockCooperadora.length

  return (
    <>
      <Topbar
        titulo="Stock"
        subtitulo="Inventario por entorno y destinos"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      />

      <main className="p-3 sm:p-6 space-y-4">
        {/* KPI strip */}
        {(stock.length > 0 || totalDestinos > 0) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-card border border-border rounded-lg p-3">
              <p className="text-2xl font-mono font-semibold text-foreground">{totalProductos}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Productos</p>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <p className="text-2xl font-mono font-semibold text-foreground">{totalEntornos}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Entornos</p>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <p className="text-2xl font-mono font-semibold text-warning">{totalDestinos}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">En destinos</p>
            </div>
            <div className={`rounded-lg p-3 border ${totalAlertas > 0 ? "bg-danger-muted border-danger/30" : "bg-card border-border"}`}>
              <p className={`text-2xl font-mono font-semibold ${totalAlertas > 0 ? "text-danger" : "text-foreground"}`}>{totalAlertas}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Stock bajo</p>
            </div>
          </div>
        )}

        <StockTabsView
          stock={stock as unknown as StockRow[]}
          stockKiosco={stockKiosco}
          stockComedor={stockComedor}
          stockCooperadora={stockCooperadora}
        />
      </main>
    </>
  )
}
