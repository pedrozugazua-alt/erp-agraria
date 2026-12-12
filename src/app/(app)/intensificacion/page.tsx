import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import {
  getCicloActivo, getCursos, getMaterias, getAlumnos, getDocentesEscuela,
} from "@/lib/queries/academico"
import { getIntensificaciones } from "@/lib/queries/intensificacion"
import { Topbar } from "@/components/shell/topbar"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { IntensificacionView } from "@/components/intensificacion/intensificacion-view"
import { SeguimientoTabs } from "@/components/estudiantes/piezas"

const PUEDE_EDITAR = ["directora", "docente", "jefe_area", "maestro_seccion", "director_provincial", "inspector"]

export default async function IntensificacionPage({
  searchParams,
}: {
  searchParams: Promise<{ instancia?: string; cursoId?: string; resultado?: string; busqueda?: string }>
}) {
  const g = await requireVer("intensificacion")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Intensificación" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const filtros = await searchParams
  const puedeEditar = editarModulo("intensificacion", g.rol, g.permisos, PUEDE_EDITAR)

  const [data, cursos, materias, alumnosRaw, docentesRaw] = await Promise.all([
    getIntensificaciones(escuelaId, ciclo.id, {
      instancia: filtros.instancia || undefined,
      cursoId: filtros.cursoId || undefined,
      resultado: filtros.resultado || undefined,
      busqueda: filtros.busqueda || undefined,
    }),
    getCursos(escuelaId, ciclo.id).catch(() => []),
    getMaterias(escuelaId).catch(() => []),
    getAlumnos(escuelaId, { cicloId: ciclo.id }).catch(() => []),
    getDocentesEscuela(escuelaId).catch(() => []),
  ])

  const alumnos = alumnosRaw.map((a) => {
    const c = a.inscripciones?.[0]?.cursos
    const curso = c ? ` (${c.anio_cursada}° ${c.division})` : ""
    return { id: a.id, label: `${a.apellido}, ${a.nombre}${curso}` }
  })
  const materiasOpt = materias.map((m) => ({ id: m.id, nombre: m.nombre }))
  const docentes = docentesRaw.map((d) => ({ id: d.user_id, label: `${d.apellido}, ${d.nombre}` }))

  return (
    <>
      <Topbar
        titulo="Seguimiento"
        subtitulo={`Intensificación · Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <main className="mx-auto max-w-[1280px] p-3 sm:p-6 space-y-5">
        <SeguimientoTabs activo="intensificacion" />
        <div>
          <h2 className="text-lg font-semibold text-foreground">Intensificación de materias</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Períodos de diciembre, febrero y marzo · materias adeudadas y arrastradas · resultado por instancia.
          </p>
        </div>

        <IntensificacionView
          registros={data.registros}
          stats={data.stats}
          cursos={cursos}
          alumnos={alumnos}
          materias={materiasOpt}
          docentes={docentes}
          cicloId={ciclo.id}
          puedeEditar={puedeEditar}
          filtros={filtros}
        />
      </main>
    </>
  )
}
