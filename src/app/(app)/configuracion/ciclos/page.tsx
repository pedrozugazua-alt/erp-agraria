import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCiclos, getCicloActivo, getCursos } from "@/lib/queries/academico"
import { Topbar } from "@/components/shell/topbar"
import { Badge } from "@/components/ui/badge"
import { NuevoCicloDialog } from "@/components/configuracion/nuevo-ciclo-dialog"
import { NuevoCursoDialog } from "@/components/configuracion/nuevo-curso-dialog"
import { CursoAcciones } from "@/components/configuracion/curso-acciones"
import { CicloAcciones } from "@/components/configuracion/ciclo-acciones"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"
import { fechaLocal } from "@/lib/utils"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function CiclosPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const [ciclos, cicloActivo] = await Promise.all([
    getCiclos(escuelaId).catch(() => []),
    getCicloActivo(escuelaId).catch(() => null),
  ])

  const cursosActivoCiclo = cicloActivo
    ? await getCursos(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const cursosPorAnio = cursosActivoCiclo.reduce<Record<number, typeof cursosActivoCiclo>>((acc, c) => {
    if (!acc[c.anio_cursada]) acc[c.anio_cursada] = []
    acc[c.anio_cursada].push(c)
    return acc
  }, {})

  return (
    <>
      <Topbar
        titulo="Ciclos y cursos"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Ciclos lectivos y cursos"
          descripcion="Definí los ciclos lectivos y los cursos que se dictan en cada uno."
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Ciclos lectivos</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{ciclos.length} en total</p>
              </div>
              <NuevoCicloDialog />
            </div>
            {ciclos.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-lg border border-border">
                Sin ciclos. Creá uno para empezar.
              </p>
            ) : (
              <div className="bg-card rounded-lg border border-border divide-y divide-border">
                {ciclos.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-foreground">{c.anio}</span>
                      {c.fecha_inicio && (
                        <span className="text-xs text-muted-foreground">
                          {fechaLocal(c.fecha_inicio).toLocaleDateString("es-AR")}
                          {c.fecha_fin ? ` — ${fechaLocal(c.fecha_fin).toLocaleDateString("es-AR")}` : ""}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {c.activo && (
                        <Badge className="text-xs font-normal border-0 bg-success-muted text-success">
                          Activo
                        </Badge>
                      )}
                      <CicloAcciones ciclo={c} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Cursos {cicloActivo ? `— ciclo ${cicloActivo.anio}` : ""}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cicloActivo
                    ? `${cursosActivoCiclo.length} curso${cursosActivoCiclo.length !== 1 ? "s" : ""} en el ciclo activo`
                    : "Activá un ciclo para registrar cursos"}
                </p>
              </div>
              {cicloActivo && <NuevoCursoDialog cicloLectivoId={cicloActivo.id} />}
            </div>
            {!cicloActivo ? (
              <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-lg border border-border">
                Sin ciclo activo.
              </p>
            ) : cursosActivoCiclo.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-lg border border-border">
                Sin cursos en este ciclo.
              </p>
            ) : (
              <div className="space-y-3">
                {Object.entries(cursosPorAnio)
                  .sort(([a], [b]) => Number(a) - Number(b))
                  .map(([anio, items]) => (
                    <div key={anio}>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                        {anio}° año
                      </h4>
                      <div className="bg-card rounded-lg border border-border divide-y divide-border">
                        {items.map((c) => (
                          <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                            <span className="text-sm font-semibold text-foreground">
                              {c.anio_cursada}° {c.division}
                            </span>
                            {c.turno && (
                              <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded capitalize">
                                {c.turno}
                              </span>
                            )}
                            <div className="ml-auto">
                              <CursoAcciones curso={c} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  )
}
