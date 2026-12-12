import { redirect } from "next/navigation"
import NextLink from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getAlertasPedagogicas, type FactorAlerta, type NivelRiesgo } from "@/lib/queries/alertas"
import { Topbar } from "@/components/shell/topbar"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { AlertasFiltros } from "@/components/alertas/filtros"
import { ChevronRight, HandHeart } from "lucide-react"
import { SeguimientoTabs } from "@/components/estudiantes/piezas"
import { SemaforoRiesgo } from "@/components/alumnos/nomina-paneles"

function FactorChip({ f }: { f: FactorAlerta }) {
  const cls = f.grave
    ? "bg-danger-muted text-danger border-danger/30"
    : "bg-warning-muted text-warning border-warning/30"
  return <span className={`text-label px-2 py-0.5 rounded border ${cls}`}>{f.texto}</span>
}

const NIVEL_STYLE: Record<NivelRiesgo, { border: string; badge: string; label: string }> = {
  alto:  { border: "border-l-danger", badge: "bg-danger-muted text-danger", label: "Crítico" },
  medio: { border: "border-l-warning", badge: "bg-warning-muted text-warning", label: "En observación" },
}

export default async function AlertasPage({
  searchParams,
}: {
  searchParams: Promise<{ cursoId?: string; nivel?: string; busqueda?: string }>
}) {
  const session = (await requireVer("alertas")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  if (!ciclo) {
    return (
      <>
        <Topbar titulo="Seguimiento" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6"><CicloSinDatos /></main>
      </>
    )
  }

  const { cursoId, nivel, busqueda } = await searchParams
  const nivelValido = nivel === "alto" || nivel === "medio" ? (nivel as NivelRiesgo) : undefined

  const [cursos, data] = await Promise.all([
    getCursos(escuelaId, ciclo.id).catch(() => []),
    getAlertasPedagogicas(escuelaId, ciclo.id, {
      cursoId: cursoId || undefined,
      nivel: nivelValido,
      busqueda: busqueda || undefined,
    }).catch(() => null),
  ])

  if (!data) {
    return (
      <>
        <Topbar titulo="Seguimiento" subtitulo={`Ciclo ${ciclo.anio}`} rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
        <main className="p-3 sm:p-6">
          <div className="py-16 text-center bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">No se pudieron cargar las alertas.</p>
          </div>
        </main>
      </>
    )
  }

  const { alumnos, alto, medio, sinAlerta } = data
  const hayFiltro = Boolean(cursoId || nivelValido || busqueda)

  return (
    <>
      <Topbar
        titulo="Seguimiento"
        subtitulo={`Estudiantes · Ciclo ${ciclo.anio}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="mx-auto max-w-[1280px] space-y-5 p-3 sm:p-6">
        <SeguimientoTabs activo="alertas" counts={{ alertas: alto + medio }} />

        <p className="text-sm text-muted-foreground">Quiénes necesitan una intervención y por qué. Tocá un color para filtrar.</p>

        {/* Semáforo (global del ciclo) */}
        <SemaforoRiesgo rojo={alto} amarillo={medio} verde={sinAlerta}
          hrefs={{ rojo: nivelValido === "alto" ? "/alertas" : "/alertas?nivel=alto", amarillo: nivelValido === "medio" ? "/alertas" : "/alertas?nivel=medio", verde: "/alumnos?riesgo=ok" }} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            {hayFiltro ? `Resultado (${alumnos.length})` : `Estudiantes con alertas (${alumnos.length})`}
          </h2>
          <AlertasFiltros cursos={cursos} cursoId={cursoId} nivel={nivel} busqueda={busqueda} />
        </div>

        {alumnos.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card py-12 text-center">
            <p className="text-sm font-medium text-primary">
              {hayFiltro ? "Sin estudiantes para este filtro." : "No hay estudiantes en situación de riesgo."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {alumnos.map((a) => {
              const alto = a.nivel === "alto"
              return (
                <article key={a.alumno_id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 sm:gap-4 sm:p-4">
                  <span className={`w-1.5 self-stretch rounded-full ${alto ? "bg-danger" : "bg-warning"}`} aria-hidden="true" />
                  <NextLink href={`/alumnos/${a.alumno_id}`} className="flex min-w-0 flex-[1_1_220px] items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                      {a.apellido[0]}{a.nombre[0]}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-foreground">{a.apellido}<span className="font-normal">, {a.nombre}</span></span>
                      <span className="block text-xs text-muted-foreground">{a.curso_label} · <span className={alto ? "text-danger" : "text-warning"}>{NIVEL_STYLE[a.nivel].label}</span></span>
                    </span>
                  </NextLink>
                  <div className="flex flex-[1_1_240px] flex-wrap gap-1.5">
                    {a.factores.map((f, i) => <FactorChip key={i} f={f} />)}
                  </div>
                  <NextLink href={alto ? `/alumnos/${a.alumno_id}?tab=intervenciones&nueva=1` : `/alumnos/${a.alumno_id}`}
                    className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold ${alto ? "bg-danger text-white hover:opacity-90" : "border border-border bg-card text-foreground hover:bg-muted"}`}>
                    {alto ? <><HandHeart className="size-4" /> Intervenir</> : <>Ver ficha <ChevronRight className="size-4" /></>}
                  </NextLink>
                </article>
              )
            })}
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-4 text-[13px] leading-relaxed text-muted-foreground">
          <b className="text-foreground">Cómo se calcula.</b>{" "}
          <b className="text-danger">Crítico</b>: faltas por encima del umbral, o dos señales graves juntas (recursa, 3+ desaprobadas, valoración discontinua, 4+ en proceso).{" "}
          <b className="text-warning">En observación</b>: una señal grave, desaprobadas, materias adeudadas, en proceso o faltas en aumento.
          Desaprobada = promedio de calificaciones &lt; 7; las trayectorias salen de las notas de avance.
        </div>
      </main>
    </>
  )
}
