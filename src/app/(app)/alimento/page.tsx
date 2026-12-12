import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo } from "@/lib/queries/academico"
import { getEntornos, getProductos } from "@/lib/queries/entornos"
import { getCanjes } from "@/lib/queries/canjes"
import { Topbar } from "@/components/shell/topbar"
import { CanjesView } from "@/components/alimento/canjes-view"

export default async function AlimentoPage() {
  const g = await requireVer("alimento")
  const { activeRole, escuelaId } = g

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  const [entornos, productos, canjes] = await Promise.all([
    getEntornos(escuelaId).catch(() => []),
    getProductos(escuelaId).catch(() => []),
    ciclo ? getCanjes(escuelaId, ciclo.id).catch(() => []) : Promise.resolve([]),
  ])

  return (
    <>
      <Topbar
        titulo="Alimento — Canje de granos"
        subtitulo="Producción"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <main className="p-3 sm:p-6">
        {!ciclo ? (
          <p className="text-sm text-muted-foreground py-12 text-center bg-card rounded-lg border border-border">
            Activá un ciclo lectivo para registrar canjes.
          </p>
        ) : (
          <CanjesView
            canjes={canjes}
            entornos={entornos.map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }))}
            productos={productos.map((p) => ({ id: p.id, nombre: p.nombre, unidad_medida: String(p.unidad_medida) }))}
            cicloId={ciclo.id}
          />
        )}
      </main>
    </>
  )
}
