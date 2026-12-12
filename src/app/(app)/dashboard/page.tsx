import { redirect } from "next/navigation"
import NextLink from "next/link"
import { getSession } from "@/lib/auth/actions"
import { getResumenGeneral, getDashboardResumenEntornos } from "@/lib/queries/reportes"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getEntornosDeUsuario } from "@/lib/queries/asignaciones-entornos"
import { getEntornosKpis } from "@/lib/queries/entornos"
import { getDashboardDirectivo } from "@/lib/queries/dashboard-directivo"
import { getAlertasPedagogicas } from "@/lib/queries/alertas"
import { getSeriesProduccion, type SerieProduccion } from "@/lib/queries/dashboard-graficos"
import { getPeriodos, getResumenCursosCalificaciones, type ResumenCursoCalif } from "@/lib/queries/calificaciones"
import { PanelDirectivo } from "@/components/dashboard/panel-directivo"
import { PanelExcepciones } from "@/components/dashboard/panel-excepciones"
import { InicioRol } from "@/components/dashboard/inicio-rol"
import { getPermisosRol } from "@/lib/queries/permisos"
import type { AppRole } from "@/types/database"
import { ColumnasDiarias } from "@/components/dashboard/graficos"
import { getSalidas } from "@/lib/queries/salidas"
import { Pagina, KpiStrip, KpiCell, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/components/ui/molde"
import { Topbar } from "@/components/shell/topbar"
import { construirExcepciones } from "@/lib/excepciones"
import { entornoVisual } from "@/lib/entorno-visual"
import { cn, hoyISO } from "@/lib/utils"
import { ArrowUpRight, ArrowDownRight, ChevronRight } from "lucide-react"

const ROLES_DASHBOARD_COMPLETO = ["directora", "director_provincial", "inspector", "jefe_area"]
const ROLES_SUPERVISION = ROLES_DASHBOARD_COMPLETO
const DIAS_SIN_PRODUCCION = 3
// Solo los entornos que producen todos los días alertan por "sin registrar":
// agricultura, huerta o industria pueden pasar semanas sin cargar y está bien.
const TIPOS_DIARIOS = ["tambo", "avicola_postura", "avicola_parrillero"]

// Series de color (validadas con el validador de dataviz en claro y oscuro)
const COLOR_LECHE = "[--serie:#3b82f6] dark:[--serie:#5585ec]"
const COLOR_HUEVOS = "[--serie:#d97706] dark:[--serie:#c97d08]"

/** Días desde una fecha YYYY-MM-DD (fuera del render: Date.now es impuro). */
function diasDesde(fecha: string | null): number | null {
  if (!fecha) return null
  return Math.round((Date.now() - new Date(fecha + "T12:00:00Z").getTime()) / 86_400_000)
}

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 })
const pesos = (n: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n)

function Delta({ serie }: { serie: SerieProduccion }) {
  if (!serie.mesAnterior) return <span className="text-xs text-muted-foreground">este mes</span>
  const pct = ((serie.mes - serie.mesAnterior) / serie.mesAnterior) * 100
  const sube = pct >= 0
  const Icon = sube ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[13px] font-bold", sube ? "text-success" : "text-danger")}>
      <Icon className="size-3.5" /> {Math.abs(pct).toFixed(0)}% <span className="font-medium text-muted-foreground">vs. mes anterior</span>
    </span>
  )
}

function Tarjeta({ titulo, sub, href, children, className }: { titulo: string; sub?: string; href?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold text-foreground">{titulo}</h2>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        {href && (
          <NextLink href={href} className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">
            Ver <ChevronRight className="size-3.5" />
          </NextLink>
        )}
      </div>
      {children}
    </section>
  )
}

