import Link from "next/link"
import { PANOL_ROLES } from "@/lib/nav"
import { ChevronRight } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { editarModulo } from "@/lib/permisos"
import { getEntornos, getEntornosKpis } from "@/lib/queries/entornos"
import { getDashboardResumenEntornos } from "@/lib/queries/reportes"
import { getCicloActivo } from "@/lib/queries/academico"
import { getEntornosDeUsuario } from "@/lib/queries/asignaciones-entornos"
import { ResponsablesEntorno } from "@/components/entornos/responsables-entorno"
import { getUsuariosEscuela } from "@/lib/queries/configuracion"
import { Topbar } from "@/components/shell/topbar"
import { Pagina } from "@/components/ui/molde"
import { EmptyState } from "@/components/ui/empty-state"
import { NuevoEntornoDialog } from "@/components/entornos/nuevo-entorno-dialog"
import { entornoVisual, entornoLabel } from "@/lib/entorno-visual"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/server"
import { varianteHuerta, TEXTOS_HUERTA } from "@/lib/huerta-variante"

const PUEDE_CREAR = ["directora", "jefe_area", "director_provincial", "inspector"]
// Los que se cargan todos los días: si pasan más de un día sin carga, "Falta cargar"
const TIPOS_DIARIOS = ["tambo", "avicola_postura", "avicola_parrillero"]
const GRUPOS: { titulo: string; tipos: string[] }[] = [
  { titulo: "Animales", tipos: ["tambo", "avicola_postura", "avicola", "avicola_parrillero", "porcinos", "apicola"] },
  { titulo: "Cultivos", tipos: ["agricultura", "huerta"] },
  { titulo: "Elaboración", tipos: ["industria"] },
]
const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })

function diasDesde(fecha: string | null): number | null {
  if (!fecha) return null
  return Math.round((Date.now() - new Date(fecha.slice(0, 10) + "T12:00:00Z").getTime()) / 86_400_000)
}

type Estado = "falta" | "aldia" | "quieto"
const ESTADO: Record<Estado, { label: string; cls: string }> = {
  falta: { label: "Falta cargar", cls: "bg-warning-muted text-warning" },
  aldia: { label: "Al día", cls: "bg-success-muted text-success" },
  quieto: { label: "Sin novedades", cls: "bg-muted text-muted-foreground" },
}

