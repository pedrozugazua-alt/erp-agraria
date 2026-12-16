import { notFound, redirect } from "next/navigation"
import { requireVer, puedeEditarEntorno } from "@/lib/auth/gate"
import { createClient } from "@/lib/supabase/server"
import { getCicloActivo } from "@/lib/queries/academico"
import { getContextoCarga } from "@/lib/queries/carga-diaria"
import { getSaldoHuevos } from "@/lib/queries/postura"
import { tipoPorEntorno, hoyISO } from "@/lib/carga-diaria-config"
import { CargaForm } from "@/components/carga/carga-form"

const diaAnterior = (iso: string) => {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() - 1)
  return d.toLocaleDateString("en-CA")
}

export default async function CargarPage({
  params,
  searchParams,
}: {
  params: Promise<{ entornoId: string }>
  searchParams: Promise<{ editar?: string }>
}) {
  const { entornoId } = await params
  const { editar } = await searchParams
  const g = await requireVer("entornos")
  const sb = await createClient()
  const { data: entorno } = await sb.from("entornos").select("id, nombre, tipo").eq("id", entornoId).eq("escuela_id", g.escuelaId).maybeSingle()
  if (!entorno) notFound()
  // Solo carga quien tiene el entorno a cargo (o conducción)
  if (!(await puedeEditarEntorno(g, entornoId))) redirect(`/entornos/${entornoId}`)
  const tipo = tipoPorEntorno(entorno.tipo)
  // Los entornos sin planilla diaria siguen cargando desde su detalle.
  if (!tipo) redirect(`/entornos/${entornoId}`)

  const ciclo = await getCicloActivo(g.escuelaId).catch(() => null)
  const ctx = await getContextoCarga(g.escuelaId, { id: entorno.id, nombre: entorno.nombre }, tipo, ciclo?.id ?? null, editar ?? null)
  if (editar && !ctx.registro) redirect(`/cargar/${entornoId}/historial`)

  const saldoInicial = tipo === "postura"
    ? (await getSaldoHuevos(entornoId, diaAnterior(ctx.registro?.fecha ?? hoyISO())).catch(() => null))?.saldo ?? 0
    : null

  return (
    <CargaForm
      key={editar ?? "nuevo"}
      cfg={ctx.cfg}
      entorno={ctx.entorno}
      cicloId={ctx.cicloId}
      opciones={ctx.opciones}
      animalesDefault={ctx.animalesDefault}
      registro={ctx.registro}
      lineasIniciales={ctx.lineasIniciales}
      destinosCompartidos={ctx.destinosCompartidos}
      fechasCargadas={ctx.fechasCargadas}
      saldoInicial={saldoInicial}
    />
  )
}
