"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getSession } from "@/lib/auth/actions"
import { normalizarCriterio, AJUSTAN_ALERTAS, type CriterioAlertas } from "@/lib/alertas-criterio"

export async function guardarCriterioAlertas(c: CriterioAlertas): Promise<{ error?: string }> {
  const session = await getSession()
  const activo = session?.roles[0]
  if (!session || !activo) return { error: "Sin sesión" }
  if (!AJUSTAN_ALERTAS.includes(activo.rol)) return { error: "Tu rol no puede cambiar el criterio" }
  const sb = await createClient()
  const { data: prev, error: e0 } = await sb.from("escuela_config").select("config").eq("escuela_id", activo.escuela_id).maybeSingle()
  if (e0) return { error: /escuela_config/.test(e0.message) ? "Falta correr el SQL 20261217_escuela_config.sql en Supabase" : e0.message }
  const config = { ...((prev as { config: Record<string, unknown> } | null)?.config ?? {}), alertas: normalizarCriterio(c) }
  const { error } = await sb.from("escuela_config").upsert({ escuela_id: activo.escuela_id, config, updated_at: new Date().toISOString(), updated_by: session.user.id })
  if (error) return { error: error.message }
  for (const p of ["/alumnos", "/alertas", "/dashboard", "/panel-academico"]) revalidatePath(p)
  return {}
}
