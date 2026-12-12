// Read-only: ¿hay producción real reciente por entorno? Compara con lo que
// `getDashboardResumenEntornos` reporta (que solo mira desde el 1° del mes).
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const dias = (f) => (f ? Math.round((Date.now() - new Date(f + "T12:00:00Z").getTime()) / 86_400_000) : null)

const { data: escuelas } = await sb.from("escuelas").select("id, nombre").limit(1)
const escuela = escuelas[0]

const { data: entornos } = await sb
  .from("entornos").select("id, nombre, tipo")
  .eq("escuela_id", escuela.id).eq("activo", true)

// Tabla de producción por tipo de entorno + su columna de fecha
const FUENTES = {
  tambo:              [["tambo_produccion", "fecha"]],
  porcinos:           [["porcinos_reproduccion", "fecha_servicio"], ["porcinos_faenas", "fecha"]],
  huerta:             [["huerta_cosechas", "fecha"]],
  avicola_postura:    [["postura_produccion", "fecha"]],
  avicola_parrillero: [["parrillero_faenas", "fecha"]],
  apicola:            [["apicola_cosechas", "fecha"]],
  agricultura:        [["agricola_cosechas", "fecha"]],
  industria:          [["industria_elaboraciones", "fecha"]],
}

const hoy = new Date()
const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().split("T")[0]
console.log("Hoy:", hoy.toISOString().split("T")[0], "· inicio de mes:", inicioMes, "\n")

for (const e of entornos) {
  const fuentes = FUENTES[e.tipo] ?? []
  let ultimaGlobal = null
  let ultimaDelMes = null
  for (const [tabla, col] of fuentes) {
    const { data, error } = await sb
      .from(tabla).select(col).eq("entorno_id", e.id)
      .order(col, { ascending: false }).limit(1)
    if (error) { console.log(`  (${e.nombre}: ${tabla} -> ${error.message})`); continue }
    const f = data?.[0]?.[col] ?? null
    if (f && (!ultimaGlobal || f > ultimaGlobal)) ultimaGlobal = f
    if (f && f >= inicioMes && (!ultimaDelMes || f > ultimaDelMes)) ultimaDelMes = f
  }
  const marca = ultimaGlobal && !ultimaDelMes ? "  <-- FALSO 'nunca' en el dashboard" : ""
  console.log(
    `${e.nombre.padEnd(14)} tipo=${(e.tipo ?? "").padEnd(20)} ` +
    `última real: ${ultimaGlobal ?? "—"} (${dias(ultimaGlobal) ?? "—"} d) · ` +
    `ve el dashboard: ${ultimaDelMes ?? "nunca"}${marca}`
  )
}
