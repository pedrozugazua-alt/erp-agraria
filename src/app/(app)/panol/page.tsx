import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo, SUPERROLES } from "@/lib/permisos"
import { PANOL_ADMIN_POR_DEFECTO } from "@/lib/nav"
import { getPanol } from "@/lib/queries/panol"
import { Topbar } from "@/components/shell/topbar"
import { Pagina, KpiStrip, KpiCell } from "@/components/ui/molde"
import { EmptyState } from "@/components/ui/empty-state"
import { PanolVista, type TabPanol } from "@/components/panol/panol-vista"
import { cn } from "@/lib/utils"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })

export default async function PanolPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const g = await requireVer("panol")
  const admin = editarModulo("panol", g.rol, g.permisos, PANOL_ADMIN_POR_DEFECTO)
  const data = await getPanol(g.escuelaId)
  // Los pedidos los responde solo el pañolero (y dirección)
  const gestionaPedidos = g.rol === "panolero" || SUPERROLES.includes(g.rol)
  const { tab: tabParam } = await searchParams

  const tabs: { id: TabPanol; label: string; n?: number }[] = admin
    ? [
        { id: "inventario", label: "Inventario" },
        { id: "retiros", label: "Retiros", n: data.movimientos.filter((m) => m.tipo === "retiro" && m.pendiente > 0).length || undefined },
        { id: "compras", label: "Compras" },
        { id: "pedidos", label: "Pedidos", n: data.pedidos.filter((p) => p.estado === "pendiente").length || undefined },
      ]
    : [{ id: "pedidos", label: "Mis pedidos" }, { id: "inventario", label: "Qué hay en el pañol" }]
  const tab: TabPanol = tabs.some((t) => t.id === tabParam) ? (tabParam as TabPanol) : tabs[0].id

  const activos = data.items.filter((i) => i.activo)
  const herramientas = activos.filter((i) => i.categoria === "herramienta")
  const prestadas = herramientas.reduce((s, i) => s + i.prestado, 0)
  const bajos = activos.filter((i) => i.stockMinimo != null && i.disponible <= i.stockMinimo)
  const combustible = activos.filter((i) => i.categoria === "combustible")

  return (
    <>
      <Topbar titulo="Pañol" subtitulo={admin ? "Herramientas, insumos, limpieza y combustible" : "Pedidos al pañol"} rol={g.activeRole.rol} escuelaNombre={g.activeRole.escuelas?.nombre ?? ""} />
      <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto border-b border-border px-3 sm:px-6">
        {tabs.map((t) => (
          <Link key={t.id} href={`/panol?tab=${t.id}`} aria-current={t.id === tab ? "page" : undefined}
            className={cn("-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] px-4 py-3 text-sm",
              t.id === tab ? "border-primary font-extrabold text-foreground" : "border-transparent font-semibold text-muted-foreground hover:text-foreground")}>
            {t.label}
            {t.n != null && <span className="rounded-full bg-warning-muted px-2 py-px text-xs font-bold text-warning">{t.n}</span>}
          </Link>
        ))}
      </nav>
      <Pagina>
        {!data.listo ? (
          <EmptyState emoji="🛠️" title="Falta activar el módulo Pañol"
            subtitle="Hay que correr una vez el archivo supabase/migrations/20261201_panol.sql en Supabase (SQL Editor → pegar → Run). Después de eso, esta pantalla queda lista." />
        ) : (
          <>
            {admin && tab === "inventario" && (
              <KpiStrip>
                <KpiCell label="Herramientas" valor={NUM.format(herramientas.reduce((s, i) => s + i.disponible + i.prestado, 0))} sub={`${herramientas.length} tipos`} />
                <KpiCell label="Prestadas ahora" valor={NUM.format(prestadas)} tono={prestadas ? "atencion" : "neutral"} href="/panol?tab=retiros" />
                <KpiCell label="Stock bajo" valor={bajos.length} tono={bajos.length ? "riesgo" : "exito"} sub={bajos.slice(0, 2).map((b) => b.nombre).join(", ") || "todo en orden"} />
                <KpiCell label="Combustible" valor={combustible.length ? combustible.map((c) => `${NUM.format(c.disponible)} L`).join(" · ") : "—"} sub={combustible.map((c) => c.nombre).join(" · ") || "dalo de alta como Combustible"} />
              </KpiStrip>
            )}
            <PanolVista data={data} tab={tab} admin={admin} gestionaPedidos={gestionaPedidos} userId={g.session.user.id} />
          </>
        )}
      </Pagina>
    </>
  )
}
