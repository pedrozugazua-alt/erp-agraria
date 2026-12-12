import Link from "next/link"
import { Check, ChevronRight, Fuel, History } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { puedeEditar } from "@/lib/permisos"
import { createClient } from "@/lib/supabase/server"
import { getEntornosDeUsuario } from "@/lib/queries/asignaciones-entornos"
import { CARGAS, tipoPorEntorno, hoyISO } from "@/lib/carga-diaria-config"
import { entornoVisual } from "@/lib/entorno-visual"
import { Topbar } from "@/components/shell/topbar"
import { cn } from "@/lib/utils"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })

export default async function CargarHubPage() {
  const g = await requireVer("entornos")
  const sb = await createClient()
  const [{ data }, asignados] = await Promise.all([
    sb.from("entornos").select("id, nombre, tipo").eq("escuela_id", g.escuelaId).eq("activo", true).order("nombre"),
    getEntornosDeUsuario(g.session.user.id).catch((): string[] => []),
  ])
  const entornos = ((data ?? []) as { id: string; nombre: string; tipo: string }[])
    .filter((e) => !asignados.length || asignados.includes(e.id))

  // ¿Ya se cargó hoy? (solo los de planilla diaria)
  const hoy = hoyISO()
  const diarios = await Promise.all(entornos.map(async (e) => {
    const tipo = tipoPorEntorno(e.tipo)
    if (!tipo) return { e, tipo: null, hoyCant: null as number | null }
    const cfg = CARGAS[tipo]
    const { data: filas } = await sb.from(cfg.tabla).select(cfg.colCantidad).eq("entorno_id", e.id).eq("fecha", hoy)
    const filasHoy = (filas ?? []) as unknown as Record<string, number>[]
    const total = filasHoy.reduce((s, r) => s + Number(r[cfg.colCantidad] ?? 0), 0)
    return { e, tipo, hoyCant: filasHoy.length ? total : null }
  }))
  const conPlanilla = diarios.filter((d) => d.tipo)
  const otros = diarios.filter((d) => !d.tipo)

  // Combustible: no es de todos los días, pero se carga con el mismo formulario simple.
  const conCombustible = puedeEditar("combustibles", g.rol, g.permisos)
  const { data: combHoy } = conCombustible
    ? await sb.from("combustible_cargas").select("litros").eq("escuela_id", g.escuelaId).eq("fecha", hoy)
    : { data: null }
  const litrosHoy = ((combHoy ?? []) as { litros: number }[]).reduce((s, c) => s + Number(c.litros), 0)

  return (
    <>
      <Topbar titulo="Cargar" subtitulo="¿Qué querés cargar?" rol={g.activeRole.rol} escuelaNombre={g.activeRole.escuelas?.nombre ?? ""} />
      <main className="mx-auto flex max-w-lg flex-col gap-6 p-4 pb-28 lg:max-w-[1180px] lg:gap-8 lg:p-6">
        <div className="hidden lg:block">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">¿Qué cargamos hoy?</h2>
          <p className="text-sm text-muted-foreground">Elegí el entorno. Lo que falta cargar hoy aparece en amarillo.</p>
        </div>
        {conPlanilla.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-extrabold text-foreground lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wider lg:text-muted-foreground">Todos los días</h2>
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-3">
            {conPlanilla.map(({ e, tipo, hoyCant }) => {
              const cfg = CARGAS[tipo!]
              const vis = entornoVisual(e.tipo)
              const Icon = vis.icon
              return (
                <div key={e.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <Link href={`/cargar/${e.id}`} className="flex items-center gap-4 p-4 text-white" style={{ background: cfg.color }}>
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 lg:size-12"><Icon className="size-7" strokeWidth={1.8} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-2xl font-extrabold leading-tight lg:text-xl">{cfg.verbo.replace("Cargar ", "").replace(/^./, (c) => c.toUpperCase())}</span>
                      <span className="text-base opacity-90">{e.nombre}</span>
                    </span>
                    <ChevronRight className="size-7 shrink-0" />
                  </Link>
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span className={cn("flex-1 text-base font-bold lg:text-sm", hoyCant != null ? "text-success" : "text-warning")}>
                      {hoyCant != null ? <><Check className="mr-1 inline size-4" strokeWidth={3} />Hoy ya cargado: {NUM.format(hoyCant)} {cfg.unidadCorta}</> : "Falta cargar hoy"}
                    </span>
                    <Link href={`/cargar/${e.id}/historial`} className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-border px-3 text-sm font-bold text-foreground">
                      <History className="size-4" /> Lo cargado
                    </Link>
                  </div>
                </div>
              )
            })}
            </div>
          </section>
        )}

        {conCombustible && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-extrabold text-foreground lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wider lg:text-muted-foreground">Cuando pasa</h2>
            <div className="overflow-hidden rounded-2xl border border-border bg-card lg:max-w-[calc((100%-1.5rem)/3)]">
              <Link href="/cargar/combustible" className="flex items-center gap-4 p-4 text-white" style={{ background: "#7a4a12" }}>
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 lg:size-12"><Fuel className="size-7" strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl font-extrabold leading-tight lg:text-xl">Combustible</span>
                  <span className="text-base opacity-90">Gasoil y nafta</span>
                </span>
                <ChevronRight className="size-7 shrink-0" />
              </Link>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className={cn("flex-1 text-base font-bold lg:text-sm", combHoy?.length ? "text-success" : "text-muted-foreground")}>
                  {combHoy?.length ? <><Check className="mr-1 inline size-4" strokeWidth={3} />Hoy: {combHoy.length} carga{combHoy.length > 1 ? "s" : ""} · {NUM.format(litrosHoy)} L</> : "Hoy no hay cargas"}
                </span>
                <Link href="/combustibles" className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-border px-3 text-sm font-bold text-foreground">
                  <History className="size-4" /> Lo cargado
                </Link>
              </div>
            </div>
          </section>
        )}

        {otros.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-extrabold text-foreground lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wider lg:text-muted-foreground">Otros entornos</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-5">
              {otros.map(({ e }) => {
                const vis = entornoVisual(e.tipo)
                const Icon = vis.icon
                return (
                  <Link key={e.id} href={`/entornos/${e.id}`} className="flex min-h-28 flex-col justify-between gap-2 rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                    <span className={`flex size-11 items-center justify-center rounded-xl ${vis.chip}`}><Icon className="size-6" strokeWidth={1.8} /></span>
                    <span className="text-lg font-extrabold leading-tight text-foreground">{e.nombre}</span>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </main>
    </>
  )
}
