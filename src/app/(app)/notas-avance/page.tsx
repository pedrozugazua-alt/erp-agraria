import { redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos, getMaterias, getScopeDocente, getMateriasDelCurso } from "@/lib/queries/academico"
import { ROLES_SCOPED_DOCENTE, cargaSinRestriccion, editarModulo, EDITAN_NOTAS_POR_DEFECTO } from "@/lib/permisos"
import { getVentanasCarga, ventanaKey } from "@/lib/queries/ventanas-carga"
import { getAlumnosDeCurso } from "@/lib/queries/asistencia"
import { getNotasAvanceCurso, getPlanillaCurso, getResumenAvances } from "@/lib/queries/notas-avance"
import { Topbar } from "@/components/shell/topbar"
import { OrdenMateriasDialog } from "@/components/academico/orden-materias-dialog"
import { SubNav } from "@/components/shell/sub-nav"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { NotasAvanceSelectors, PlanillaSelectors } from "@/components/notas-avance/selectors"
import { NotasAvanceGrid } from "@/components/notas-avance/grid"
import { PlanillaGrid } from "@/components/notas-avance/planilla"
import { INSTANCIAS_AVANCE } from "@/lib/notas-avance-config"
import { AvanceResumenCursos, AvanceResumenMaterias } from "@/components/notas-avance/avance-resumen"

const PUEDE_EDITAR = EDITAN_NOTAS_POR_DEFECTO

