import { notFound, redirect } from "next/navigation"
import { getCriterioAlertas } from "@/lib/queries/alertas"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getAlumnoById, getDocumentosAlumno } from "@/lib/queries/alumnos"
import { getEventosAlumno } from "@/lib/queries/alumno-eventos"
import { getMateriasEstadoAlumno, getInscripcionesAlumno } from "@/lib/queries/alumno-academico"
import { getCicloActivo, getDocentesEscuela, getMaterias, getCursos } from "@/lib/queries/academico"
import { cargaSinRestriccion, editarModulo } from "@/lib/permisos"
import type { AppRole } from "@/types/database"
import { getActas } from "@/lib/queries/actas"
import { getIntervencionesAlumno } from "@/lib/queries/intervenciones"
import { getAsistenciaAlumno, getAlertaAlumno, getCursoIdAlumno } from "@/lib/queries/alumno-resumen"
import { Topbar } from "@/components/shell/topbar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EditarAlumnoForm } from "@/components/academico/editar-alumno-form"
import { AlumnoMovimientos } from "@/components/academico/alumno-movimientos"
import { DocumentosAlumnoSection } from "@/components/academico/documentos-alumno-section"
import { AlumnoHero } from "@/components/academico/alumno-hero"
import { AlumnoAcademicoTab } from "@/components/academico/alumno-academico-tab"
import { AlumnoIntervenciones } from "@/components/academico/alumno-intervenciones"
import { AlumnoResumen, AlumnoAsistenciaTab, AlumnoActasTab, BajaBanner, intervencionHref } from "@/components/academico/alumno-resumen"
import { ROLES_INTERVIENEN, MOTIVOS_INTERVENCION } from "@/lib/intervenciones-config"
import { ChevronLeft, FileText, FilePlus, HandHeart } from "lucide-react"
import { fechaLocal, hoyISO } from "@/lib/utils"

const PUEDE_EDITAR = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"]
const PUEDE_ELIMINAR = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]
const TABS = ["resumen", "asistencia", "academico", "actas", "intervenciones", "datos", "documentos"]
const TRIGGER = "data-[state=active]:bg-card data-[state=active]:text-primary"

function Contador({ n, cls = "bg-success-muted text-success" }: { n: number; cls?: string }) {
  if (!n) return null
  return <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{n}</span>
}

