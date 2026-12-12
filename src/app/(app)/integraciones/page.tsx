import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getIntegraciones, getMaterias, getAlumnos } from "@/lib/queries/academico"
import { getEntornos } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { NuevaIntegracionDialog } from "@/components/academico/nueva-integracion-dialog"
import { IntegracionCard } from "@/components/academico/integracion-card"
import type { EntornoTipo } from "@/types/database"

const PUEDE_CREAR = ["directora", "jefe_area", "maestro_seccion", "docente", "director_provincial", "inspector"]

export default async function IntegracionesPage() {
  const g = await requireVer("integraciones")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  const [integraciones, entornos, materias, alumnos] = await Promise.all([
    getIntegraciones(escuelaId, ciclo?.id).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getMaterias(escuelaId).catch(() => []),
    getAlumnos(escuelaId).catch(() => []),
  ])

  const puedeCrear = editarModulo("integraciones", g.rol, g.permisos, PUEDE_CREAR)
  const entornosSimple = entornos.map((e) => ({ id: e.id, nombre: e.nombre }))

  return (
    <>
      <Topbar
        titulo="Integraciones Curriculares"
        subtitulo={ciclo ? `Ciclo ${ciclo.anio}` : undefined}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      >
        {puedeCrear && (
          <NuevaIntegracionDialog
            cicloId={ciclo?.id}
            entornos={entornosSimple}
            materias={materias}
            alumnos={alumnos}
          />
        )}
      </Topbar>
      <SubNav grupo="proyectos" activo="/integraciones" />

      <main className="p-3 sm:p-6 space-y-4">
        {integraciones.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">🔗</div>
            <h3 className="text-base font-semibold text-foreground mb-1">Sin integraciones curriculares</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {puedeCrear
                ? "Creá una integración para articular materias con los entornos formativos, por ejemplo Matemática + Ganadería de Carne."
                : "Las integraciones curriculares aparecerán aquí una vez creadas."}
            </p>
          </div>
        ) : (
          integraciones.map((int) => (
            <IntegracionCard
              key={int.id}
              integracion={int}
              entornos={entornosSimple}
              materias={materias}
              alumnos={alumnos}
              cicloId={ciclo?.id}
              puedeEditar={puedeCrear}
            />
          ))
        )}
      </main>
    </>
  )
}