export default async function DashboardPage() {
  const session = await getSession()
  if (!session || !session.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  const nombre = session.profile ? session.profile.nombre.split(" ")[0] : "Hola"

  // El tablero institucional (producción, caja, rendimiento) es solo para
  // dirección y jefaturas; el resto tiene su propio Inicio.
  if (!ROLES_DASHBOARD_COMPLETO.includes(activeRole.rol)) {
    const permisos = await getPermisosRol(escuelaId, activeRole.rol).catch(() => ({}))
    return (
      <>
        <Topbar titulo="Inicio" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"} />
        <InicioRol rol={activeRole.rol as AppRole} escuelaId={escuelaId} nombre={nombre} permisos={permisos} />
      </>
    )
  }

  const hoyLabel = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })
  const esSupervisor = ROLES_SUPERVISION.includes(activeRole.rol)

  const cicloActivo = await getCicloActivo(escuelaId).catch(() => null)
  const asignados = await getEntornosDeUsuario(session.user.id).catch((): string[] => [])

  const [resumen, entornoStatsRaw, kpis, series, cursos, periodos] = await Promise.all([
    getResumenGeneral(escuelaId).catch(() => ({ entornos: 0, alumnos: 0, movimientosMes: 0, actividades: 0, integraciones: 0, stockAlerta: 0 })),
    getDashboardResumenEntornos(escuelaId, cicloActivo?.id ?? null).catch(() => []),
    getEntornosKpis(escuelaId).catch(() => new Map()),
    getSeriesProduccion(escuelaId, asignados.length ? asignados : null).catch(() => null),
    cicloActivo ? getCursos(escuelaId, cicloActivo.id).catch(() => []) : Promise.resolve([]),
    cicloActivo ? getPeriodos(escuelaId, cicloActivo.id).catch(() => []) : Promise.resolve([]),
  ])

  // Scope por entornos asignados (vacío = todos). La actividad real sale de
  // getEntornosKpis (suma las planillas de cada módulo, no solo `movimientos`).
  const entornoStats = (asignados.length ? entornoStatsRaw.filter((e) => asignados.includes(e.entorno_id)) : entornoStatsRaw)
    .map((e) => {
      const k = kpis.get(e.entorno_id)
      const ultima = k?.ultima_actividad ?? e.ultima_actividad
      return { ...e, ultima_actividad: ultima, dias: diasDesde(ultima), semanas: (k?.semanas ?? []) as number[], movsMes: k?.movimientos_mes ?? 0 }
    })

  const [panelDir, alertasData] = esSupervisor && cicloActivo
    ? await Promise.all([
        getDashboardDirectivo(escuelaId, cicloActivo.id).catch(() => null),
        getAlertasPedagogicas(escuelaId, cicloActivo.id).catch(() => null),
      ])
    : [null, null]

  // Rendimiento por curso: el cuatrimestre con más notas cargadas.
  let rendimiento: { curso: string; r: ResumenCursoCalif }[] = []
  if (esSupervisor && cicloActivo && cursos.length) {
    let mejor = -1
    for (const p of periodos) {
      const m = await getResumenCursosCalificaciones(cicloActivo.id, p.id, cursos.map((c) => c.id)).catch(() => new Map<string, ResumenCursoCalif>())
      const n = [...m.values()].reduce((s, x) => s + x.notas, 0)
      if (n > mejor) {
        mejor = n
        rendimiento = cursos
          .map((c) => ({ curso: c.division === "Única" ? `${c.anio_cursada}°` : `${c.anio_cursada}° ${c.division}ª`, r: m.get(c.id)! }))
          .filter((x) => x.r?.promedio != null)
      }
    }
  }
  const promInst = (() => {
    const notas = rendimiento.reduce((s, x) => s + x.r.notas, 0)
    return notas ? rendimiento.reduce((s, x) => s + (x.r.promedio ?? 0) * x.r.notas, 0) / notas : null
  })()

  const entornosSinRegistrar = entornoStats
    .filter((e) => TIPOS_DIARIOS.includes(e.tipo))
    .filter((e) => e.dias == null || e.dias > DIAS_SIN_PRODUCCION)
    .map((e) => ({ entorno_id: e.entorno_id, nombre: e.nombre, ultima_actividad: e.ultima_actividad }))
  const riesgo = alertasData
    ? { alto: alertasData.alto, medio: alertasData.medio, top: alertasData.alumnos.slice(0, 12) }
    : { alto: 0, medio: 0, top: [] }

  // Sin tareas (sincronización de celos, etc.): esas viven en cada entorno.
  const excepciones = construirExcepciones({
    panel: panelDir,
    riesgo,
    entornosSinRegistrar,
    stockAlerta: resumen.stockAlerta,
    diasSinProduccion: DIAS_SIN_PRODUCCION,
  })

  const tamboId = entornoStats.find((e) => e.tipo === "tambo")?.entorno_id
  const gallineroId = entornoStats.find((e) => e.tipo === "avicola_postura")?.entorno_id
  const leche = series?.leche
  const huevos = series?.huevos

  // Vendido en el mes: salidas con precio de todos los entornos
  const inicioMes = hoyISO().slice(0, 7) + "-01"
  const salidasMes = await getSalidas(escuelaId, inicioMes, hoyISO()).catch(() => [])
  const ventasMes = salidasMes.filter((x) => x.es_venta)
  const vendidoMes = ventasMes.reduce((acc, x) => acc + x.monto, 0)

  const estadoEntorno = (e: { tipo: string; dias: number | null }) =>
    TIPOS_DIARIOS.includes(e.tipo) && (e.dias == null || e.dias > 1)
      ? { label: "Falta cargar", cls: "bg-warning-muted text-warning" }
      : e.dias != null && e.dias <= 1
        ? { label: "Al día", cls: "bg-success-muted text-success" }
        : { label: "Sin novedades", cls: "bg-muted text-muted-foreground" }
  const cuando = (d: number | null) => (d == null ? "sin registros" : d === 0 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`)
  const totalTray = alertasData ? alertasData.alto + alertasData.medio + alertasData.sinAlerta : 0
  const fechaTitulo = hoyLabel.charAt(0).toUpperCase() + hoyLabel.slice(1) + (cicloActivo ? ` · Ciclo ${cicloActivo.anio}` : "")
  const tramos = alertasData ? ([
    { l: "Crítico", n: alertasData.alto, c: "bg-danger", h: "/alumnos?riesgo=alto" },
    { l: "En observación", n: alertasData.medio, c: "bg-[#d99a2b]", h: "/alumnos?riesgo=medio" },
    { l: "Sin alertas", n: alertasData.sinAlerta, c: "bg-[#3f9a63]", h: "/alumnos?riesgo=ok" },
  ]) : []

  return (
    <>
      <Topbar titulo={`Buen día, ${nombre}`} subtitulo={fechaTitulo} rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}>
        <NextLink href="/salidas" className={BOTON_SECUNDARIO}>Ventas del mes</NextLink>
        <NextLink href="/entornos" className={BOTON_PRINCIPAL}>Ver entornos</NextLink>
      </Topbar>
      <Pagina className="space-y-6">
        <PanelExcepciones items={excepciones} limite={5} />

        <KpiStrip>
          {leche ? (
            <KpiCell label="Leche · este mes" valor={NUM.format(leche.mes)} unidad="L" href={tamboId ? `/entornos/${tamboId}` : "/entornos"} sub={<Delta serie={leche} />} />
          ) : <KpiCell label="Leche · este mes" valor="—" />}
          {huevos ? (
            <KpiCell label="Huevos · este mes" valor={NUM.format(huevos.mes)} href={gallineroId ? `/entornos/${gallineroId}` : "/entornos"} sub={<Delta serie={huevos} />} />
          ) : <KpiCell label="Huevos · este mes" valor="—" />}
          <KpiCell label="Vendido · este mes" valor={pesos(vendidoMes)} href="/salidas" sub={`${ventasMes.length} venta${ventasMes.length !== 1 ? "s" : ""} de los entornos`} />
          <KpiCell label="Estudiantes" valor={NUM.format(resumen.alumnos)} unidad="activos" href="/alumnos"
            sub={promInst != null ? <>Promedio <b className="text-foreground">{promInst.toFixed(2).replace(".", ",")}</b></> : undefined} />
        </KpiStrip>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Entornos */}
          {entornoStats.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card lg:col-span-2">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <h2 className="text-[15px] font-bold text-foreground">Entornos</h2>
                <NextLink href="/entornos" className="text-sm font-bold text-primary hover:underline">Ver todos →</NextLink>
              </div>
              <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] gap-4 bg-muted/50 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
                <span>Entorno</span><span>Último registro</span><span>Indicador</span><span>Estado</span>
              </div>
              <ul className="divide-y divide-border">
                {entornoStats.map((e) => {
                  const vis = entornoVisual(e.tipo)
                  const Icon = vis.icon
                  const est = estadoEntorno(e)
                  return (
                    <li key={e.entorno_id}>
                      <NextLink href={`/entornos/${e.entorno_id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 text-sm transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                        <span className="flex min-w-0 items-center gap-2.5 font-bold text-foreground">
                          <span className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] ${vis.chip}`}><Icon className="size-4" strokeWidth={1.8} /></span>
                          <span className="truncate">{e.nombre}</span>
                        </span>
                        <span className="hidden text-muted-foreground sm:block">{cuando(e.dias)}</span>
                        <span className="hidden truncate font-bold text-foreground sm:block">
                          {e.stat_valor !== null ? `${e.stat_valor % 1 === 0 ? NUM.format(e.stat_valor) : e.stat_valor.toFixed(1)} ${e.stat_unidad}`.trim() : "—"}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">{e.stat_label}</span>
                        </span>
                        <span className={cn("justify-self-end rounded-full px-2.5 py-1 text-xs font-bold", est.cls)}>{est.label}</span>
                      </NextLink>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* Estudiantes */}
          {alertasData && (
            <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-foreground">Estudiantes</h2>
                <NextLink href="/alertas" className="text-sm font-bold text-primary hover:underline">Seguimiento →</NextLink>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-muted-foreground">Trayectorias · {alertasData.totalEvaluados} evaluados</p>
                <div className="mt-2.5 flex h-3 overflow-hidden rounded-full bg-muted">
                  {tramos.map((t) => (
                    <span key={t.l} className={t.c} style={{ width: `${totalTray ? (t.n / totalTray) * 100 : 0}%` }} />
                  ))}
                </div>
                <div className="mt-3.5 flex flex-col gap-1 text-sm">
                  {tramos.map((t) => (
                    <NextLink key={t.l} href={t.h} className="-mx-2 flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted/60">
                      <span className="flex items-center gap-2"><span className={cn("size-2.5 rounded-[3px]", t.c)} />{t.l}</span>
                      <b className="tabular">{t.n}</b>
                    </NextLink>
                  ))}
                </div>
              </div>
              {rendimiento.length > 0 && (
                <div className="border-t border-border pt-4">
                  <p className="mb-2 text-[13px] font-semibold text-muted-foreground">Promedio por curso</p>
                  <div className="space-y-1.5">
                    {rendimiento.map(({ curso, r }) => (
                      <div key={curso} className="grid grid-cols-[40px_1fr_32px] items-center gap-2 text-xs">
                        <span className="font-semibold text-foreground">{curso}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-muted">
                          <span className={cn("block h-full rounded-full", r.promedio! < 7 ? "bg-danger/70" : "bg-primary")} style={{ width: `${Math.max(0, Math.min(1, (r.promedio! - 4) / 6)) * 100}%` }} />
                        </span>
                        <span className={cn("text-right font-bold tabular", r.promedio! < 7 ? "text-danger" : "text-foreground")}>{r.promedio!.toFixed(1).replace(".", ",")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Producción diaria */}
        {(leche || huevos) && (
          <div className="grid gap-6 lg:grid-cols-2">
            {leche && (
              <Tarjeta titulo="Leche por día" sub={`Últimos 30 días · último ordeñe ${leche.ultimo ? `${NUM.format(leche.ultimo.valor!)} L` : "—"}`} href={tamboId ? `/entornos/${tamboId}` : undefined}>
                <ColumnasDiarias puntos={leche.dias} unidad="L" colorClase={COLOR_LECHE} />
              </Tarjeta>
            )}
            {huevos && (
              <Tarjeta titulo="Huevos por día" sub={`Últimos 30 días · última postura ${huevos.ultimo ? NUM.format(huevos.ultimo.valor!) : "—"}`} href={gallineroId ? `/entornos/${gallineroId}` : undefined}>
                <ColumnasDiarias puntos={huevos.dias} unidad="huevos" colorClase={COLOR_HUEVOS} />
              </Tarjeta>
            )}
          </div>
        )}

        {/* Detalle de dirección (desktop) */}
        {esSupervisor && panelDir && (
          <section className="hidden md:block">
            <h2 className="mb-2 text-[15px] font-bold text-foreground">Detalle por área</h2>
            <PanelDirectivo data={panelDir} riesgo={riesgo} entornosSinRegistrar={entornosSinRegistrar} />
          </section>
        )}
      </Pagina>
    </>
  )
}