export default async function AlumnoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string; nueva?: string; motivo?: string }>
}) {
  const { id } = await params
  const sp = await searchParams
  const tab = TABS.includes(sp.tab ?? "") ? sp.tab! : "resumen"

  const g = await requireVer("alumnos")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  const puedeEditar = editarModulo("alumnos", g.rol, g.permisos, PUEDE_EDITAR)
  const puedeEliminar = PUEDE_ELIMINAR.includes(activeRole.rol)
  const puedeIntervenir = ROLES_INTERVIENEN.includes(activeRole.rol)
  const hoy = hoyISO()
  const puedeCorregir = cargaSinRestriccion(activeRole.rol as AppRole)

  const cicloActivo = await getCicloActivo(escuelaId).catch(() => null)

  const [alumno, documentos, eventos, academico, inscripciones, actas, intervenciones, staff, asistencia, cursoId] = await Promise.all([
    getAlumnoById(id).catch(() => null),
    getDocumentosAlumno(id).catch(() => []),
    getEventosAlumno(id).catch(() => []),
    getMateriasEstadoAlumno(escuelaId, id, cicloActivo?.id).catch(() => ({ materias: [], periodos: [] })),
    getInscripcionesAlumno(id).catch(() => []),
    getActas(escuelaId, { alumnoId: id }).catch(() => []),
    getIntervencionesAlumno(id).catch(() => ({ items: [], tablaFaltante: false })),
    puedeIntervenir ? getDocentesEscuela(escuelaId).catch(() => []) : Promise.resolve([]),
    cicloActivo ? getAsistenciaAlumno(id, cicloActivo.id).catch(() => null) : Promise.resolve(null),
    cicloActivo ? getCursoIdAlumno(id, cicloActivo.id).catch(() => null) : Promise.resolve(null),
  ])
  const catalogo = puedeCorregir ? await getMaterias(escuelaId).catch(() => []) : []
  const criterioAlertas = await getCriterioAlertas(escuelaId)
  const cursosCiclo = cicloActivo && puedeEditar ? await getCursos(escuelaId, cicloActivo.id).catch(() => []) : []
  const { materias, periodos } = academico

  if (!alumno) notFound()

  const activo = !["pase", "abandono", "egresado"].includes(alumno.estado)
  const alerta = activo && cicloActivo && cursoId
    ? await getAlertaAlumno(escuelaId, cicloActivo.id, cursoId, id).catch(() => null)
    : null
  const eventoBaja = eventos.find((e) => e.tipo === "movimiento" && e.titulo.startsWith("Baja")) ?? null

  const inscripcion = alumno.inscripciones?.[0] ?? null
  const curso = inscripcion?.cursos ?? null
  const alumnoNombre = `${alumno.apellido}, ${alumno.nombre}`
  const motivoSugerido = MOTIVOS_INTERVENCION.some((m) => m.id === sp.motivo) ? sp.motivo! : null

  return (
    <>
      <Topbar
        titulo={alumnoNombre}
        subtitulo={curso ? `${curso.anio_cursada}° año — División ${curso.division}` : "Sin curso asignado"}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="mx-auto max-w-[1280px] p-3 sm:p-6 space-y-4">
        {/* Ruta + acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/alumnos"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors">
            <ChevronLeft className="size-4" />
            Nómina{curso ? ` · ${curso.anio_cursada}° ${curso.division === "Única" ? "" : curso.division}` : ""}
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link href={`/boletin/${alumno.id}`} target="_blank"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted">
              <FileText className="size-4" /> Boletín
            </Link>
            {puedeIntervenir && (
              <>
                <Link href={`/actas/nueva?alumnoId=${alumno.id}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted">
                  <FilePlus className="size-4" /> Nueva acta
                </Link>
                {activo && (
                  <Link href={intervencionHref(alumno.id, alerta)}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-semibold hover:opacity-90 ${alerta?.nivel === "alto" ? "bg-danger text-white" : "bg-primary text-primary-foreground"}`}>
                    <HandHeart className="size-4" /> Intervención institucional
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        {!activo && <BajaBanner estado={alumno.estado} evento={eventoBaja} />}

        {/* Hero legajo digital */}
        <AlumnoHero alumno={alumno} curso={curso} />

        <Tabs key={tab} defaultValue={tab}>
          <TabsList className="bg-muted border border-border">
            <TabsTrigger value="resumen" className={TRIGGER}>Resumen</TabsTrigger>
            <TabsTrigger value="asistencia" className={TRIGGER}>
              Asistencia<Contador n={asistencia?.faltas ?? 0} cls="bg-danger-muted text-danger" />
            </TabsTrigger>
            <TabsTrigger value="academico" className={TRIGGER}>Notas<Contador n={materias.length} /></TabsTrigger>
            <TabsTrigger value="actas" className={TRIGGER}>Actas<Contador n={actas.length} cls="bg-info-muted text-info" /></TabsTrigger>
            <TabsTrigger value="intervenciones" className={TRIGGER}>
              Intervenciones<Contador n={intervenciones.items.length} cls="bg-info-muted text-info" />
            </TabsTrigger>
            <TabsTrigger value="datos" className={TRIGGER}>Datos</TabsTrigger>
            <TabsTrigger value="documentos" className={TRIGGER}>Documentos<Contador n={documentos.length} /></TabsTrigger>
          </TabsList>

          <TabsContent value="resumen" className="mt-4">
            <AlumnoResumen alumnoId={alumno.id} activo={activo} asistencia={asistencia} alerta={alerta}
              nActas={actas.length} intervenciones={intervenciones.items} hoy={hoy} criterio={criterioAlertas} />
          </TabsContent>

          <TabsContent value="asistencia" className="mt-4">
            <AlumnoAsistenciaTab alumnoId={alumno.id} asistencia={asistencia} />
          </TabsContent>

          <TabsContent value="actas" className="mt-4">
            <AlumnoActasTab alumnoId={alumno.id} actas={actas} puedeCrear={puedeIntervenir} />
          </TabsContent>

          <TabsContent value="intervenciones" className="mt-4">
            <AlumnoIntervenciones alumnoId={alumno.id} alumnoNombre={alumnoNombre} cicloId={cicloActivo?.id ?? null}
              items={intervenciones.items} tablaFaltante={intervenciones.tablaFaltante}
              staff={staff.map((s) => ({ user_id: s.user_id, nombre: s.nombre, apellido: s.apellido, rol: s.rol }))}
              yo={session.user.id} hoy={hoy} puedeRegistrar={puedeIntervenir}
              abrirNueva={sp.nueva === "1"} sugerencia={motivoSugerido} />
          </TabsContent>


          {/* Tab académico */}
          <TabsContent value="academico" className="mt-4">
            <AlumnoAcademicoTab
              alumnoId={alumno.id}
              materias={materias}
              periodos={periodos}
              inscripciones={inscripciones}
              cicloActivo={cicloActivo}
              correccion={puedeCorregir && cicloActivo ? {
                cicloId: cicloActivo.id,
                anioCurso: curso?.anio_cursada ?? null,
                periodos,
                catalogo: catalogo.filter((m) => !m.es_global).map((m) => ({ id: m.id, nombre: m.nombre, anios: m.anios ?? [] })),
              } : null}
            />
          </TabsContent>

          {/* Tab datos */}
          <TabsContent value="datos" className="mt-4">
            {puedeEditar ? (
              <div className="space-y-4">
                <AlumnoMovimientos alumnoId={alumno.id} estado={alumno.estado} puedeEliminar={puedeEliminar}
                  cursos={cursosCiclo.map((c) => ({ id: c.id, label: `${c.anio_cursada}° ${c.division}` }))} cursoActualId={cursoId} />
                <EditarAlumnoForm alumno={alumno} />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Read-only view */}
                <div className="bg-card rounded-lg border border-border p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground">Datos personales</h3>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Apellido</dt><dd className="font-medium text-foreground">{alumno.apellido}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd className="font-medium text-foreground">{alumno.nombre}</dd></div>
                    {alumno.dni && <div><dt className="text-xs text-muted-foreground">DNI</dt><dd className="font-mono text-foreground">{alumno.dni}</dd></div>}
                    {alumno.legajo && <div><dt className="text-xs text-muted-foreground">Legajo</dt><dd className="font-mono text-foreground">{alumno.legajo}</dd></div>}
                    {alumno.fecha_nacimiento && (
                      <div><dt className="text-xs text-muted-foreground">Nacimiento</dt>
                        <dd className="text-foreground">{fechaLocal(alumno.fecha_nacimiento).toLocaleDateString("es-AR")}</dd>
                      </div>
                    )}
                  </dl>
                  {alumno.observaciones && (
                    <p className="text-xs text-muted-foreground bg-background rounded px-3 py-2 mt-2">{alumno.observaciones}</p>
                  )}
                </div>

                {(alumno.tutor_nombre || alumno.tutor_telefono) && (
                  <div className="bg-card rounded-lg border border-border p-4 space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">Contacto del tutor</h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                      {alumno.tutor_nombre && <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd className="font-medium text-foreground">{alumno.tutor_nombre}</dd></div>}
                      {alumno.tutor_vinculo && <div><dt className="text-xs text-muted-foreground">Vínculo</dt><dd className="capitalize text-foreground">{alumno.tutor_vinculo}</dd></div>}
                      {alumno.tutor_telefono && <div><dt className="text-xs text-muted-foreground">Teléfono</dt><dd className="font-mono text-foreground">{alumno.tutor_telefono}</dd></div>}
                      {alumno.tutor_email && <div><dt className="text-xs text-muted-foreground">Email</dt><dd className="text-foreground">{alumno.tutor_email}</dd></div>}
                    </dl>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* Tab documentos */}
          <TabsContent value="documentos" className="mt-4">
            {puedeEditar ? (
              <DocumentosAlumnoSection alumnoId={alumno.id} documentos={documentos} />
            ) : (
              documentos.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">Sin documentos cargados.</p>
              ) : (
                <div className="bg-card rounded-lg border border-border divide-y divide-border">
                  {documentos.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between px-4 py-3">
                      <p className="text-sm font-medium text-foreground">{doc.nombre_archivo}</p>
                      {doc.signed_url && (
                        <a href={doc.signed_url} target="_blank" rel="noreferrer"
                          className="text-xs text-primary hover:underline">Descargar</a>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}
          </TabsContent>
        </Tabs>
      </main>
    </>
  )
}
