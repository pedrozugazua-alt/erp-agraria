import { redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos, getAlumnos, getDocentesEscuela } from "@/lib/queries/academico"
import { getNumeracionSugerida } from "@/lib/queries/actas"
import { getCursoIdAlumno } from "@/lib/queries/alumno-resumen"
import { Topbar } from "@/components/shell/topbar"
import { ActaFormulario } from "@/components/actas/acta-formulario"
import { ACTAS_TIPOS } from "@/lib/actas-templates"
import { ChevronLeft } from "lucide-react"

export default async function NuevaActaPage({
  searchParams,
}: {
  searchParams: Promise<{ alumnoId?: string; tipo?: string }>
}) {
  const session = (await requireVer("actas")).session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  const { alumnoId, tipo } = await searchParams

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)

  const [cursos, alumnos, docentes, numeracion, cursoAlumno] = await Promise.all([
    ciclo ? getCursos(escuelaId, ciclo.id).catch(() => []) : Promise.resolve([]),
    getAlumnos(escuelaId).catch(() => []),
    getDocentesEscuela(escuelaId).catch(() => []),
    getNumeracionSugerida(escuelaId).catch(() => ({})),
    alumnoId && ciclo ? getCursoIdAlumno(alumnoId, ciclo.id).catch(() => null) : Promise.resolve(null),
  ])

  const alumnoValido = alumnoId && alumnos.some((a) => a.id === alumnoId) ? alumnoId : undefined
  const volver = alumnoValido ? `/alumnos/${alumnoValido}?tab=actas` : "/actas"

  return (
    <>
      <Topbar
        titulo="Nueva acta"
        subtitulo="Seleccioná un tipo y la plantilla se completa automáticamente"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6 space-y-4">
        <Link href={volver}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
          <ChevronLeft className="w-3.5 h-3.5" />
          {alumnoValido ? "Volver al alumno" : "Volver a Actas"}
        </Link>

        <ActaFormulario
          ciclo={ciclo}
          escuelaNombre={activeRole.escuelas?.nombre ?? ""}
          cursos={cursos.map((c) => ({ id: c.id, label: `${c.anio_cursada}° ${c.division}${c.turno ? ` · ${c.turno}` : ""}` }))}
          alumnos={alumnos.map((a) => ({ id: a.id, label: `${a.apellido}, ${a.nombre}${a.dni ? ` · ${a.dni}` : ""}` }))}
          docentes={docentes.map((d) => ({ id: d.user_id, label: `${d.apellido}, ${d.nombre}`, sub: d.rol }))}
          inicial={{
            ...numeracion,
            alumnoId: alumnoValido,
            cursoId: cursoAlumno ?? undefined,
            tipo: tipo && ACTAS_TIPOS.some((t) => t.id === tipo) ? tipo : undefined,
            docenteId: docentes.some((d) => d.user_id === session.user.id) ? session.user.id : undefined,
          }}
        />
      </main>
    </>
  )
}
