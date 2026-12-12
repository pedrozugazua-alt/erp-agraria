import { redirect } from "next/navigation"
import NextLink from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getPanelAcademico } from "@/lib/queries/panel-academico"
import { Topbar } from "@/components/shell/topbar"
import { KpiStrip, KpiCell, AccesoCard } from "@/components/estudiantes/piezas"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { PanelFiltros } from "@/components/panel-academico/filtros"



/** Umbral de aprobación por curso -> tono. 70% ok, 50% atención, menos riesgo. */
function pctColor(pct: number) {
  if (pct >= 70) return { bar: "bg-success", text: "text-success" }
  if (pct >= 50) return { bar: "bg-warning", text: "text-warning" }
  return { bar: "bg-danger", text: "text-danger" }
}

export default async function PanelAcademicoPage({
  searchParams,
}: {
  searchParams: Promise<{ banda?: string; anio?: string; cursoId?: string; faltas?: string }>
}) {
  const session = (await requireVer("panel-academico")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Resumen académico" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const { banda, anio, cursoId, faltas } = await searchParams
  const faltasUmbral = [15, 20, 25].includes(Number(faltas)) ? Number(faltas) : 20

  const [cursos, data] = await Promise.all([
    getCursos(escuelaId, ciclo.id).catch(() => []),
    getPanelAcademico(escuelaId, ciclo.id, {
      faltasUmbral,
      banda: banda === "basico" || banda === "superior" ? banda : undefined,
      anio: anio ? Number(anio) : undefined,
      cursoId: cursoId || undefined,
    }).catch(() => null),
  ])

  if (!data) {
    return (
      <>
        <Topbar titulo="Resumen académico" subtitulo={`Ciclo ${ciclo.anio}`} rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6">
          <div className="py-16 text-center bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">No se pudieron cargar los datos académicos.</p>
          </div>
        </main>
      </>
    )
  }

  const { resumen, aprobacionPorCurso, materiasDesaprobadas, docentesDesaprobacion, trayectoriaPorCurso, materiasRiesgo } = data
  const hayAvances = resumen.sostenidas + resumen.enProceso + resumen.discontinuas > 0

  return (
    <>
      <Topbar
        titulo="Resumen académico"
        subtitulo={`Estudiantes · Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="mx-auto max-w-[1280px] p-3 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Estado académico del ciclo {ciclo.anio} en una mirada. Todo es clickeable.</p>
          <PanelFiltros cursos={cursos} banda={banda} anio={anio} cursoId={cursoId} faltas={faltasUmbral} />
        </div>

        {/* Indicadores principales */}
        <KpiStrip>
          <KpiCell label="Estudiantes" valor={resumen.totalAlumnos} sub="en el alcance elegido" href="/alumnos" />
          <KpiCell label="Necesitan intervención" valor={resumen.alertas} tono="riesgo" href="/alertas"
            sub={<span className="font-semibold text-primary">Ir a Seguimiento →</span>} />
          <KpiCell label="Inasistencias críticas" valor={resumen.inasistenciasCriticas} tono={resumen.inasistenciasCriticas ? "atencion" : "neutral"}
            sub={`más de ${faltasUmbral}% de ausencias`} href="/alumnos?riesgo=alto" />
          <KpiCell label="Sin materias adeudadas" valor={resumen.aprobados} tono="exito" sub={`${resumen.conPendientes} con pendientes`} />
        </KpiStrip>

        {/* Accesos */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <AccesoCard titulo="Tomar lista" valor="Hoy" sub="asistencia y comensales" href="/asistencia/lista" tono="primario" />
          <AccesoCard titulo="Recursantes" valor={resumen.recursantes} sub="repiten año o materias" href="/recursantes" />
          <AccesoCard titulo="Intensificación" valor={resumen.intensificacion ?? "—"} sub="estudiantes intensificando" href="/intensificacion" />
          <AccesoCard titulo="REEB" valor={resumen.reeb ?? "—"} sub="casos activos por materia" href="/reeb" />
        </div>

        {/* Trayectorias (notas de avance) */}
        {hayAvances && (
          <>
            <section>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">
                  Trayectorias por curso <span className="text-sm font-normal text-muted-foreground">(notas de avance)</span>
                </h3>
                <span className="flex gap-3 text-xs font-medium">
                  <span className="text-success">{resumen.sostenidas} TEA</span>
                  <span className="text-warning">{resumen.enProceso} TEP</span>
                  <NextLink href="/alertas" className="text-danger hover:underline">{resumen.discontinuas} TED</NextLink>
                </span>
              </div>
              <div className="divide-y divide-border rounded-2xl border border-border bg-card">
                {trayectoriaPorCurso.map((c) => {
                  const pS = Math.round((c.sostenida / c.total) * 100)
                  const pP = Math.round((c.en_proceso / c.total) * 100)
                  const pD = 100 - pS - pP
                  return (
                    <div key={c.curso_id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="text-sm font-medium text-foreground w-16 shrink-0">{c.label}</span>
                      <div className="flex-1 h-3 rounded-full overflow-hidden flex bg-muted">
                        <div className="bg-success" style={{ width: `${pS}%` }} title={`TEA · sostenida ${c.sostenida}`} />
                        <div className="bg-warning" style={{ width: `${pP}%` }} title={`TEP · en proceso ${c.en_proceso}`} />
                        <div className="bg-danger" style={{ width: `${pD}%` }} title={`TED · discontinua ${c.discontinua}`} />
                      </div>
                      <span className="text-label text-muted-foreground w-28 text-right hidden sm:block">
                        {pS}% / {pP}% / {pD}%
                      </span>
                    </div>
                  )
                })}
              </div>
              <p className="text-label text-muted-foreground mt-2">
                <span className="text-success">■</span> sostenida · <span className="text-warning">■</span> en proceso · <span className="text-danger">■</span> discontinua
              </p>
            </section>

            {materiasRiesgo.length > 0 && (
              <section>
                <h3 className="mb-3 text-base font-semibold text-foreground">Materias con más trayectorias en riesgo</h3>
                <RankingList
                  items={materiasRiesgo.map((m) => ({
                    id: m.materia_id, nombre: m.nombre, pct: m.pct,
                    detalle: `${m.discontinua} disc. · ${m.enRiesgo}/${m.total}`,
                  }))}
                />
              </section>
            )}
          </>
        )}

        {/* Aprobación por curso (solo si hay calificaciones numéricas) */}
        {aprobacionPorCurso.length > 0 && (
          <section>
            <h3 className="mb-3 text-base font-semibold text-foreground">
              Aprobación por curso <span className="text-muted-foreground normal-case font-normal">(nota ≥ 7)</span>
            </h3>
            <div className="divide-y divide-border rounded-2xl border border-border bg-card">
              {aprobacionPorCurso.map((c) => {
                const col = pctColor(c.pct)
                return (
                  <div key={c.curso_id} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="text-sm font-medium text-foreground w-20 shrink-0">{c.label}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
                      <div className={`h-full rounded-full ${col.bar}`} style={{ width: `${c.pct}%` }} />
                    </div>
                    <span className={`w-12 text-right text-sm font-semibold tabular ${col.text}`}>{c.pct}%</span>
                    <span className="text-label text-muted-foreground w-24 text-right hidden sm:block">{c.aprobadas}/{c.totalNotas} notas</span>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {(materiasDesaprobadas.length > 0 || docentesDesaprobacion.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {materiasDesaprobadas.length > 0 && (
              <section>
                <h3 className="mb-3 text-base font-semibold text-foreground">Materias con mayor desaprobación</h3>
                <RankingList items={materiasDesaprobadas.map((m) => ({ id: m.materia_id, nombre: m.nombre, pct: m.pct, detalle: `${m.desaprobadas}/${m.total} notas` }))} />
              </section>
            )}
            {docentesDesaprobacion.length > 0 && (
              <section>
                <h3 className="mb-3 text-base font-semibold text-foreground">Docentes con mayor desaprobación</h3>
                <RankingList items={docentesDesaprobacion.map((d) => ({ id: d.docente_id, nombre: d.nombre, pct: d.pct, detalle: `${d.desaprobadas}/${d.total} notas` }))} />
              </section>
            )}
          </div>
        )}

        <p className="text-label text-muted-foreground pt-2">
          Definiciones: «sin materias adeudadas» = alumnos sin estados pendiente/previa/desaprobada ni recursada
          registrados en el ciclo.
        </p>
      </main>
    </>
  )
}

function RankingList({ items }: { items: { id: string; nombre: string; pct: number; detalle: string }[] }) {
  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-card">
      {items.map((it) => (
        <div key={it.id} className="flex items-center justify-between px-4 py-2.5">
          <span className="text-sm text-foreground truncate pr-3">{it.nombre}</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-label text-muted-foreground hidden sm:block">{it.detalle}</span>
            <span className="text-sm font-mono font-semibold px-2 py-0.5 rounded bg-danger-muted text-danger">{it.pct}%</span>
          </div>
        </div>
      ))}
    </div>
  )
}
