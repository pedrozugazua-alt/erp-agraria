import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getMaterias, getDocentesEscuela } from "@/lib/queries/academico"
import { getPanelAcademico } from "@/lib/queries/panel-academico"
import { getReeb } from "@/lib/queries/reeb"
import { Topbar } from "@/components/shell/topbar"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { ReebView } from "@/components/reeb/reeb-view"

const PUEDE_EDITAR = ["directora", "jefe_area", "director_provincial", "inspector", "equipo_orientacion"]

export default async function ReebPage() {
  const g = await requireVer("reeb")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="REEB" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const puedeEditar = editarModulo("reeb", g.rol, g.permisos, PUEDE_EDITAR)

  const [reeb, panel, materias, docentesRaw] = await Promise.all([
    getReeb(escuelaId, ciclo.id),
    getPanelAcademico(escuelaId, ciclo.id, { faltasUmbral: 20 }).catch(() => null),
    getMaterias(escuelaId).catch(() => []),
    getDocentesEscuela(escuelaId).catch(() => []),
  ])

  // Sugerencias = rankings de desaprobación del panel, excluyendo lo ya marcado.
  const sugMaterias = (panel?.materiasDesaprobadas ?? [])
    .filter((m) => !reeb.materiasMarcadas.has(m.materia_id))
    .slice(0, 6)
    .map((m) => ({ id: m.materia_id, nombre: m.nombre, pct: m.pct }))
  const sugDocentes = (panel?.docentesDesaprobacion ?? [])
    .filter((d) => !reeb.docentesMarcados.has(d.docente_id))
    .slice(0, 6)
    .map((d) => ({ id: d.docente_id, nombre: d.nombre, pct: d.pct }))

  const docentes = docentesRaw.map((d) => ({ id: d.user_id, label: `${d.apellido}, ${d.nombre}` }))

  return (
    <>
      <Topbar
        titulo="REEB"
        subtitulo={`Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <main className="p-3 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-foreground">REEB</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Seguimiento institucional de materias y docentes con mayor desaprobación: marcar casos,
            coordinar reuniones y registrar acuerdos.
          </p>
        </div>

        <ReebView
          casos={reeb.casos}
          abiertos={reeb.abiertos}
          enSeguimiento={reeb.enSeguimiento}
          cerrados={reeb.cerrados}
          sugMaterias={sugMaterias}
          sugDocentes={sugDocentes}
          materias={materias.map((m) => ({ id: m.id, nombre: m.nombre }))}
          docentes={docentes}
          cicloId={ciclo.id}
          puedeEditar={puedeEditar}
        />
      </main>
    </>
  )
}
