import { redirect } from "next/navigation"
import Link from "next/link"
import { getSession } from "@/lib/auth/actions"
import { getUsuariosEscuela } from "@/lib/queries/configuracion"
import { getCicloActivo, getCursos, getMaterias, getAsignaciones, getGrupos, getRosterPorCurso } from "@/lib/queries/academico"
import { Topbar } from "@/components/shell/topbar"
import { AsignacionesSection } from "@/components/configuracion/asignaciones-section"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function AsignacionesPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const [usuarios, cicloActivo, materias] = await Promise.all([
    getUsuariosEscuela(escuelaId).catch(() => []),
    getCicloActivo(escuelaId).catch(() => null),
    getMaterias(escuelaId).catch(() => []),
  ])

  const cursosActivoCiclo = cicloActivo
    ? await getCursos(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const asignaciones = cicloActivo
    ? await getAsignaciones(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const grupos = cicloActivo
    ? await getGrupos(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const roster = cicloActivo
    ? await getRosterPorCurso(escuelaId, cicloActivo.id).catch(() => ({}))
    : {}

  const docentes = usuarios.filter((u) =>
    ["directora", "jefe_area", "maestro_seccion", "docente", "preceptora", "equipo_orientacion"].includes(u.rol)
  )

  return (
    <>
      <Topbar
        titulo="Asignaciones docentes"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Asignación de docentes"
          descripcion={
            cicloActivo
              ? `Ciclo ${cicloActivo.anio} — ${asignaciones.length} asignación${asignaciones.length !== 1 ? "es" : ""} registrada${asignaciones.length !== 1 ? "s" : ""}.`
              : "Activá un ciclo lectivo para asignar docentes."
          }
        />

        {!cicloActivo ? (
          <div className="bg-card rounded-lg border border-border py-12 text-center">
            <p className="text-sm text-muted-foreground mb-2">No hay ciclo activo.</p>
            <Link
              href="/configuracion/ciclos"
              className="text-xs text-primary hover:underline"
            >
              Ir a Ciclos y cursos →
            </Link>
          </div>
        ) : (
          <AsignacionesSection
            materias={materias}
            cursos={cursosActivoCiclo}
            asignaciones={asignaciones}
            grupos={grupos}
            roster={roster}
            docentes={docentes}
            cicloId={cicloActivo.id}
          />
        )}
      </main>
    </>
  )
}
