import { redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getActas } from "@/lib/queries/actas"
import { Topbar } from "@/components/shell/topbar"
import { ActasListView } from "@/components/actas/actas-list-view"
import { FileText, Plus } from "lucide-react"

const PUEDE_CREAR = ["directora", "preceptora", "administrativo", "director_provincial", "inspector", "jefe_area", "maestro_seccion"]

export default async function ActasPage() {
  const g = await requireVer("actas")
  const session = g.session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]

  const actas = await getActas(activeRole.escuela_id).catch(() => [])
  const puedeCrear = editarModulo("actas", g.rol, g.permisos, PUEDE_CREAR)

  // KPIs del mes
  const inicioMes = new Date()
  inicioMes.setDate(1)
  const inicioMesStr = inicioMes.toISOString().split("T")[0]
  const actasMes = actas.filter((a) => a.fecha >= inicioMesStr)
  const porTipo: Record<string, number> = {}
  for (const a of actasMes) porTipo[a.tipo] = (porTipo[a.tipo] ?? 0) + 1
  const tipoTop = Object.entries(porTipo).sort(([, a], [, b]) => b - a)[0]

  return (
    <>
      <Topbar
        titulo="Actas institucionales"
        subtitulo={`${actas.length} acta${actas.length !== 1 ? "s" : ""} registrada${actas.length !== 1 ? "s" : ""}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      >
        {puedeCrear && (
          <Link
            href="/actas/nueva"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nueva acta
          </Link>
        )}
      </Topbar>

      <main className="p-3 sm:p-6 space-y-4">
        {/* KPI strip */}
        {actas.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-card border border-border rounded-lg p-3">
              <p className="text-2xl font-mono font-semibold text-foreground">{actas.length}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <p className="text-2xl font-mono font-semibold text-foreground">{actasMes.length}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Este mes</p>
            </div>
            {tipoTop && (
              <div className="bg-card border border-border rounded-lg p-3 col-span-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Tipo más frecuente</p>
                <p className="text-sm font-semibold text-foreground capitalize mt-1">
                  {tipoTop[0].replace(/_/g, " ")} <span className="font-mono text-muted-foreground font-normal">· {tipoTop[1]}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {actas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-xl border border-border">
            <FileText className="w-12 h-12 text-muted-foreground mb-3" />
            <h3 className="text-base font-semibold text-foreground mb-1">Sin actas registradas</h3>
            <p className="text-sm text-muted-foreground max-w-md mb-4">
              Las actas institucionales (reuniones con familia, convivencia, accidentes, seguimiento pedagógico) quedan acá centralizadas y conectadas con cada alumno.
            </p>
            {puedeCrear && (
              <Link
                href="/actas/nueva"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors"
              >
                <Plus className="w-4 h-4" />
                Crear primera acta
              </Link>
            )}
          </div>
        ) : (
          <ActasListView actas={actas} />
        )}
      </main>
    </>
  )
}
