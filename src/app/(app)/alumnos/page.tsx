import { redirect } from "next/navigation"
import { CriterioAlertasDialog } from "@/components/academico/criterio-alertas-dialog"
import { AJUSTAN_ALERTAS, CRITERIO_DEFAULT } from "@/lib/alertas-criterio"
import Link from "next/link"
import { ChevronRight, Home, Moon, Sun, ClipboardCheck } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getCursos, getAlumnos } from "@/lib/queries/academico"
import { getGruposByCiclo, getRotacionesByCiclo } from "@/lib/queries/alumnos"
import { getEntornos } from "@/lib/queries/entornos"
import { getNomina, type AlumnoNomina } from "@/lib/queries/nomina"
import { getComensalesDia, cursoLabel } from "@/lib/queries/comensales"
import { getAlertasPedagogicas, type AlertaAlumno } from "@/lib/queries/alertas"
import { getAsistenciaPctAlumnos } from "@/lib/queries/alumno-resumen"
import { Topbar } from "@/components/shell/topbar"
import { NuevoAlumnoDialog } from "@/components/academico/nuevo-alumno-dialog"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { GruposSection } from "@/components/academico/grupos-section"
import { ResidentesDialog } from "@/components/alumnos/residentes-dialog"
import { KpiStrip, KpiCell, Segmented, FiltrosBar } from "@/components/estudiantes/piezas"
import { FiltroSelect } from "@/components/estudiantes/filtro-select"
import { SearchBar } from "@/components/ui/search-bar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn, fmtFecha, hoyISO } from "@/lib/utils"
import type { AlumnoConCurso, Curso } from "@/lib/queries/academico"

const PUEDE_GESTIONAR = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"]
const PUEDE_RESIDENTES = [...PUEDE_GESTIONAR, "equipo_orientacion"]

const ESTADO_BAJA: Record<string, string> = {
  pase: "Pase a otra escuela",
  abandono: "Abandono",
  egresado: "Egresado",
  baja: "Baja",
}

const RIESGO = {
  alto: { label: "Crítico", dot: "bg-danger", txt: "text-danger" },
  medio: { label: "Observación", dot: "bg-warning", txt: "text-warning" },
  ok: { label: "Sin alertas", dot: "bg-success", txt: "text-success" },
}

type Filtros = { q?: string; curso?: string; res?: string; riesgo?: string; estado?: string }