export default async function NotasAvancePage({
  searchParams,
}: {
  searchParams: Promise<{ cursoId?: string; materiaId?: string; instancia?: string; vista?: string }>
}) {
  const g = await requireVer("notas-avance")
  // El docente carga todo (valoraciones y notas) en la planilla de su materia
  if (g.rol === "docente" || g.rol === "preceptora") redirect("/calificaciones")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Notas de Avance" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <SubNav grupo="notas" activo="/notas-avance" />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const cicloId = ciclo.id

  const [cursosTodos, materiasTodas, ventanas] = await Promise.all([
    getCursos(escuelaId, cicloId).catch(() => []),
    getMaterias(escuelaId).catch(() => []),
    getVentanasCarga(escuelaId, cicloId).catch(() => ({} as Record<string, boolean>)),
  ])

  // Si el rol es docente, limitamos a sus cursos/materias asignados.
  const scope = ROLES_SCOPED_DOCENTE.includes(activeRole.rol)
    ? await getScopeDocente(escuelaId, cicloId, session.user.id).catch(() => null)
    : null
  const cursos = scope ? cursosTodos.filter((c) => scope.cursoIds.has(c.id)) : cursosTodos

  const { cursoId, materiaId, instancia, vista: vistaParam = "carga" } = await searchParams
  const puedeEditar = editarModulo("notas-avance", g.rol, g.permisos, PUEDE_EDITAR)
  const sinRestriccion = cargaSinRestriccion(activeRole.rol)
  const avanceAbierto = (inst: string) => sinRestriccion || (ventanas[ventanaKey("avance", inst)] ?? false)

  // La planilla completa (todas las materias del curso) es solo para directivos.
  // El docente scopeado solo carga lo suyo, así que nunca ve esa vista.
  const puedeVerPlanilla = !scope
  const vista = vistaParam === "planilla" && !puedeVerPlanilla ? "carga" : vistaParam

  const tabUrl = (v: string) => {
    const p = new URLSearchParams({ vista: v })
    if (cursoId) p.set("cursoId", cursoId)
    if (instancia) p.set("instancia", instancia)
    return `/notas-avance?${p.toString()}`
  }

  return (
    <>
      <Topbar
        titulo="Notas de Avance"
        subtitulo={`Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <SubNav grupo="notas" activo="/notas-avance" />

      <main className="p-3 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Valoración de trayectoria</h2>
            <p className="text-sm text-muted-foreground mt-0.5">Carga conceptual: sostenida / en proceso / discontinua.</p>
          </div>
          {puedeVerPlanilla && (
            <div className="flex gap-1 bg-muted rounded-lg p-0.5">
              {[{ k: "carga", l: "Carga rápida" }, { k: "planilla", l: "Planilla" }].map(({ k, l }) => (
                <Link key={k} href={tabUrl(k)} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${vista === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  {l}
                </Link>
              ))}
            </div>
          )}
        </div>

        {vista === "planilla"
          ? await renderPlanilla()
          : await renderCarga()}
      </main>
    </>
  )

  async function renderPlanilla() {
    const inst = INSTANCIAS_AVANCE.find((i) => i.id === instancia)?.id ?? "1er_avance"
    const cursoActual = cursos.find((c) => c.id === cursoId)
    if (!cursoId || !cursoActual) {
      return (
        <>
          <PlanillaSelectors cursos={cursos} cursoId={cursoId} instancia={inst} />
          <AvanceResumenCursos
            cursos={cursos}
            resumen={await getResumenAvances(cicloId, cursos.map((c) => c.id)).catch(() => ({}))}
            hrefCurso={(id) => `/notas-avance?vista=planilla&cursoId=${id}&instancia=${inst}`}
          />
        </>
      )
    }
    const [alumnos, data] = await Promise.all([
      getAlumnosDeCurso(cursoId, cicloId).catch(() => []),
      getPlanillaCurso(cursoId, cicloId, inst).catch(() => null),
    ])
    return (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <PlanillaSelectors cursos={cursos} cursoId={cursoId} instancia={inst} />
          <span className="text-xs text-muted-foreground">
            {cursoActual.anio_cursada}° {cursoActual.division} · {INSTANCIAS_AVANCE.find((i) => i.id === inst)?.label} · {alumnos.length} alumnos
          </span>
          <Link
            href={`/boletin/curso/${cursoId}`}
            target="_blank"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-primary border border-border rounded-lg px-3 py-1.5 hover:bg-muted transition-colors"
          >
            🧾 Imprimir boletines del curso
          </Link>
        </div>
        {puedeEditar && !avanceAbierto(inst) && (
          <div className="flex items-center gap-2 text-xs bg-warning-muted text-warning border border-warning/30 rounded-lg px-3 py-2">
            🔒 La carga de {INSTANCIAS_AVANCE.find((i) => i.id === inst)?.label} está <b>cerrada por dirección</b>. Podés ver la planilla pero no editarla.
          </div>
        )}
        {data
          ? <PlanillaGrid alumnos={alumnos} data={data} editable={puedeEditar && avanceAbierto(inst)} cursoId={cursoId} cicloId={cicloId} instancia={inst} />
          : <p className="text-sm text-muted-foreground">No se pudo cargar la planilla.</p>}
      </>
    )
  }

  async function renderCarga() {
    const cursoActual = cursos.find((c) => c.id === cursoId)
    const materiasDelScope = scope && cursoActual ? scope.materiasPorCurso.get(cursoActual.id) : null
    // Materias del curso: año + asignadas + con registros (ver getMateriasDelCurso).
    const materias = cursoActual
      ? (await getMateriasDelCurso(materiasTodas, cursoActual).catch(() => [])).filter((m) => !materiasDelScope || materiasDelScope.has(m.id))
      : []
    const materiaActual = materias.find((m) => m.id === materiaId)
    const instanciaValida = INSTANCIAS_AVANCE.find((i) => i.id === instancia)
    const listo = Boolean(cursoId && materiaActual && instanciaValida)
    const abierta = instanciaValida ? avanceAbierto(instanciaValida.id) : false
    const puedeEditarGrid = puedeEditar && abierta
    const cerradoPorDireccion = Boolean(puedeEditar && !abierta && instanciaValida)

    const [alumnos, notasIniciales] = listo
      ? await Promise.all([
          getAlumnosDeCurso(cursoId!, cicloId).catch(() => []),
          getNotasAvanceCurso(cursoId!, materiaId!, instancia!).catch(() => []),
        ])
      : [[], []]

    const resumen = listo
      ? {}
      : await getResumenAvances(cicloId, cursoActual ? [cursoActual.id] : cursos.map((c) => c.id)).catch(() => ({}))

    return (
      <>
        <div className="flex flex-wrap items-end gap-2">
          <NotasAvanceSelectors cursos={cursos} materias={materias} cursoId={cursoId} materiaId={materiaId} instancia={instancia} />
          {puedeEditar && cursoActual && materias.length > 1 && <OrdenMateriasDialog anio={cursoActual.anio_cursada} materias={materias.map((m) => ({ id: m.id, nombre: m.nombre }))} />}
        </div>
        {!listo ? (
          !cursoActual ? (
            <AvanceResumenCursos
              cursos={cursos}
              resumen={resumen}
              hrefCurso={(id) => `/notas-avance?vista=carga&cursoId=${id}`}
            />
          ) : (
            <AvanceResumenMaterias
              materias={materias}
              resumen={resumen[cursoActual.id]}
              hrefMateria={(mid, inst) => `/notas-avance?vista=carga&cursoId=${cursoActual.id}&materiaId=${mid}&instancia=${inst}`}
            />
          )
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{materiaActual!.nombre}</span>
              <span>·</span><span>{cursoActual!.anio_cursada}° {cursoActual!.division}</span>
              <span>·</span><span>{instanciaValida!.label}</span>
              <span>·</span><span>{alumnos.length} alumno{alumnos.length !== 1 ? "s" : ""}</span>
              {!puedeEditar && <span className="text-muted-foreground italic">— solo lectura</span>}
            </div>
            {cerradoPorDireccion && (
              <div className="flex items-center gap-2 text-xs bg-warning-muted text-warning border border-warning/30 rounded-lg px-3 py-2">
                🔒 La carga de <b>{instanciaValida!.label}</b> está <b>cerrada por dirección</b>. Podés ver las notas pero no editarlas.
              </div>
            )}
            <NotasAvanceGrid key={`${cursoId}_${materiaId}_${instancia}`} alumnos={alumnos} notasIniciales={notasIniciales} cursoId={cursoId!} cicloId={cicloId} materiaId={materiaId!} instancia={instancia!} puedeEditar={puedeEditarGrid} />
          </>
        )}
      </>
    )
  }
}
