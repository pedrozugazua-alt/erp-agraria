import { redirect } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, Circle, Home, ChevronRight } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getAlumnosDeCurso, getAsistenciaSemana, type EstadoAsistencia } from "@/lib/queries/asistencia"
import { getNomina } from "@/lib/queries/nomina"
import { getComensalesDia, cursoLabel } from "@/lib/queries/comensales"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { TomarLista } from "@/components/asistencia/tomar-lista"
import { ComensalesCard } from "@/components/alumnos/nomina-paneles"
import { cn, fmtFecha, hoyISO } from "@/lib/utils"

const PUEDE_EDITAR = ["directora", "preceptora", "administrativo", "director_provincial", "inspector", "jefe_area", "maestro_seccion"]

export default async function TomarListaPage({
  searchParams,
}: {
  searchParams: Promise<{ cursoId?: string; fecha?: string }>
}) {
  const g = await requireVer("asistencia")
  const session = g.session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Tomar lista" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="asistencia" activo="/asistencia/lista" />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const hoy = hoyISO()
  const { cursoId, fecha: fechaParam } = await searchParams
  // Se puede cargar con atraso, nunca a futuro.
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) && fechaParam <= hoy ? fechaParam : hoy
  const cursos = await getCursos(escuelaId, ciclo.id).catch(() => [])
  const puedeEditar = editarModulo("asistencia", g.rol, g.permisos, PUEDE_EDITAR)
  const curso = cursos.find((c) => c.id === cursoId)

  const topbar = (
    <>
    <Topbar titulo="Tomar lista" subtitulo={fmtFecha(fecha, { weekday: "long", day: "numeric", month: "long" })}
      rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="asistencia" activo="/asistencia/lista" />
    </>
  )

  if (curso && puedeEditar) {
    const [alumnos, regs] = await Promise.all([
      getAlumnosDeCurso(curso.id, ciclo.id).catch(() => []),
      getAsistenciaSemana(curso.id, fecha, fecha).catch(() => []),
    ])
    const registros: Record<string, Exclude<EstadoAsistencia, null>> = {}
    for (const r of regs) registros[r.alumno_id] = r.presente ? "presente" : r.justificado ? "justificado" : "ausente"
    return (
      <>
        {topbar}
        <main className="p-3 sm:p-6">
          <TomarLista key={`${curso.id}_${fecha}`} cursoId={curso.id} cursoLabel={cursoLabel(curso)} cicloId={ciclo.id}
            fecha={fecha} hoy={hoy} alumnos={alumnos} registros={registros}
            cursos={cursos.map((c) => ({ id: c.id, label: cursoLabel(c) }))} />
        </main>
      </>
    )
  }

  // Sin curso: estado de la lista por curso + comensales del día
  const nomina = await getNomina(escuelaId, ciclo, cursos)
  const comensales = await getComensalesDia(ciclo.id, fecha, nomina.cursos)

  return (
    <>
      {topbar}
      <main className="space-y-4 p-3 sm:p-6">
        <div className="flex items-center gap-2">
          <form className="flex items-center gap-2">
            <input type="date" name="fecha" defaultValue={fecha} max={hoy}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground" />
            <button className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium">Ver día</button>
          </form>
          <Link href="/asistencia" className="ml-auto text-xs font-medium text-primary hover:underline">Planilla semanal →</Link>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {comensales.cursos.map((k) => (
            <Link key={k.curso_id} href={`/asistencia/lista?cursoId=${k.curso_id}&fecha=${fecha}`}
              className={cn("flex items-center gap-3 rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md",
                k.tomada ? "border-success/40" : "border-warning/50")}>
              {k.tomada
                ? <CheckCircle2 className="size-8 shrink-0 text-success" />
                : <Circle className="size-8 shrink-0 text-warning" />}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold leading-tight text-foreground">{k.label}</p>
                <p className="text-xs text-muted-foreground">
                  {k.tomada
                    ? <><b className="text-success">{k.presentes}</b> presentes · <b className="text-danger">{k.ausentes + k.justificados}</b> ausentes</>
                    : <>{k.activos} alumnos · <b className="text-warning">falta tomar lista</b></>}
                </p>
                <p className="flex items-center gap-1 text-label text-info"><Home className="size-3" /> {k.residentesPresentes} residentes</p>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          ))}
        </div>

        <ComensalesCard c={comensales} hrefLista="/asistencia/lista" />
      </main>
    </>
  )
}
