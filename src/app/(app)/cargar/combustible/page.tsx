import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { getCargasRecientes, getCargasCombustible } from "@/lib/queries/combustibles"
import { getVehiculos } from "@/lib/queries/vehiculos"
import { createClient } from "@/lib/supabase/server"
import { CargaCombustibleForm } from "@/components/combustibles/carga-combustible-form"
import type { CargaCombustible } from "@/lib/queries/combustibles"

export default async function CargarCombustiblePage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const g = await requireVer("combustibles")
  if (!g.puedeEditar) redirect("/combustibles")
  const { editar } = await searchParams

  const [cargas, vehiculos] = await Promise.all([
    getCargasRecientes(g.escuelaId).catch((): CargaCombustible[] => []),
    getVehiculos(g.escuelaId).catch(() => []),
  ])

  let registro: CargaCombustible | null = null
  if (editar) {
    registro = cargas.find((c) => c.id === editar) ?? null
    if (!registro) {
      // Carga vieja (fuera de la ventana reciente): se busca sola.
      const sb = await createClient()
      const { data } = await sb.from("combustible_cargas").select("fecha").eq("id", editar).eq("escuela_id", g.escuelaId).maybeSingle()
      if (data) registro = (await getCargasCombustible(g.escuelaId, data.fecha, data.fecha)).find((c) => c.id === editar) ?? null
    }
    if (!registro) redirect("/combustibles")
  }

  return (
    <CargaCombustibleForm
      key={editar ?? "nuevo"}
      registro={registro}
      cargas={cargas}
      vehiculos={vehiculos.filter((v) => v.activo).map((v) => ({ id: v.id, nombre: v.nombre, combustible: v.combustible }))}
    />
  )
}