export default async function AlumnosPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const g = await requireVer("alumnos")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  const filtros = await searchParams
  const query = filtros.q?.toLowerCase().trim() ?? ""

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)

  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Nómina" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const cursos = await getCursos(escuelaId, ciclo.id).catch(() => [] as Curso[])
  const [nomina, todosAlumnos, grupos, rotaciones, entornos, alertas, asistPct] = await Promise.all([
    getNomina(escuelaId, ciclo, cursos),
    getAlumnos(escuelaId).catch(() => [] as AlumnoConCurso[]),
    getGruposByCiclo(escuelaId, ciclo.id).catch(() => []),
    getRotacionesByCiclo(escuelaId, ciclo.id).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getAlertasPedagogicas(escuelaId, ciclo.id).catch(() => null),
    getAsistenciaPctAlumnos(ciclo.id, cursos.map((c) => c.id)).catch(() => new Map<string, number>()),
  ])
  const comensales = await getComensalesDia(ciclo.id, hoyISO(), nomina.cursos)

  const puedeGestionar = editarModulo("alumnos", g.rol, g.permisos, PUEDE_GESTIONAR)
  const m = nomina.matricula

  // Semáforo: nivel por alumno (solo activos)
  const alertaPorAlumno = new Map<string, AlertaAlumno>((alertas?.alumnos ?? []).map((a) => [a.alumno_id, a]))
  const nivelDe = (id: string) => alertaPorAlumno.get(id)?.nivel ?? "ok"
  const activos = nomina.cursos.flatMap((c) => c.alumnos.filter((a) => a.activo))
  const nRojo = activos.filter((a) => nivelDe(a.id) === "alto").length
  const nAmarillo = activos.filter((a) => nivelDe(a.id) === "medio").length
  const nVerde = activos.length - nRojo - nAmarillo

  // URL con filtros (toggle: repetir el mismo valor lo quita)
  const href = (cambio: Partial<Filtros>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...filtros, ...cambio })) if (v) p.set(k, v)
    const s = p.toString()
    return s ? `/alumnos?${s}` : "/alumnos"
  }
  const toggle = (k: keyof Filtros, v: string) => href({ [k]: filtros[k] === v ? undefined : v })

  const pasaFiltro = (a: AlumnoNomina) => {
    if (query && !(
      a.apellido.toLowerCase().includes(query) || a.nombre.toLowerCase().includes(query) ||
      (a.dni ?? "").includes(query) || (a.legajo ?? "").toLowerCase().includes(query)
    )) return false
    if (filtros.estado === "bajas" && a.activo) return false
    if (filtros.estado === "activos" && !a.activo) return false
    if (filtros.estado === "recursantes" && !a.recursante) return false
    if (filtros.res === "si" && !(a.activo && a.residente)) return false
    if (filtros.res === "no" && !(a.activo && !a.residente)) return false
    if (filtros.riesgo && (!a.activo || nivelDe(a.id) !== filtros.riesgo)) return false
    return true
  }

  const cursosVisibles = nomina.cursos
    .filter((c) => !filtros.curso || c.id === filtros.curso)
    .map((c) => ({ ...c, visibles: c.alumnos.filter(pasaFiltro) }))
  const hayFiltro = Boolean(query || filtros.curso || filtros.res || filtros.riesgo || filtros.estado)
  const totalFiltrados = cursosVisibles.reduce((s, c) => s + c.visibles.length, 0)

  const inscriptosIds = new Set(nomina.cursos.flatMap((c) => c.alumnos.map((a) => a.id)))
  const sinCurso = todosAlumnos.filter((a) => !inscriptosIds.has(a.id))

  // Para la pestaña de grupos (solo activos)
  const alumnosPorCurso = Object.fromEntries(
    nomina.cursos.map((c) => [c.id, c.alumnos.filter((a) => a.activo)]),
  ) as unknown as Record<string, AlumnoConCurso[]>

  const totalT = nRojo + nAmarillo + nVerde || 1
  const pctRes = m.residentes + m.noResidentes ? (m.residentes / (m.residentes + m.noResidentes)) * 100 : 0

  return (
    <>
      <Topbar titulo="Nómina" subtitulo={`Estudiantes · Ciclo ${ciclo.anio}`} rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""}>
        <Link href="/asistencia/lista" className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted sm:inline-flex">
          <ClipboardCheck className="size-4" /> Tomar lista
        </Link>
        {["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"].includes(g.rol) && (
          <Link href="/alumnos/pasar-de-anio" className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted sm:inline-flex">
            Pasar de año
          </Link>
        )}
        {puedeGestionar && <NuevoAlumnoDialog ciclo={ciclo} cursos={cursos} />}
      </Topbar>

      <main className="mx-auto max-w-[1280px] space-y-4 p-3 sm:space-y-5 sm:p-6">
        {/* Indicadores */}
        <KpiStrip>
          <KpiCell label="Matrícula actual" valor={m.actual} unidad={`de ${m.inicial} iniciales`}
            sub={
              <span className="flex flex-wrap gap-1.5">
                {m.bajas > 0 && <Link href={toggle("estado", "bajas")} className="rounded-full bg-danger-muted px-2 py-0.5 font-medium text-danger hover:underline">−{m.bajas} bajas</Link>}
                <span className="rounded-full bg-muted px-2 py-0.5 font-medium">+{m.altas} ingresos</span>
                <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
                  {m.final != null ? `Final ${m.final}` : `Final: ${ciclo.fecha_fin ? fmtFecha(ciclo.fecha_fin, { day: "numeric", month: "short" }) : "al cierre"}`}
                </span>
              </span>
            } />
          <KpiCell label="Residencia" valor={m.residentes} unidad={`residentes · ${m.noResidentes} no`} href={toggle("res", "si")}>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-info" style={{ width: `${pctRes}%` }} /></div>
          </KpiCell>
          <KpiCell label="Comedor hoy" href="/asistencia/lista"
            sub={comensales.estimado
              ? <span className="text-warning">Estimado · {comensales.cursosTomados} de {comensales.cursos.length} cursos con lista</span>
              : <span className="text-success">Lista tomada en todos los cursos</span>}>
            <div className="mt-1 flex gap-5">
              <div><p className="flex items-baseline gap-1 font-mono text-[28px] font-semibold leading-none tabular sm:text-[32px]">{comensales.mediodia}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Sun className="size-3" /> mediodía</p></div>
              <div><p className="font-mono text-[28px] font-semibold leading-none tabular sm:text-[32px]">{comensales.noche}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Moon className="size-3" /> noche</p></div>
            </div>
          </KpiCell>
          <KpiCell label="Trayectorias" accion={alertas && AJUSTAN_ALERTAS.includes(g.rol) ? <CriterioAlertasDialog criterio={alertas.criterio} senales={alertas.senales} /> : undefined}>
            <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
              <div className="bg-danger" style={{ width: `${(nRojo / totalT) * 100}%` }} />
              <div className="bg-warning" style={{ width: `${(nAmarillo / totalT) * 100}%` }} />
              <div className="bg-success" style={{ width: `${(nVerde / totalT) * 100}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[13px] font-semibold">
              <Link href={toggle("riesgo", "alto")} className="text-danger hover:underline">{nRojo} críticos</Link>
              <Link href={toggle("riesgo", "medio")} className="text-warning hover:underline">{nAmarillo} observación</Link>
              <Link href={toggle("riesgo", "ok")} className="text-success hover:underline">{nVerde} sin alertas</Link>
            </div>
          </KpiCell>
        </KpiStrip>

        <Tabs defaultValue="nomina">
          <TabsList className="bg-muted border border-border">
            <TabsTrigger value="nomina" className="data-[state=active]:bg-card data-[state=active]:text-primary">Nómina</TabsTrigger>
            <TabsTrigger value="grupos" className="data-[state=active]:bg-card data-[state=active]:text-primary">Grupos y rotaciones</TabsTrigger>
          </TabsList>

          <TabsContent value="nomina" className="mt-4">
            {cursos.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-8 py-12 text-center">
                <p className="text-sm font-medium text-foreground">No hay cursos para el ciclo {ciclo.anio}.</p>
                <p className="mb-4 mt-1 text-xs text-muted-foreground">Primero creá los cursos del año (1° A, 2° B, etc.) y luego podés agregar alumnos.</p>
                {puedeGestionar && (
                  <Link href="/configuracion" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white">
                    Ir a Configuración → Cursos
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Filtros: una sola fila */}
                <FiltrosBar>
                  <SearchBar placeholder="Buscar por apellido, nombre o DNI" className="min-w-0 flex-[1_1_240px] [&_input]:h-10 [&_input]:w-full [&_input]:border-0 [&_input]:bg-muted sm:[&_input]:w-full" />
                  <Segmented label="Residencia" opciones={[
                    { label: "Todos", href: href({ res: undefined }), activo: !filtros.res },
                    { label: "Residentes", href: href({ res: "si" }), activo: filtros.res === "si" },
                    { label: "No residentes", href: href({ res: "no" }), activo: filtros.res === "no" },
                  ]} />
                  <FiltroSelect param="curso" label="Curso" opciones={[{ value: "", label: "Todos" }, ...cursos.map((c) => ({ value: c.id, label: cursoLabel(c) }))]} />
                  <FiltroSelect param="estado" label="Estado" opciones={[
                    { value: "", label: "Todos" }, { value: "activos", label: "Activos" },
                    { value: "bajas", label: "Bajas / pases" }, { value: "recursantes", label: "Recursantes" },
                  ]} />
                  <FiltroSelect param="riesgo" label="Trayectoria" opciones={[
                    { value: "", label: "Todas" }, { value: "alto", label: "Críticos" },
                    { value: "medio", label: "En observación" }, { value: "ok", label: "Sin alertas" },
                  ]} />
                  <span className="hidden flex-1 lg:block" />
                  {editarModulo("alumnos", g.rol, g.permisos, PUEDE_RESIDENTES) && (
                    <ResidentesDialog cursos={nomina.cursos.map((c) => ({
                      id: c.id, label: cursoLabel(c),
                      alumnos: c.alumnos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre, apellido: a.apellido, residente: a.residente })),
                    }))} />
                  )}
                </FiltrosBar>
                {hayFiltro && (
                  <p className="text-xs text-muted-foreground">
                    {totalFiltrados} estudiante{totalFiltrados !== 1 ? "s" : ""} con estos filtros ·{" "}
                    <Link href="/alumnos" className="font-medium text-primary hover:underline">Limpiar</Link>
                    {filtros.riesgo && filtros.riesgo !== "ok" && <> · <Link href={`/alertas?nivel=${filtros.riesgo}`} className="font-medium text-primary hover:underline">Ver motivos en Seguimiento</Link></>}
                  </p>
                )}

                {cursosVisibles.map((curso) => {
                  if (hayFiltro && curso.visibles.length === 0) return null
                  const cm = curso.matricula
                  const criticos = curso.alumnos.filter((a) => a.activo && nivelDe(a.id) === "alto").length
                  return (
                    <section key={curso.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-3 sm:px-5">
                        <h2 className="text-base font-semibold text-foreground">
                          {curso.anio_cursada}° año{curso.division !== "Única" && ` · División ${curso.division}`}
                        </h2>
                        {curso.turno && <span className="text-sm capitalize text-muted-foreground">{curso.turno}</span>}
                        <span className="flex-1" />
                        <span className="text-[13px] text-foreground"><b className="font-mono font-semibold">{cm.actual}</b> de {cm.inicial}</span>
                        {cm.bajas > 0 && <span className="rounded-full bg-danger-muted px-2 py-0.5 text-xs font-medium text-danger">−{cm.bajas}</span>}
                        <span className="rounded-full bg-info-muted px-2 py-0.5 text-xs font-medium text-info">{cm.residentes} residentes</span>
                        {criticos > 0 && <span className="rounded-full bg-danger-muted px-2 py-0.5 text-xs font-semibold text-danger">{criticos} críticos</span>}
                      </div>

                      {curso.visibles.length === 0 ? (
                        <p className="px-5 py-4 text-sm italic text-muted-foreground">Sin alumnos inscriptos en este curso.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] text-sm">
                            <thead>
                              <tr className="text-left text-xs text-muted-foreground">
                                <th scope="col" className="px-5 py-2.5 font-medium">Estudiante</th>
                                <th scope="col" className="px-3 py-2.5 font-medium">Condición</th>
                                <th scope="col" className="w-44 px-3 py-2.5 font-medium">Asistencia</th>
                                <th scope="col" className="w-36 px-3 py-2.5 font-medium">Trayectoria</th>
                                <th scope="col" className="w-10 px-4"><span className="sr-only">Abrir</span></th>
                              </tr>
                            </thead>
                            <tbody>
                              {curso.visibles.map((a) => {
                                const r = RIESGO[nivelDe(a.id)]
                                const pct = asistPct.get(a.id)
                                // Mismos cortes que el criterio de alertas (% de faltas = 100 − asistencia)
                                const faltasPct = pct == null ? null : 100 - pct
                                const crit = alertas?.criterio ?? CRITERIO_DEFAULT
                                const colorAsist = faltasPct == null ? "" : faltasPct > crit.faltasCritico ? "bg-danger" : faltasPct > crit.faltasObservacion ? "bg-warning" : "bg-success"
                                const url = `/alumnos/${a.id}`
                                return (
                                  <tr key={a.id} className={cn("border-t border-border/70 transition-colors", a.activo ? "hover:bg-muted/50" : "bg-danger-muted/50 hover:bg-danger-muted")}>
                                    <td className="px-5 py-2.5">
                                      <Link href={url} className="flex items-center gap-3">
                                        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                                          a.activo ? "bg-success-muted text-success" : "bg-danger text-white")}>
                                          {a.apellido[0]}{a.nombre[0]}
                                        </span>
                                        <span className="min-w-0">
                                          <span className={cn("block truncate font-semibold", a.activo ? "text-foreground" : "text-danger line-through decoration-danger/40")}>
                                            {a.apellido}<span className="font-normal">, {a.nombre}</span>
                                          </span>
                                          {a.dni && <span className="block font-mono text-xs text-muted-foreground">{a.dni}</span>}
                                        </span>
                                      </Link>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <span className="flex flex-wrap gap-1.5">
                                        {!a.activo && <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-white">{ESTADO_BAJA[a.estado] ?? "Baja"}</span>}
                                        {a.activo && a.residente && <span className="inline-flex items-center gap-1 rounded-full bg-info-muted px-2 py-0.5 text-xs font-medium text-info"><Home className="size-3" />Residente</span>}
                                        {a.recursante && <span className="rounded-full bg-warning-muted px-2 py-0.5 text-xs font-medium text-warning">Repite el año</span>}
                                        {a.ingresoEnAnio && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground">Ingresó en el año</span>}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      {a.activo && pct != null ? (
                                        <span className="flex items-center gap-2">
                                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className={cn("block h-full", colorAsist)} style={{ width: `${pct}%` }} /></span>
                                          <span className="w-10 text-right font-mono text-[13px] tabular">{pct}%</span>
                                        </span>
                                      ) : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                    <td className="px-3 py-2.5">
                                      {a.activo ? (
                                        <span className={cn("inline-flex items-center gap-2 text-[13px] font-medium", r.txt)}>
                                          <span className={cn("size-2.5 rounded-full", r.dot)} />{r.label}
                                        </span>
                                      ) : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <Link href={url} aria-label={`Abrir ficha de ${a.apellido}`} className="text-muted-foreground/60 hover:text-foreground"><ChevronRight className="size-4" /></Link>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  )
                })}

                {!hayFiltro && sinCurso.length > 0 && (
                  <section className="overflow-hidden rounded-2xl border border-warning/40 bg-card">
                    <div className="flex items-center justify-between border-b border-warning/40 bg-warning-muted px-5 py-3">
                      <span className="text-sm font-semibold text-warning">Sin curso asignado</span>
                      <span className="font-mono text-xs font-semibold text-warning">{sinCurso.length} alumnos</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                      {sinCurso.sort((a, b) => a.apellido.localeCompare(b.apellido)).map((alumno) => (
                        <Link key={alumno.id} href={`/alumnos/${alumno.id}`}
                          className="flex items-center gap-3 border-b border-border px-5 py-2.5 transition-colors hover:bg-warning-muted">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning-muted text-xs font-semibold text-warning">
                            {alumno.apellido[0]}{alumno.nombre[0]}
                          </span>
                          <span className="min-w-0 truncate text-sm text-foreground"><b className="font-semibold">{alumno.apellido}</b>, {alumno.nombre}</span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {hayFiltro && totalFiltrados === 0 && (
                  <div className="rounded-2xl border border-border bg-card py-12 text-center">
                    <p className="text-sm text-muted-foreground">Ningún estudiante cumple estos filtros.</p>
                    <Link href="/alumnos" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">Limpiar filtros</Link>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="grupos" className="mt-4">
            <GruposSection
              cicloId={ciclo.id}
              cursos={cursos}
              grupos={grupos}
              rotaciones={rotaciones}
              entornos={entornos as { id: string; nombre: string; tipo: string }[]}
              alumnosPorCurso={alumnosPorCurso}
              puedeGestionar={puedeGestionar}
            />
          </TabsContent>
        </Tabs>
      </main>
    </>
  )
}
