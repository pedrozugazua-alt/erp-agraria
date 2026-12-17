import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getGruposPasantia, getAlumnos } from "@/lib/queries/academico"
import { getEntornos } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { NuevoGrupoDialog } from "@/components/academico/nuevo-grupo-dialog"
import { EntornoTipoBadge } from "@/components/entornos/entorno-tipo-badge"
import { Badge } from "@/components/ui/badge"
import type { EntornoTipo } from "@/types/database"
import { AlumnoLink } from "@/components/academico/alumno-link"

const PUEDE_GESTIONAR = ["directora", "jefe_area", "maestro_seccion", "director_provincial", "inspector"]

export default async function PasantiasPage() {
  const g = await requireVer("pasantias")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)

  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Pasantías" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="proyectos" activo="/pasantias" />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const [grupos, entornos, alumnos] = await Promise.all([
    getGruposPasantia(escuelaId, ciclo.id).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getAlumnos(escuelaId).catch(() => []),
  ])

  const puedeGestionar = editarModulo("pasantias", g.rol, g.permisos, PUEDE_GESTIONAR)

  // Construir vista de rotación: entorno → grupos asignados por semana
  const sinAsignar = grupos.filter((g) => !g.entornos)
  const porEntorno = entornos.map((e) => ({
    entorno: e,
    grupos: grupos.filter((g) => g.entornos?.id === e.id),
  }))

  return (
    <>
      <Topbar
        titulo="Pasantías"
        subtitulo={`Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      >
        {puedeGestionar && (
          <NuevoGrupoDialog
            cicloId={ciclo.id}
            entornos={entornos.map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }))}
            alumnos={alumnos}
          />
        )}
      </Topbar>
      <SubNav grupo="proyectos" activo="/pasantias" />

      <main className="p-3 sm:p-6 space-y-6">
        {grupos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">🔄</div>
            <h3 className="text-base font-semibold text-foreground mb-1">Sin grupos de pasantía</h3>
            <p className="text-sm text-muted-foreground">
              {puedeGestionar
                ? "Creá grupos y asignales alumnos y entorno formativo."
                : "Los grupos de pasantía aparecerán aquí una vez configurados."}
            </p>
          </div>
        ) : (
          <>
            {/* Resumen global */}
            <div className="flex gap-3 flex-wrap">
              <div className="bg-card border border-border rounded-lg px-4 py-2">
                <span className="text-xl font-mono font-semibold text-foreground">{grupos.length}</span>
                <span className="text-xs text-muted-foreground ml-2">grupos</span>
              </div>
              <div className="bg-card border border-border rounded-lg px-4 py-2">
                <span className="text-xl font-mono font-semibold text-foreground">
                  {grupos.reduce((s, g) => s + g._alumnos.length, 0)}
                </span>
                <span className="text-xs text-muted-foreground ml-2">asignaciones</span>
              </div>
            </div>

            {/* Rotación por entorno */}
            <div className="space-y-4">
              {porEntorno.filter((pe) => pe.grupos.length > 0).map(({ entorno, grupos: gs }) => (
                <div key={entorno.id} className="bg-card rounded-lg border border-border overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 bg-background border-b border-border">
                    <EntornoTipoBadge tipo={entorno.tipo as EntornoTipo} />
                    <span className="text-sm font-semibold text-foreground">{entorno.nombre}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{gs.length} grupo{gs.length !== 1 ? "s" : ""}</span>
                  </div>

                  <div className="divide-y divide-border">
                    {gs.map((grupo) => (
                      <div key={grupo.id} className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <span className="text-sm font-medium text-foreground">{grupo.nombre}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            {grupo.semana_inicio && grupo.semana_fin && (
                              <span className="text-xs font-mono text-muted-foreground">
                                Sem. {grupo.semana_inicio}–{grupo.semana_fin}
                              </span>
                            )}
                            <Badge className="bg-success-muted text-success border-0 text-xs font-normal">
                              {grupo._alumnos.length} alumnos
                            </Badge>
                          </div>
                        </div>
                        {grupo._alumnos.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {grupo._alumnos
                              .sort((a, b) => a.apellido.localeCompare(b.apellido))
                              .map((a) => (
                                <AlumnoLink
                                  key={a.id} id={a.id} apellido={a.apellido} nombre={a.nombre}
                                  className="text-xs bg-muted text-foreground px-2 py-0.5 rounded-full"
                                />
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {sinAsignar.length > 0 && (
                <div className="bg-card rounded-lg border border-border overflow-hidden">
                  <div className="px-4 py-3 bg-background border-b border-border">
                    <span className="text-sm font-semibold text-muted-foreground">Sin entorno asignado</span>
                  </div>
                  <div className="divide-y divide-border">
                    {sinAsignar.map((grupo) => (
                      <div key={grupo.id} className="px-4 py-3 flex items-center justify-between">
                        <span className="text-sm text-foreground">{grupo.nombre}</span>
                        <Badge className="bg-muted text-muted-foreground border-0 text-xs">
                          {grupo._alumnos.length} alumnos
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  )
}
