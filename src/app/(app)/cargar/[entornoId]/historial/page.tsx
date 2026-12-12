import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ChevronLeft, Pencil, Plus } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { createClient } from "@/lib/supabase/server"
import { getHistorialCarga } from "@/lib/queries/carga-diaria"
import { CARGAS, tipoPorEntorno } from "@/lib/carga-diaria-config"
import { BorrarCargaBoton } from "@/components/carga/carga-form"
import { fmtFecha } from "@/lib/utils"

const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })

export default async function HistorialCargaPage({ params }: { params: Promise<{ entornoId: string }> }) {
  const { entornoId } = await params
  const g = await requireVer("entornos")
  const sb = await createClient()
  const { data: entorno } = await sb.from("entornos").select("id, nombre, tipo").eq("id", entornoId).eq("escuela_id", g.escuelaId).maybeSingle()
  if (!entorno) notFound()
  const tipo = tipoPorEntorno(entorno.tipo)
  if (!tipo) redirect(`/entornos/${entornoId}`)
  const cfg = CARGAS[tipo]
  const items = await getHistorialCarga(entornoId, tipo, g.escuelaId).catch(() => [])

  return (
    <div className="mx-auto flex max-w-lg flex-col pb-28 lg:max-w-3xl">
      <header className="sticky top-0 z-20 flex flex-col gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
        <Link href="/cargar" className="flex min-h-11 items-center gap-1 self-start text-base font-semibold text-foreground">
          <ChevronLeft className="size-5" /> Volver
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold leading-tight text-foreground">Lo cargado</h1>
          <p className="text-sm text-muted-foreground">{entorno.nombre} · {cfg.nombre} · últimas {items.length} cargas</p>
        </div>
        <Link href={`/cargar/${entornoId}`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-white">
          <Plus className="size-6" strokeWidth={2.6} /> {cfg.verbo}
        </Link>
      </header>

      <div className="flex flex-col gap-3 px-4 pt-4">
        {items.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border p-8 text-center">
            <p className="text-lg font-extrabold">Todavía no hay cargas</p>
            <p className="text-base text-muted-foreground">Tocá “{cfg.verbo}” para hacer la primera.</p>
          </div>
        )}
        {items.map((it) => {
          const dia = new Date(it.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "numeric" })
          const desc = `${NUM.format(it.cantidad)} ${cfg.unidadCorta} del ${fmtFecha(it.fecha)}${it.turno && it.turno !== "total" ? `, turno ${it.turno}` : ""}`
          return (
            <article key={it.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm capitalize text-muted-foreground">{dia}{it.turno && it.turno !== "total" ? ` · ${it.turno}` : ""}</p>
                  <p className="text-base font-bold text-foreground">
                    {it.destinos.length ? it.destinos.map((d) => `${d.label} ${NUM.format(d.cantidad)}`).join(" · ") : "Sin destinos (quedó en el entorno)"}
                  </p>
                  {it.animales != null && <p className="text-sm text-muted-foreground">{it.animales} {tipo === "postura" ? "gallinas" : "vacas"}{it.observaciones ? ` · ${it.observaciones}` : ""}</p>}
                </div>
                <p className="shrink-0 font-mono text-2xl font-semibold text-foreground">{NUM.format(it.cantidad)}<span className="ml-1 text-sm font-normal text-muted-foreground">{cfg.unidadCorta}</span></p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/cargar/${entornoId}?editar=${it.id}`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-border text-base font-bold text-foreground">
                  <Pencil className="size-4" /> Editar
                </Link>
                <BorrarCargaBoton tipo={tipo} entornoId={entornoId} id={it.id} descripcion={desc} />
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
