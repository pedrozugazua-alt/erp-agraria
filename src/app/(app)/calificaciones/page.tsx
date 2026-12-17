import { redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos, getMaterias, getScopeDocente, getMateriasDelCurso } from "@/lib/queries/academico"
import { ROLES_SCOPED_DOCENTE, cargaSinRestriccion, editarModulo, EDITAN_NOTAS_POR_DEFECTO } from "@/lib/permisos"
import { getVentanasCarga, ventanaKey } from "@/lib/queries/ventanas-carga"
import { getAlumnosDeCurso } from "@/lib/queries/asistencia"
import {
  getPeriodos,
  getCalificacionesCurso,
  getResumenCursosCalificaciones,
  type ResumenCursoCalif,
  getCalificacionesAlumno,
  getTodasCalificacionesCurso,
} from "@/lib/queries/calificaciones"
import { Topbar } from "@/components/shell/topbar"
import { FiltroSelect } from "@/components/estudiantes/filtro-select"
import { MateriaPlanilla } from "@/components/calificaciones/materia-planilla"
import { OrdenMateriasDialog } from "@/components/academico/orden-materias-dialog"
import { createClient } from "@/lib/supabase/server"
import { SubNav } from "@/components/shell/sub-nav"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { CalificacionesGrid } from "@/components/calificaciones/calificaciones-grid"
import { BoletinAlumno } from "@/components/calificaciones/boletin-alumno"
import { NuevoPeriodoDialog } from "@/components/calificaciones/nuevo-periodo-dialog"
import { CursoSelector, PeriodoSelector, CrearPeriodosDefaultButton } from "@/components/calificaciones/selectors"
import { CursosResumen } from "@/components/calificaciones/cursos-resumen"
import { AlumnoLink } from "@/components/academico/alumno-link"

const PUEDE_EDITAR = EDITAN_NOTAS_POR_DEFECTO

