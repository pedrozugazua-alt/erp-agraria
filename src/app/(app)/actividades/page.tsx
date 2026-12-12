import { redirect } from "next/navigation"
import Link from "next/link"
import { Suspense } from "react"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getCicloActivo, getActividades, getMaterias } from "@/lib/queries/academico"
import { getEntornos } from "@/lib/queries/entornos"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { NuevaActividadDialog } from "@/components/academico/nueva-actividad-dialog"
import { EntornoTipoBadge } from "@/components/entornos/entorno-tipo-badge"
import { CalendarioActividades } from "@/components/actividades/calendario-actividades"
import { FiltrosActividades } from "@/components/actividades/filtros-actividades"
import { Badge } from "@/components/ui/badge"
import type { EntornoTipo } from "@/types/database"

const TIPO_COLOR: Record<string, string> = {
  práctica:   "bg-success-muted text-success",
  evaluación: "bg-warning-muted text-warning",
  salida:     "bg-info-muted text-info",
  tarea:      "bg-muted text-foreground",
}

const PUEDE_CREAR = ["directora", "jefe_area", "maestro_seccion", "docente", "director_provincial", "inspector"]

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

export default async function ActividadesPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string
    mes?: string
    tipo?: string
    entornoId?: string
    materiaId?: string
    creadoPor?: string
  }>
}) {
  const g = await requireVer("actividades")
  const session = g.session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  const { view = "lista", mes, tipo, entornoId, materiaId, creadoPor } = await searchParams

  // Resolve current month
  const now = new Date()
  const currentMes = mes ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [yearStr, monthStr] = currentMes.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)

  // Date range for calendar view
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const fechaInicio = `${currentMes}-01`
  const fechaFin = `${currentMes}-${String(lastDayOfMonth).padStart(2, "0")}`

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)

  const [actividades, entornos, materias] = await Promise.all([
    getActividades(escuelaId, {
      ...(view === "calendario" ? { fechaInicio, fechaFin } : { cicloId: ciclo?.id }),
      tipo: tipo || undefined,
      entornoId: entornoId || undefined,
      materiaId: materiaId || undefined,
      creadoPor: creadoPor || undefined,
      limit: 200,
    }).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getMaterias(escuelaId).catch(() => []),
  ])

  const puedeCrear = editarModulo("actividades", g.rol, g.permisos, PUEDE_CREAR)

  // Distinct creators from current results (for filter dropdown)
  const creadoresMap = new Map<string, { id: string; nombre: string; apellido: string }>()
  for (const a of actividades) {
    if (a.creado_por && a.creado_por_profile) {
      creadoresMap.set(a.creado_por, {
        id: a.creado_por,
        nombre: a.creado_por_profile.nombre,
        apellido: a.creado_por_profile.apellido,
      })
    }
  }
  const creadores = [...creadoresMap.values()].sort((a, b) =>
    a.apellido.localeCompare(b.apellido)
  )

  // Agrupar por mes para vista lista
  type ActividadItem = (typeof actividades)[number]
  const porMes: Record<string, ActividadItem[]> = {}
  for (const a of actividades) {
    const d = new Date(a.fecha + "T00:00:00Z")
    const mesLabel = `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`
    if (!porMes[mesLabel]) porMes[mesLabel] = []
    porMes[mesLabel].push(a)
  }

  const entornosSimple = entornos.map((e) => ({ id: e.id, nombre: e.nombre }))
  const materiasSimple = materias.map((m) => ({ id: m.id, nombre: m.nombre }))

  return (
    <>
      <Topbar
        titulo="Actividades"
        subtitulo={ciclo ? `Ciclo ${ciclo.anio}` : undefined}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      >
        {puedeCrear && (
          <NuevaActividadDialog
            cicloId={ciclo?.id}
            entornos={entornosSimple}
            materias={materiasSimple}
          />
        )}
      </Topbar>
      <SubNav grupo="proyectos" activo="/actividades" />

      <main className="p-3 sm:p-6 space-y-4">
        {/* Toggle lista / calendario */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 bg-muted rounded-lg p-0.5">
            {[
              { key: "lista", label: "Lista" },
              { key: "calendario", label: "Calendario" },
            ].map(({ key, label }) => (
              <Link
                key={key}
                href={`/actividades?view=${key}${key === "calendario" ? `&mes=${currentMes}` : ""}`}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  view === key
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          <span className="text-xs text-muted-foreground">
            {actividades.length} actividad{actividades.length !== 1 ? "es" : ""}
          </span>
        </div>

        {/* Filtros */}
        <Suspense>
          <FiltrosActividades
            entornos={entornosSimple}
            materias={materiasSimple}
            creadores={creadores}
            view={view}
            mes={currentMes}
          />
        </Suspense>

        {view === "calendario" ? (
          <CalendarioActividades actividades={actividades} mes={currentMes} />
        ) : actividades.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">📚</div>
            <h3 className="text-base font-semibold text-foreground mb-1">
              {tipo || entornoId || materiaId || creadoPor ? "Sin resultados para los filtros aplicados" : "Sin actividades registradas"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {puedeCrear && !tipo && !entornoId && !materiaId && !creadoPor
                ? "Registrá prácticas, evaluaciones, salidas o tareas."
                : "Probá cambiando los filtros."}
            </p>
          </div>
        ) : (
          Object.entries(porMes).map(([mesLabel, acts]) => (
            <div key={mesLabel} className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {mesLabel}
              </h3>
              <div className="space-y-2">
                {acts.map((a) => {
                  const entorno = a.entornos as { nombre: string; tipo: EntornoTipo } | null
                  const materia = a.materias as { nombre: string } | null
                  return (
                    <div
                      key={a.id}
                      className="bg-card border border-border rounded-lg px-4 py-3 flex items-start gap-4 hover:border-primary/30 transition-colors"
                    >
                      <div className="shrink-0 text-center w-10">
                        <p className="text-lg font-mono font-semibold text-primary leading-none">
                          {new Date(a.fecha + "T00:00:00Z").getUTCDate()}
                        </p>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          {MESES[new Date(a.fecha + "T00:00:00Z").getUTCMonth()].slice(0, 3)}
                        </p>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">{a.titulo}</span>
                          {a.tipo && (
                            <Badge className={`${TIPO_COLOR[a.tipo] ?? "bg-muted text-foreground"} border-0 text-xs font-normal capitalize`}>
                              {a.tipo}
                            </Badge>
                          )}
                          {materia && (
                            <Badge className="bg-muted text-foreground border-0 text-xs font-normal">
                              {materia.nombre}
                            </Badge>
                          )}
                        </div>
                        {a.descripcion && (
                          <p className="text-xs text-muted-foreground truncate">{a.descripcion}</p>
                        )}
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          {entorno && <EntornoTipoBadge tipo={entorno.tipo} />}
                          {a.fecha_fin && a.fecha_fin !== a.fecha && (
                            <span className="text-label text-muted-foreground">
                              hasta {new Date(a.fecha_fin + "T00:00:00Z").toLocaleDateString("es-AR")}
                            </span>
                          )}
                          {a.creado_por_profile && (
                            <span className="text-label text-muted-foreground">
                              {a.creado_por_profile.apellido}, {a.creado_por_profile.nombre}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </main>
    </>
  )
}
