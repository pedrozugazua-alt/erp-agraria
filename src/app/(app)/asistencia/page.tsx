import { redirect } from "next/navigation"
import Link from "next/link"
import { getCriterioAlertas } from "@/lib/queries/alertas"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import {
  getAlumnosDeCurso,
  getAsistenciaSemana,
  getEstadisticasCiclo,
  type EstadoAsistencia,
} from "@/lib/queries/asistencia"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { AsistenciaGrid } from "@/components/asistencia/asistencia-grid"
import { CursoSelector } from "@/components/asistencia/curso-selector"
import { InasistenciasMensuales } from "@/components/asistencia/inasistencias-mensuales"
import { getInasistenciasMensualesCurso, getResumenAsistenciaCursos, getFaltasDiariasPorMes } from "@/lib/queries/inasistencias-mensuales"
import { AsistenciaResumen } from "@/components/asistencia/asistencia-resumen"
import { AlumnoLink } from "@/components/academico/alumno-link"

const PUEDE_EDITAR = ["directora", "preceptora", "administrativo", "director_provincial", "inspector", "jefe_area", "maestro_seccion"]

const DIAS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]
const MESES_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

function getMondayUTC(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d
}

function addDaysUTC(date: Date, n: number): Date {
  const d = new Date(date)
  d.setUTCDate(d.getUTCDate() + n)
  return d
}

function toDateStr(date: Date): string {
  return date.toISOString().split("T")[0]
}