export default async function CalificacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursoId?: string; periodoId?: string; tab?: string; alumnoId?: string; materiaId?: string }>
}) {
  const g = await requireVer("calificaciones")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Calificaciones" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="notas" activo="/calificaciones" />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const [cursosTodos, materiasTodas, periodos, ventanas] = await Promise.all([
    getCursos(escuelaId, ciclo.id).catch(() => []),
    getMaterias(escuelaId).catch(() => []),
    getPeriodos(escuelaId, ciclo.id).catch(() => []),
    getVentanasCarga(escuelaId, ciclo.id).catch(() => ({} as Record<string, boolean>)),
  ])

  // Si el rol es docente, limitamos a sus cursos/materias asignados.
  const scope = ROLES_SCOPED_DOCENTE.includes(activeRole.rol)
    ? await getScopeDocente(escuelaId, ciclo.id, session.user.id).catch(() => null)
    : null
  const cursos = scope ? cursosTodos.filter((c) => scope.cursoIds.has(c.id)) : cursosTodos

  const { cursoId: cursoParam, periodoId: periodoParam, tab = "grilla", alumnoId, materiaId } = await searchParams

  // Docente: trabaja en la planilla de cada una de SUS materias (como las preceptoras).
  // Lista de sus materias asignadas y, si no eligió una, lo llevamos a la primera.
  const misMaterias = scope
    ? cursosTodos.filter((c) => scope.cursoIds.has(c.id)).flatMap((c) =>
        [...(scope.materiasPorCurso.get(c.id) ?? [])].map((mid) => ({
          cursoId: c.id, materiaId: mid,
          label: `${c.anio_cursada}° ${c.division} · ${materiasTodas.find((m) => m.id === mid)?.nombre ?? "Materia"}`,
        })))
        .sort((a, b) => a.label.localeCompare(b.label, "es"))
    : []
  if (scope && misMaterias.length && tab === "grilla" && !(cursoParam && materiaId && misMaterias.some((x) => x.cursoId === cursoParam && x.materiaId === materiaId))) {
    const primera = misMaterias.find((x) => x.cursoId === cursoParam) ?? misMaterias[0]
    redirect(`/calificaciones?cursoId=${primera.cursoId}&materiaId=${primera.materiaId}`)
  }
  const puedeEditar = editarModulo("calificaciones", g.rol, g.permisos, PUEDE_EDITAR)
  const sinRestriccion = cargaSinRestriccion(activeRole.rol)

  // UX: si hay un solo curso disponible (típico del docente con un curso asignado),
  // lo dejamos pre-seleccionado para no arrancar con la pantalla vacía.
  const cursoId = cursoParam ?? (cursos.length === 1 ? cursos[0].id : undefined)

  // UX: pre-seleccionamos el cuatrimestre que está en curso por fecha (o el primero).
  const hoy = new Date().toISOString().slice(0, 10)
  const periodoEnCurso =
    periodos.find((p) => p.fecha_inicio && p.fecha_fin && p.fecha_inicio <= hoy && hoy <= p.fecha_fin) ??
    periodos[0]
  const periodoId = periodoParam ?? (cursoId ? periodoEnCurso?.id : undefined)

  // Candado de dirección: si el cuatrimestre está cerrado, el docente ve solo lectura.
  const cuatriAbierto = periodoId ? (ventanas[ventanaKey("cuatrimestre", periodoId)] ?? false) : false
  const puedeEditarGrilla = puedeEditar && (sinRestriccion || cuatriAbierto)
  const cerradoPorDireccion = Boolean(puedeEditar && !sinRestriccion && !cuatriAbierto && periodoId)

  // Panorama por curso (antes de elegir uno)
  // Sin período elegido: el cuatrimestre con más notas cargadas (en octubre el
  // 2° recién arranca y el panorama del 1° es el que sirve).
  let periodoResumen = periodoParam ?? periodoEnCurso?.id
  let resumenCursos = new Map<string, ResumenCursoCalif>()
  if (!cursoId && periodoResumen) {
    const candidatos = periodoParam ? [periodoParam] : periodos.map((p) => p.id)
    let mejor = -1
    for (const pid of candidatos) {
      const r = await getResumenCursosCalificaciones(ciclo.id, pid, cursos.map((c) => c.id)).catch(() => new Map<string, ResumenCursoCalif>())
      const n = [...r.values()].reduce((s, x) => s + x.notas, 0)
      if (n > mejor) { mejor = n; periodoResumen = pid; resumenCursos = r }
    }
  }

  // Find selected curso
  const cursoActual = cursos.find((c) => c.id === cursoId)

  // Materias del curso: año + asignadas + con notas (ver getMateriasDelCurso).
  const materiasDelScope = scope && cursoActual ? scope.materiasPorCurso.get(cursoActual.id) : null
  const materias = cursoActual
    ? (await getMateriasDelCurso(materiasTodas, cursoActual).catch(() => [])).filter((m) => !materiasDelScope || materiasDelScope.has(m.id))
    : []

  // Cargar una sola materia (más cómodo, sobre todo en el celular) o todas juntas
  // Preceptoría: con un curso elegido va directo a la planilla de una materia (como el docente)
  const modoPlanilla = !!scope || activeRole.rol === "preceptora"
  if (modoPlanilla && !scope && cursoId && !materiaId && tab === "grilla" && materias.length) {
    redirect(`/calificaciones?cursoId=${cursoId}&materiaId=${materias[0].id}`)
  }
  const materiasGrilla = materiaId ? materias.filter((m) => m.id === materiaId) : materias

  // Load data based on tab
  const alumnos = cursoId
    ? await getAlumnosDeCurso(cursoId, ciclo.id).catch(() => [])
    : []

  // Grilla data
  const calificacionesCurso = cursoId && periodoId && tab === "grilla" && !materiaId
    ? await getCalificacionesCurso(cursoId, periodoId).catch(() => [])
    : []
  // La nota del cuatrimestre anterior se ve chiquita debajo de cada celda
  const periodoActual = periodos.find((p) => p.id === periodoId)
  const periodoAnterior = periodoActual ? periodos.find((p) => p.numero === periodoActual.numero - 1) : undefined
  const previas = cursoId && periodoAnterior && tab === "grilla" && !materiaId
    ? Object.fromEntries((await getCalificacionesCurso(cursoId, periodoAnterior.id).catch(() => [])).map((c) => [`${c.alumno_id}__${c.materia_id}`, c.nota]))
    : undefined

  // Planilla de una materia: todos los cuatrimestres + intensificación
  let planilla: {
    notas: Record<string, number | null>; intensif: Record<string, number | "ausente" | null>
    avances: Record<string, { valoracion: string | null; observaciones: string | null }>
    faltas: Record<string, number>; recursa: Record<string, boolean>
    lista: { id: string; nombre: string; apellido: string; curso: string | null }[]
    quitados: { id: string; nombre: string; apellido: string }[]
    candidatos: { id: string; etiqueta: string }[]
  } | null = null
  if (cursoId && materiaId && tab === "grilla") {
    const sb = await createClient()
    // Lista de la materia: los del curso, menos los quitados ("no_cursa"), más
    // los de otros cursos que la recursan (agregados desde la planilla).
    const [est, insc] = await Promise.all([
      sb.from("alumnos_materias_estado").select("alumno_id, estado").eq("ciclo_lectivo_id", ciclo.id).eq("materia_id", materiaId),
      sb.from("inscripciones").select("alumno_id, alumnos(nombre, apellido, estado), cursos(anio_cursada, division)").eq("ciclo_lectivo_id", ciclo.id),
    ])
    const estados = new Map(((est.data ?? []) as { alumno_id: string; estado: string }[]).map((e) => [e.alumno_id, e.estado]))
    type Insc = { alumno_id: string; alumnos: { nombre: string; apellido: string; estado: string | null } | null; cursos: { anio_cursada: number; division: string } | null }
    const inscriptos = ((insc.data ?? []) as unknown as Insc[]).filter((i) => i.alumnos && !["pase", "abandono", "egresado", "baja"].includes(i.alumnos.estado ?? ""))
    const cursoDe = (i: Insc) => (i.cursos ? (i.cursos.division === "Única" ? `${i.cursos.anio_cursada}°` : `${i.cursos.anio_cursada}°${i.cursos.division}`) : null)
    const delCurso = new Set(alumnos.map((a) => a.id))
    const quitados = alumnos.filter((a) => estados.get(a.id) === "no_cursa")
    const extras = inscriptos.filter((i) => !delCurso.has(i.alumno_id) && ["recursada", "cursando"].includes(estados.get(i.alumno_id) ?? ""))
    const lista = [
      ...alumnos.filter((a) => estados.get(a.id) !== "no_cursa").map((a) => ({ id: a.id, nombre: a.nombre, apellido: a.apellido, curso: null as string | null })),
      ...extras.map((i) => ({ id: i.alumno_id, nombre: i.alumnos!.nombre, apellido: i.alumnos!.apellido, curso: cursoDe(i) })),
    ]
    const enLista = new Set(lista.map((a) => a.id))
    const candidatos = inscriptos.filter((i) => !enLista.has(i.alumno_id))
      .map((i) => ({ id: i.alumno_id, etiqueta: `${i.alumnos!.apellido}, ${i.alumnos!.nombre} (${cursoDe(i) ?? "—"})` }))
      .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es"))
    const ids = lista.map((a) => a.id)
    const [cal, inte, ava, alu, mens, dia] = await Promise.all([
      sb.from("calificaciones").select("alumno_id, periodo_id, nota").eq("curso_id", cursoId).eq("materia_id", materiaId),
      sb.from("intensificaciones").select("alumno_id, instancia, nota, resultado").eq("ciclo_lectivo_id", ciclo.id).eq("materia_id", materiaId),
      sb.from("notas_avance").select("alumno_id, instancia, valoracion, observaciones").eq("curso_id", cursoId).eq("materia_id", materiaId),
      ids.length ? sb.from("alumnos").select("id, condicion_academica").in("id", ids) : Promise.resolve({ data: [] }),
      ids.length ? sb.from("inasistencias_mensuales").select("alumno_id, mes, faltas").eq("ciclo_lectivo_id", ciclo.id).in("alumno_id", ids) : Promise.resolve({ data: [] }),
      ids.length ? sb.from("asistencia").select("alumno_id, fecha").in("alumno_id", ids).eq("ciclo_lectivo_id", ciclo.id).eq("presente", false) : Promise.resolve({ data: [] }),
    ])
    // Inasistencias por cuatrimestre: un mes va al cuatrimestre que contiene su día 1
    // (julio → 1°). Si el mes tiene planilla mensual vale esa; si no, se cuentan las
    // ausencias de la toma de lista diaria.
    const periodoDeFecha = (f: string) => periodos.find((p) => p.fecha_inicio && p.fecha_fin && p.fecha_inicio <= f && f <= p.fecha_fin)?.id
    const mesesConPlanilla = new Set<string>()
    const faltas: Record<string, number> = {}
    for (const m of (mens.data ?? []) as { alumno_id: string; mes: number; faltas: number }[]) {
      const pid = periodoDeFecha(`${ciclo.anio}-${String(m.mes).padStart(2, "0")}-01`); if (!pid) continue
      mesesConPlanilla.add(`${m.alumno_id}__${m.mes}`)
      faltas[`${m.alumno_id}__${pid}`] = (faltas[`${m.alumno_id}__${pid}`] ?? 0) + Number(m.faltas)
    }
    for (const d of (dia.data ?? []) as { alumno_id: string; fecha: string }[]) {
      if (mesesConPlanilla.has(`${d.alumno_id}__${Number(d.fecha.slice(5, 7))}`)) continue
      const pid = periodoDeFecha(d.fecha); if (!pid) continue
      faltas[`${d.alumno_id}__${pid}`] = (faltas[`${d.alumno_id}__${pid}`] ?? 0) + 1
    }
    // Recursa: marcado por materia (estado "recursada"), o repite el año completo
    const recursa: Record<string, boolean> = {}
    for (const a of (alu.data ?? []) as { id: string; condicion_academica: string | null }[]) {
      const e = estados.get(a.id)
      recursa[a.id] = e === "recursada" || (e !== "cursando" && a.condicion_academica === "recursante")
    }
    planilla = {
      notas: Object.fromEntries(((cal.data ?? []) as { alumno_id: string; periodo_id: string; nota: number | null }[]).map((c) => [`${c.alumno_id}__${c.periodo_id}`, c.nota])),
      intensif: Object.fromEntries(((inte.data ?? []) as { alumno_id: string; instancia: string; nota: number | null; resultado: string | null }[]).map((c) => [`${c.alumno_id}__${c.instancia}`, c.nota ?? (c.resultado === "ausente" ? "ausente" as const : null)])),
      avances: Object.fromEntries(((ava.data ?? []) as { alumno_id: string; instancia: string; valoracion: string | null; observaciones: string | null }[]).map((c) => [`${c.alumno_id}__${c.instancia}`, { valoracion: c.valoracion, observaciones: c.observaciones }])),
      faltas, recursa, lista, quitados: quitados.map((a) => ({ id: a.id, nombre: a.nombre, apellido: a.apellido })), candidatos,
    }
  }

  // Boletín data
  const calificacionesAlumno = alumnoId && cursoId && tab === "boletin"
    ? await getCalificacionesAlumno(alumnoId, ciclo.id, cursoId).catch(() => [])
    : []

  // Alertas data
  const todasCalificaciones = cursoId && tab === "alertas"
    ? await getTodasCalificacionesCurso(cursoId, ciclo.id).catch(() => [])
    : []

  // Alertas: per-student summary
  type AlertaAlumno = {
    alumno: { id: string; nombre: string; apellido: string }
    desaprobadas: number
    sinNota: number
    promedio: number | null
  }
  const alertas: AlertaAlumno[] = alumnos.map((a) => {
    const notasAlumno = materias.map((m) => {
      const ns = todasCalificaciones.filter(c => c.alumno_id === a.id && c.materia_id === m.id).map(c => c.nota).filter((n): n is number => n != null)
      if (ns.length === 0) return null
      return ns.reduce((s, n) => s + n, 0) / ns.length
    })
    const conNota = notasAlumno.filter((n): n is number => n != null)
    const desaprobadas = conNota.filter((n) => n < 7).length
    const sinNota = notasAlumno.filter((n) => n == null).length
    const promedio = conNota.length > 0 ? conNota.reduce((s, n) => s + n, 0) / conNota.length : null
    return { alumno: a, desaprobadas, sinNota, promedio }
  }).sort((a, b) => b.desaprobadas - a.desaprobadas || (a.promedio ?? 0) - (b.promedio ?? 0))

  const buildTabUrl = (t: string) => {
    const p = new URLSearchParams()
    if (cursoId) p.set("cursoId", cursoId)
    p.set("tab", t)
    if (t === "grilla" && periodoId) p.set("periodoId", periodoId)
    if (t === "boletin" && alumnoId) p.set("alumnoId", alumnoId)
    return `/calificaciones?${p.toString()}`
  }

  return (
    <>
      <Topbar
        titulo="Calificaciones"
        subtitulo={`Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      {!scope && activeRole.rol !== "preceptora" && <SubNav grupo="notas" activo="/calificaciones" />}

      <main className="p-3 sm:p-6 space-y-5">
        {/* Docente: sus materias, cada una abre su planilla */}
        {scope && misMaterias.length > 0 && (
          <nav aria-label="Mis materias" className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <span className="mr-1 shrink-0 text-sm font-semibold text-foreground">Mis materias:</span>
            {misMaterias.map((x) => {
              const on = x.cursoId === cursoId && x.materiaId === materiaId
              return (
                <Link key={`${x.cursoId}-${x.materiaId}`} href={`/calificaciones?cursoId=${x.cursoId}&materiaId=${x.materiaId}`} aria-current={on ? "page" : undefined}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold leading-9 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50"}`}>
                  {x.label}
                </Link>
              )
            })}
          </nav>
        )}
        {scope && misMaterias.length === 0 && (
          <p className="rounded-xl border border-warning/40 bg-warning-muted px-4 py-3 text-sm text-warning">
            No tenés materias asignadas este ciclo. Pedile a dirección que te las asigne en Configuración → Asignaciones docentes.
          </p>
        )}

        {/* Top bar: curso selector + tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!scope && <CursoSelector cursos={cursos} currentCursoId={cursoId} tab={tab} />}

          {cursoId && !scope && (
            <div className="flex gap-1 bg-muted rounded-lg p-0.5">
              {[
                { key: "grilla", label: "Grilla" },
                { key: "boletin", label: "Boletín" },
                { key: "alertas", label: "Alertas" },
              ].map(({ key, label }) => (
                <Link
                  key={key}
                  href={buildTabUrl(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    tab === key
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          )}
        </div>

        {!cursoId ? (
          <CursosResumen cursos={cursos} resumen={resumenCursos} periodos={periodos} periodoId={periodoResumen} />
        ) : tab === "boletin" ? (
          /* ── Boletín ── */
          <BoletinAlumno
            alumnos={alumnos}
            materias={materias}
            periodos={periodos}
            calificaciones={calificacionesAlumno}
            alumnoIdActual={alumnoId}
            cursoId={cursoId}
          />
        ) : tab === "alertas" ? (
          /* ── Alertas ── */
          <div className="space-y-4">
            <div className="flex gap-3 flex-wrap">
              {[
                { label: "alumnos", value: alumnos.length },
                { label: "con desaprobadas", value: alertas.filter((a) => a.desaprobadas > 0).length, color: "text-danger" },
                { label: "sin ninguna nota", value: alertas.filter((a) => a.sinNota === materias.length && materias.length > 0).length, color: "text-muted-foreground" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-card border border-border rounded-lg px-4 py-2">
                  <span className={`text-xl font-mono font-semibold ${color ?? "text-foreground"}`}>{value}</span>
                  <span className="text-xs text-muted-foreground ml-2">{label}</span>
                </div>
              ))}
            </div>

            {alertas.filter((a) => a.desaprobadas > 0 || a.sinNota === materias.length).length === 0 ? (
              <div className="py-12 text-center bg-card rounded-lg border border-border">
                <p className="text-sm text-primary font-medium">Sin alertas — todos los alumnos tienen promedio aprobado</p>
              </div>
            ) : (
              <div className="bg-card rounded-lg border border-border divide-y divide-border">
                {alertas.filter((a) => a.desaprobadas > 0 || (a.sinNota === materias.length && materias.length > 0)).map(({ alumno, desaprobadas, sinNota, promedio }) => (
                  <div key={alumno.id} className="flex items-center justify-between px-4 py-3 hover:bg-background">
                    <div>
                      <p className="text-sm font-medium text-foreground"><AlumnoLink id={alumno.id} apellido={alumno.apellido} nombre={alumno.nombre} /></p>
                      {sinNota === materias.length && materias.length > 0 ? (
                        <p className="text-xs text-muted-foreground">Sin notas registradas</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {desaprobadas} materia{desaprobadas !== 1 ? "s" : ""} desaprobada{desaprobadas !== 1 ? "s" : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {promedio != null && (
                        <span className={`text-sm font-mono font-semibold px-2 py-0.5 rounded ${
                          promedio >= 7 ? "bg-success-muted text-success"
                          : promedio >= 5 ? "bg-warning-muted text-warning"
                          : "bg-danger-muted text-danger"
                        }`}>
                          {promedio.toFixed(1)}
                        </span>
                      )}
                      {desaprobadas > 0 && (
                        <span className="text-xs bg-danger-muted text-danger px-2 py-0.5 rounded font-semibold">
                          {desaprobadas} ✗
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ── Grilla ── */
          <div className="space-y-4">
            {/* Period selector row (la planilla de una materia ya muestra los dos cuatrimestres) */}
            {!materiaId && <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {periodos.length > 0 ? (
                  <PeriodoSelector periodos={periodos} currentPeriodoId={periodoId} cursoId={cursoId} />
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">Sin períodos configurados</span>
                    <CrearPeriodosDefaultButton cicloId={ciclo.id} cicloAnio={ciclo.anio} />
                  </div>
                )}
              </div>
              {sinRestriccion && <NuevoPeriodoDialog cicloId={ciclo.id} />}
            </div>}
            {!scope && materias.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <FiltroSelect param="materiaId" label="Materia" opciones={[...(modoPlanilla ? [] : [{ value: "", label: "Todas (grilla)" }]), ...materias.map((m) => ({ value: m.id, label: m.nombre }))]} />
                {puedeEditar && cursoActual && <OrdenMateriasDialog anio={cursoActual.anio_cursada} materias={materias.map((m) => ({ id: m.id, nombre: m.nombre }))} />}
                {!materiaId && <span className="text-xs text-muted-foreground">Elegí una materia para ver sus dos cuatrimestres y la intensificación.</span>}
              </div>
            )}

            {!periodoId && periodos.length > 0 ? (
              <div className="py-12 text-center bg-card rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Seleccioná un período para ver las calificaciones.</p>
              </div>
            ) : periodos.length > 0 && periodoId ? (
              <>
                {!materiaId && <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{alumnos.length} alumno{alumnos.length !== 1 ? "s" : ""}</span>
                  <span>·</span>
                  <span>{materiasGrilla.length === 1 ? materiasGrilla[0].nombre : `${materiasGrilla.length} materias`}</span>
                  {!puedeEditar && <span className="text-muted-foreground italic">— solo lectura</span>}
                </div>}
                {cerradoPorDireccion && !materiaId && (
                  <div className="flex items-center gap-2 text-xs bg-warning-muted text-warning border border-warning/30 rounded-lg px-3 py-2">
                    🔒 La carga de este cuatrimestre está <b>cerrada por dirección</b>. Podés ver las notas pero no editarlas.
                  </div>
                )}
                {planilla && materiaId ? (
                  <MateriaPlanilla
                    key={`${cursoId}_${materiaId}`}
                    alumnos={planilla.lista}
                    quitados={planilla.quitados}
                    candidatos={planilla.candidatos}
                    puedeGestionarLista={["preceptora", "directora", "director_provincial", "inspector", "equipo_orientacion", "jefe_area", "administrativo"].includes(activeRole.rol)}
                    periodos={periodos.slice(0, 2).map((p, i) => {
                      const instancia = i === 0 ? "1er_avance" : "2do_avance"
                      return {
                        id: p.id, nombre: p.nombre, instanciaAvance: instancia,
                        editable: puedeEditar && (sinRestriccion || (ventanas[ventanaKey("cuatrimestre", p.id)] ?? false)),
                        avanceEditable: puedeEditar && (sinRestriccion || (ventanas[ventanaKey("avance", instancia)] ?? false)),
                      }
                    })}
                    notasIniciales={planilla.notas}
                    intensifIniciales={planilla.intensif}
                    avancesIniciales={planilla.avances}
                    faltas={planilla.faltas}
                    recursaInicial={planilla.recursa}
                    cursoId={cursoId}
                    cicloId={ciclo.id}
                    materiaId={materiaId}
                    puedeEditar={puedeEditar}
                  />
                ) : (
                  <CalificacionesGrid
                    key={`${cursoId}_${periodoId}`}
                    alumnos={alumnos}
                    materias={materiasGrilla}
                    calificacionesIniciales={calificacionesCurso}
                    cursoId={cursoId}
                    cicloId={ciclo.id}
                    periodoId={periodoId}
                    puedeEditar={puedeEditarGrilla}
                    previas={previas}
                    previaLabel={periodoAnterior ? `${periodoAnterior.numero}°C` : undefined}
                  />
                )}
              </>
            ) : null}
          </div>
        )}
      </main>
    </>
  )
}
