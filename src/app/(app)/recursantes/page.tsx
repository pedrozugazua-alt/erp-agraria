import { redirect } from "next/navigation"
import NextLink from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getRecursantes, type MateriaEstadoChip } from "@/lib/queries/recursantes"
import { Topbar } from "@/components/shell/topbar"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { RecursantesFiltros } from "@/components/recursantes/filtros"
import { RefreshCw, BookX, Users, ChevronRight } from "lucide-react"
import { SeguimientoTabs } from "@/components/estudiantes/piezas"

const ESTADO_LABEL: Record<string, string> = {
  recursada: "Recursa",
  previa: "Previa",
  pendiente: "Pendiente",
  desaprobada: "Desaprobada",
}

function MateriaChip({ chip }: { chip: MateriaEstadoChip }) {
  const esRecursada = chip.estado === "recursada"
  const cls = esRecursada
    ? "bg-danger-muted text-danger border-danger/30"
    : "bg-warning-muted text-warning border-warning/30"
  return (
    <span className={`inline-flex items-center gap-1 text-label px-2 py-0.5 rounded border ${cls}`}>
      {chip.nombre}
      <span className="opacity-60">· {ESTADO_LABEL[chip.estado] ?? chip.estado}</span>
    </span>
  )
}

export default async function RecursantesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursoId?: string; busqueda?: string }>
}) {
  const session = (await requireVer("recursantes")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Recursantes" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const { cursoId, busqueda } = await searchParams

  const [cursos, data] = await Promise.all([
    getCursos(escuelaId, ciclo.id).catch(() => []),
    getRecursantes(escuelaId, ciclo.id, { cursoId: cursoId || undefined, busqueda: busqueda || undefined }).catch(() => null),
  ])

  if (!data) {
    return (
      <>
        <Topbar titulo="Recursantes" subtitulo={`Ciclo ${ciclo.anio}`} rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6">
          <div className="py-16 text-center bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">No se pudieron cargar los datos de recursantes.</p>
          </div>
        </main>
      </>
    )
  }

  const { recursantes, totalRecursantes, totalAnioCompleto, totalMateriasRecursadas, materiasMasRecursadas, porCurso } = data
  const hayFiltro = Boolean(cursoId || busqueda)

  return (
    <>
      <Topbar
        titulo="Seguimiento"
        subtitulo={`Recursantes · Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="mx-auto max-w-[1280px] p-3 sm:p-6 space-y-6">
        <SeguimientoTabs activo="recursantes" counts={{ recursantes: totalRecursantes }} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Alumnos recursantes</h2>
            <p className="text-sm text-muted-foreground mt-0.5">Materias en estado «recursada» + alumnos que repiten el año (condición «Recursante» en el legajo).</p>
          </div>
          <RecursantesFiltros cursos={cursos} cursoId={cursoId} busqueda={busqueda} />
        </div>

        {/* Stats (globales del ciclo, no afectadas por los filtros) */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-lg border border-danger/30 bg-danger-muted p-4 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs text-muted-foreground">Recursantes</p>
              <div className="w-8 h-8 rounded-lg bg-danger-muted flex items-center justify-center"><RefreshCw className="w-4 h-4 text-danger" /></div>
            </div>
            <p className="text-2xl font-semibold font-mono text-danger">{totalRecursantes}</p>
            <p className="text-xs text-muted-foreground mt-1">{totalAnioCompleto} repiten el año · {totalRecursantes - totalAnioCompleto} por materias</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs text-muted-foreground">Materias en recursada</p>
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center"><BookX className="w-4 h-4 text-primary" /></div>
            </div>
            <p className="text-2xl font-semibold font-mono text-foreground">{totalMateriasRecursadas}</p>
            <p className="text-xs text-muted-foreground mt-1">suma de todas las recursadas</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <p className="text-xs text-muted-foreground">Cursos afectados</p>
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center"><Users className="w-4 h-4 text-primary" /></div>
            </div>
            <p className="text-2xl font-semibold font-mono text-foreground">{porCurso.length}</p>
            <p className="text-xs text-muted-foreground mt-1">con al menos un recursante</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Lista de recursantes */}
          <section className="lg:col-span-2">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              {hayFiltro ? `Resultado (${recursantes.length})` : `Listado (${recursantes.length})`}
            </h3>
            {recursantes.length === 0 ? (
              <div className="py-12 text-center bg-card rounded-lg border border-border">
                <p className="text-sm text-primary font-medium">
                  {hayFiltro ? "Sin recursantes para este filtro." : "No hay alumnos recursantes en el ciclo."}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recursantes.map((r) => (
                  <NextLink
                    key={r.alumno_id}
                    href={`/alumnos/${r.alumno_id}`}
                    className="block bg-card rounded-lg border border-border border-l-4 border-l-[#dc2626] p-3.5 shadow-sm hover:shadow-md hover:border-primary/40 transition-all"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{r.apellido}, {r.nombre}</p>
                        <p className="text-label text-muted-foreground">
                          {r.curso_label}{r.dni ? ` · DNI ${r.dni}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {r.anioCompleto && (
                          <span className="text-xs bg-danger text-white px-2 py-0.5 rounded font-semibold">Repite el año</span>
                        )}
                        {r.recursadas.length > 0 && (
                          <span className="text-xs bg-danger-muted text-danger px-2 py-0.5 rounded font-semibold">
                            {r.recursadas.length} materia{r.recursadas.length !== 1 ? "s" : ""}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-muted-foreground/50" />
                      </div>
                    </div>
                    {(r.recursadas.length > 0 || r.adeudadas.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {r.recursadas.map((m) => <MateriaChip key={`r-${m.materia_id}`} chip={m} />)}
                        {r.adeudadas.map((m) => <MateriaChip key={`a-${m.materia_id}`} chip={m} />)}
                      </div>
                    )}
                  </NextLink>
                ))}
              </div>
            )}
          </section>

          {/* Rankings */}
          <aside className="space-y-6">
            <section>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Materias más recursadas</h3>
              {materiasMasRecursadas.length === 0 ? (
                <div className="py-8 text-center bg-card rounded-lg border border-border"><p className="text-sm text-muted-foreground">Sin datos.</p></div>
              ) : (
                <div className="bg-card rounded-lg border border-border divide-y divide-border">
                  {materiasMasRecursadas.map((m) => (
                    <div key={m.materia_id} className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-sm text-foreground truncate pr-3">{m.nombre}</span>
                      <span className="text-sm font-mono font-semibold px-2 py-0.5 rounded bg-danger-muted text-danger shrink-0">{m.cantidad}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Recursantes por curso</h3>
              {porCurso.length === 0 ? (
                <div className="py-8 text-center bg-card rounded-lg border border-border"><p className="text-sm text-muted-foreground">Sin datos.</p></div>
              ) : (
                <div className="bg-card rounded-lg border border-border divide-y divide-border">
                  {porCurso.map((c) => (
                    <div key={c.label} className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-sm text-foreground">{c.label}</span>
                      <span className="text-sm font-mono font-semibold text-foreground">{c.cantidad}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </main>
    </>
  )
}