export default async function AsistenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string; cursoId?: string; tab?: string }>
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
        <Topbar titulo="Asistencia" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="asistencia" activo="/asistencia" />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const cursos = await getCursos(escuelaId, ciclo.id).catch(() => [])
  const criterio = await getCriterioAlertas(escuelaId)
  const { semana: semanaParam, cursoId, tab = "registro" } = await searchParams

  // Week calculation
  const hoy = new Date()
  const lunes = semanaParam ? getMondayUTC(new Date(semanaParam + "T00:00:00Z")) : getMondayUTC(hoy)
  const lunesStr = toDateStr(lunes)
  const viernesStr = toDateStr(addDaysUTC(lunes, 4))

  const prevSemana = toDateStr(addDaysUTC(lunes, -7))
  const nextSemana = toDateStr(addDaysUTC(lunes, 7))
  const esSemanaActual = lunesStr === toDateStr(getMondayUTC(hoy))

  const diasSemana = Array.from({ length: 5 }, (_, i) => {
    const d = addDaysUTC(lunes, i)
    const fecha = toDateStr(d)
    const esHoy = fecha === toDateStr(hoy)
    return {
      fecha,
      label: `${DIAS_ES[d.getUTCDay()]} ${d.getUTCDate()} ${MESES_ES[d.getUTCMonth()]}`,
      esHoy,
    }
  })

  const puedeEditar = editarModulo("asistencia", g.rol, g.permisos, PUEDE_EDITAR)

  // Load data for selected course
  const alumnos = cursoId
    ? await getAlumnosDeCurso(cursoId, ciclo.id).catch(() => [])
    : []

  const registrosRaw = cursoId && tab === "registro"
    ? await getAsistenciaSemana(cursoId, lunesStr, viernesStr).catch(() => [])
    : []

  const estadisticas = cursoId && tab === "estadisticas"
    ? await getEstadisticasCiclo(cursoId, ciclo.id, alumnos).catch(() => [])
    : []

  const resumenCursos = !cursoId
    ? await getResumenAsistenciaCursos(ciclo.id, cursos.map((c) => c.id)).catch(() => ({}))
    : {}

  const diariosMes = cursoId && tab === "mensual" ? await getFaltasDiariasPorMes(cursoId, ciclo.id).catch(() => ({})) : {}
  const mensuales = cursoId && tab === "mensual"
    ? await getInasistenciasMensualesCurso(cursoId, ciclo.id).catch(() => [])
    : []
  const cursoSel = cursos.find((c) => c.id === cursoId)
  const cursoLabel = cursoSel ? `${cursoSel.anio_cursada}° ${cursoSel.division}` : ""

  // Build lookup map for grid: "alumnoId__fecha" → estado
  const registrosMap: Record<string, EstadoAsistencia> = {}
  for (const r of registrosRaw) {
    const estado: EstadoAsistencia = r.presente ? "presente" : r.justificado ? "justificado" : "ausente"
    registrosMap[`${r.alumno_id}__${r.fecha}`] = estado
  }

  // Week label
  const labelLunes = `${lunes.getUTCDate()} ${MESES_ES[lunes.getUTCMonth()]}`
  const labelViernes = `${addDaysUTC(lunes, 4).getUTCDate()} ${MESES_ES[addDaysUTC(lunes, 4).getUTCMonth()]}`
  const labelSemana = `${labelLunes} – ${labelViernes}`

  const buildUrl = (params: Record<string, string>) => {
    const p = new URLSearchParams()
    if (cursoId) p.set("cursoId", cursoId)
    if (!esSemanaActual || params.semana) p.set("semana", params.semana ?? lunesStr)
    if (params.tab && params.tab !== "registro") p.set("tab", params.tab)
    Object.entries(params).forEach(([k, v]) => p.set(k, v))
    return `/asistencia?${p.toString()}`
  }

  return (
    <>
      <Topbar
        titulo="Asistencia"
        subtitulo={`Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <SubNav grupo="asistencia" activo="/asistencia" />

      <main className="p-3 sm:p-6 space-y-5">
        {puedeEditar && (
          <Link href={cursoId ? `/asistencia/lista?cursoId=${cursoId}` : "/asistencia/lista"}
            className="flex items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3 text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
            <span>
              <span className="block text-base font-semibold">Tomar lista de hoy</span>
              <span className="block text-xs opacity-85">Rápido desde el celular · cuenta comensales para el comedor</span>
            </span>
            <ChevronRight className="size-5" />
          </Link>
        )}
        {/* Course + tab selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CursoSelector
            cursos={cursos}
            currentCursoId={cursoId}
            semana={lunesStr}
            tab={tab}
          />

          {cursoId && (
            <div className="flex gap-1 bg-muted rounded-lg p-0.5">
              <Link
                href={buildUrl({ tab: "registro" })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === "registro"
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Registro semanal
              </Link>
              <Link
                href={buildUrl({ tab: "estadisticas" })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === "estadisticas"
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Estadísticas del ciclo
              </Link>
              <Link
                href={buildUrl({ tab: "mensual" })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === "mensual"
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Faltas por mes
              </Link>
            </div>
          )}
        </div>

        {!cursoId ? (
          <AsistenciaResumen cursos={cursos} resumen={resumenCursos} />
        ) : tab === "mensual" ? (
          <InasistenciasMensuales key={cursoId} alumnos={alumnos} registros={mensuales} diarios={diariosMes} cursoLabel={cursoLabel}
            cursoId={cursoId} cicloId={ciclo.id} anio={Number(ciclo.anio)} puedeEditar={puedeEditar} />
        ) : tab === "estadisticas" ? (
          /* ── Estadísticas ── */
          <div className="space-y-4">
            <div className="flex gap-3 flex-wrap">
              {[
                { label: "alumnos", value: alumnos.length },
                { label: "presentes prom.", value: estadisticas.length > 0 ? `${Math.round(estadisticas.reduce((s, e) => s + e.pct, 0) / estadisticas.length)}%` : "—" },
                { label: "sin registros", value: estadisticas.filter((e) => e.total === 0).length },
              ].map(({ label, value }) => (
                <div key={label} className="bg-card border border-border rounded-lg px-4 py-2">
                  <span className="text-xl font-mono font-semibold text-foreground">{value}</span>
                  <span className="text-xs text-muted-foreground ml-2">{label}</span>
                </div>
              ))}
            </div>

            {estadisticas.length === 0 ? (
              <div className="py-12 text-center bg-card rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Sin registros de asistencia en el ciclo.</p>
              </div>
            ) : (
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-background">
                      <th className="text-left text-xs text-muted-foreground font-medium px-4 py-2.5 border-b border-border">Alumno/a</th>
                      <th className="text-center text-xs text-muted-foreground font-medium px-3 py-2.5 border-b border-border">Presentes</th>
                      <th className="text-center text-xs text-muted-foreground font-medium px-3 py-2.5 border-b border-border">Ausentes</th>
                      <th className="text-center text-xs text-muted-foreground font-medium px-3 py-2.5 border-b border-border">Justific.</th>
                      <th className="text-center text-xs text-muted-foreground font-medium px-3 py-2.5 border-b border-border">% Asist.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {estadisticas.map((e) => (
                      <tr key={e.alumno_id} className="hover:bg-background">
                        <td className="px-4 py-2.5 text-xs font-medium text-foreground">
                          <AlumnoLink id={e.alumno_id} apellido={e.apellido} nombre={e.nombre} />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="text-xs font-mono bg-success-muted text-success px-2 py-0.5 rounded">{e.presentes}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="text-xs font-mono bg-danger-muted text-danger px-2 py-0.5 rounded">{e.ausentes}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="text-xs font-mono bg-warning-muted text-warning px-2 py-0.5 rounded">{e.justificados}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {e.total > 0 ? (
                            <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                              100 - e.pct > criterio.faltasCritico ? "bg-danger-muted text-danger"
                              : 100 - e.pct > criterio.faltasObservacion ? "bg-warning-muted text-warning"
                              : "bg-success-muted text-success"
                            }`}>
                              {e.pct}%
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* ── Registro semanal ── */
          <div className="space-y-4">
            {/* Week nav */}
            <div className="flex items-center gap-2">
              <Link
                href={buildUrl({ semana: prevSemana })}
                className="p-1.5 rounded-lg border border-border bg-card hover:bg-background text-muted-foreground transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>
              <span className="text-sm font-medium text-foreground px-2 min-w-[140px] text-center">
                {labelSemana}
              </span>
              <Link
                href={buildUrl({ semana: nextSemana })}
                className="p-1.5 rounded-lg border border-border bg-card hover:bg-background text-muted-foreground transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
              {!esSemanaActual && (
                <Link
                  href={buildUrl({ semana: toDateStr(getMondayUTC(hoy)) })}
                  className="ml-1 text-xs text-primary hover:underline font-medium"
                >
                  Semana actual
                </Link>
              )}
              <span className="ml-auto text-xs text-muted-foreground">
                {alumnos.length} alumno{alumnos.length !== 1 ? "s" : ""}
              </span>
            </div>

            <AsistenciaGrid
              key={`${cursoId}_${lunesStr}`}
              alumnos={alumnos}
              dias={diasSemana}
              registrosIniciales={registrosMap}
              cursoId={cursoId}
              cicloId={ciclo.id}
              puedeEditar={puedeEditar}
            />
          </div>
        )}
      </main>
    </>
  )
}