export default async function EntornosPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const g = await requireVer("entornos")
  const { session, activeRole, escuelaId } = g
  const { estado: filtro } = await searchParams

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)
  const [entornosTodos, kpis, stats, asignados, usuariosRaw] = await Promise.all([
    getEntornos(escuelaId).catch(() => []),
    getEntornosKpis(escuelaId).catch(() => new Map()),
    getDashboardResumenEntornos(escuelaId, ciclo?.id ?? null).catch(() => []),
    getEntornosDeUsuario(session.user.id).catch((): string[] => []),
    getUsuariosEscuela(escuelaId).catch(() => []),
  ])
  // Todos ven todos los entornos (los ajenos en solo lectura); los propios primero.
  const entornos = [...entornosTodos].sort((a, b) => Number(asignados.includes(b.id)) - Number(asignados.includes(a.id)))
  const puedeCrear = editarModulo("entornos", g.rol, g.permisos, PUEDE_CREAR)
  const verPanol = PANOL_ROLES.includes(g.rol)
  const usuariosLite = Array.from(new Map(usuariosRaw.map((u) => [u.id, { id: u.id, nombre: u.nombre, apellido: u.apellido }])).values())
  const statPor = new Map(stats.map((s) => [s.entorno_id, s]))

  // Huerta / Vivero / Monte frutal comparten el tipo "huerta": etiqueta e indicador propios
  const huertas = entornos.filter((e) => e.tipo === "huerta")
  const sb = await createClient()
  const [cfgs, cultivos] = huertas.length
    ? await Promise.all([
        sb.from("entorno_config").select("entorno_id, config").in("entorno_id", huertas.map((e) => e.id)),
        sb.from("huerta_cultivos").select("entorno_id, cantidad_plantas, estado").in("entorno_id", huertas.map((e) => e.id)),
      ])
    : [{ data: [] }, { data: [] }]
  const cfgPor = new Map(((cfgs.data ?? []) as { entorno_id: string; config: unknown }[]).map((c) => [c.entorno_id, c.config]))
  const vivos = ((cultivos.data ?? []) as { entorno_id: string; cantidad_plantas: number | null; estado: string }[]).filter((c) => c.estado === "en_crecimiento" || c.estado === "en_vivero")
  const etiquetaTipo = (e: { id: string; nombre: string; tipo: string }) =>
    e.tipo === "huerta" ? TEXTOS_HUERTA[varianteHuerta(e.nombre, cfgPor.get(e.id))].tipo : entornoLabel(e.tipo)
  /** Indicador propio de vivero (plantas) y monte frutal (especies); el resto, el genérico. */
  const indicadorHuerta = (e: { id: string; nombre: string }) => {
    const v = varianteHuerta(e.nombre, cfgPor.get(e.id))
    const mios = vivos.filter((c) => c.entorno_id === e.id)
    if (v === "vivero") return { valor: mios.reduce((s, c) => s + (c.cantidad_plantas ?? 0), 0), label: "plantas en el vivero" }
    if (v === "frutal") return { valor: mios.length, label: mios.length === 1 ? "especie" : "especies" }
    return null
  }

  const filas = entornos.map((e) => {
    const k = kpis.get(e.id)
    const s = statPor.get(e.id)
    const ultima = k?.ultima_actividad ?? s?.ultima_actividad ?? null
    const dias = diasDesde(ultima)
    const estado: Estado = TIPOS_DIARIOS.includes(e.tipo) && (dias == null || dias > 1) ? "falta" : dias != null && dias <= 1 ? "aldia" : "quieto"
    const responsables = ((e.entorno_responsables ?? []) as { id: string; profiles: { nombre: string; apellido: string } | null }[])
      .filter((r) => r.profiles).map((r) => ({ id: r.id, nombre: `${r.profiles!.nombre} ${r.profiles!.apellido}` }))
    return { e, dias, estado, responsables, stat: s }
  })
  const cuenta = (x: Estado) => filas.filter((f) => f.estado === x).length
  const visibles = filas.filter((f) => !filtro || f.estado === filtro)

  const grupos = [
    ...GRUPOS.map((gr) => ({ titulo: gr.titulo, filas: visibles.filter((f) => gr.tipos.includes(f.e.tipo)) })),
    { titulo: "Otros", filas: visibles.filter((f) => !GRUPOS.some((gr) => gr.tipos.includes(f.e.tipo))) },
  ].filter((gr) => gr.filas.length)

  const cuando = (d: number | null) => (d == null ? "sin registros" : d === 0 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`)
  const chips: { id: string; label: string; n: number }[] = [
    { id: "", label: "Todos", n: filas.length },
    { id: "falta", label: "Falta cargar", n: cuenta("falta") },
    { id: "aldia", label: "Al día", n: cuenta("aldia") },
    { id: "quieto", label: "Sin novedades", n: cuenta("quieto") },
  ]
  const COLS = "md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_130px_20px]"

  return (
    <>
      <Topbar
        titulo="Entornos formativos"
        subtitulo={`${entornos.length} entornos${cuenta("falta") ? ` · ${cuenta("falta")} con carga pendiente` : ""}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      >
        {puedeCrear && <NuevoEntornoDialog />}
      </Topbar>

      <Pagina>
        {entornos.length === 0 ? (
          <EmptyState emoji="🌱" title="No hay entornos cargados"
            subtitle={puedeCrear ? "Creá el primer entorno formativo de la escuela." : "Los entornos aparecerán acá una vez que sean cargados."} />
        ) : (
          <>
            <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
              {chips.filter((c) => c.id === "" || c.n > 0).map((c) => {
                const on = (filtro ?? "") === c.id
                return (
                  <Link key={c.id} href={c.id ? `/entornos?estado=${c.id}` : "/entornos"} aria-current={on ? "true" : undefined}
                    className={cn("flex h-8 items-center rounded-full px-3 text-xs transition-colors",
                      on ? "bg-foreground font-bold text-background" : "border border-input bg-card font-semibold text-foreground hover:border-primary/40")}>
                    {c.label} · {c.n}
                  </Link>
                )
              })}
            </div>

            {verPanol && (
              <Link href="/panol" className="flex items-center gap-3 rounded-2xl border border-border bg-card px-5 py-3 hover:border-primary/40">
                <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-lg" aria-hidden="true">🧰</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold text-foreground">Pañol</span>
                  <span className="block truncate text-xs text-muted-foreground">Pañol 1 (adelante) y Pañol 2 (atrás) · herramientas, insumos, limpieza y combustible · pedidos</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            )}

            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className={cn("hidden gap-4 bg-muted/50 px-5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:grid", COLS)}>
                <span>Entorno</span><span>Responsable</span><span>Último registro</span><span>Indicador</span><span>Estado</span><span />
              </div>
              {grupos.map((gr) => (
                <div key={gr.titulo}>
                  <div className="border-t border-border bg-muted/30 px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
                    {gr.titulo} · {gr.filas.length}
                  </div>
                  {gr.filas.map(({ e, dias, estado, responsables, stat }) => {
                    const vis = entornoVisual(e.tipo)
                    const Icon = vis.icon
                    const est = ESTADO[estado]
                    const ih = e.tipo === "huerta" ? indicadorHuerta(e) : null
                    const indicador = ih ? NUM.format(ih.valor) : stat?.stat_valor != null ? `${NUM.format(stat.stat_valor)} ${stat.stat_unidad}`.trim() : "—"
                    const indicadorLabel = ih ? ih.label : stat?.stat_label
                    return (
                      <div key={e.id} className={cn("relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-border px-5 py-2.5 text-[13px] transition-colors hover:bg-muted/40", COLS)}>
                        <Link href={`/entornos/${e.id}`} className="flex min-w-0 items-center gap-3 after:absolute after:inset-0">
                          <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${vis.chip}`}><Icon className="size-4" strokeWidth={1.8} /></span>
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-bold text-foreground">{e.nombre}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {etiquetaTipo(e)}
                              <span className="md:hidden"> · {cuando(dias)} · {indicador}</span>
                            </span>
                          </span>
                        </Link>
                        <span className="relative z-10 hidden min-w-0 md:block">
                          {puedeCrear ? (
                            <ResponsablesEntorno entornoId={e.id} responsables={responsables} usuarios={usuariosLite} />
                          ) : responsables.length ? (
                            <span className="block truncate text-muted-foreground">{responsables.map((r) => r.nombre).join(", ")}</span>
                          ) : <span className="text-muted-foreground">—</span>}
                        </span>
                        <span className="hidden text-muted-foreground md:block">{cuando(dias)}</span>
                        <span className="hidden truncate md:block">
                          <b className="text-foreground">{indicador}</b>
                          {indicadorLabel && <span className="ml-1 text-xs text-muted-foreground">{indicadorLabel}</span>}
                        </span>
                        <span><span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", est.cls)}>{est.label}</span></span>
                        <ChevronRight className="hidden size-4 text-muted-foreground md:block" />
                      </div>
                    )
                  })}
                </div>
              ))}
            </section>
          </>
        )}
      </Pagina>
    </>
  )
}
