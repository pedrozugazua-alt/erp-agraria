// Read-only: reproduce el panel de excepciones con los datos reales de la
// escuela, para ver qué mostraría hoy y en qué orden.
// NO escribe nada en la base.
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
const escuela = escuelas?.[0]
if (!escuela) { console.log("sin escuela"); process.exit(0) }
console.log("Escuela:", escuela.nombre)

const { data: ciclos } = await sb
  .from("ciclos_lectivos").select("id, anio, activo")
  .eq("escuela_id", escuela.id).eq("activo", true).limit(1)
const ciclo = ciclos?.[0]
console.log("Ciclo activo:", ciclo?.anio ?? "—")

// ── Producción sin registrar (últimos movimientos por entorno)
const { data: entornos } = await sb
  .from("entornos").select("id, nombre, tipo")
  .eq("escuela_id", escuela.id).eq("activo", true)
console.log(`\nEntornos activos: ${entornos?.length ?? 0}`)

const sinRegistrar = []
for (const e of entornos ?? []) {
  const { data: ult } = await sb
    .from("movimientos").select("fecha")
    .eq("entorno_id", e.id).order("fecha", { ascending: false }).limit(1)
  const f = ult?.[0]?.fecha ?? null
  const d = dias(f)
  if (d === null || d > 7) sinRegistrar.push({ nombre: e.nombre, dias: d })
}
console.log(`Sin registrar (>7d): ${sinRegistrar.length}`)
for (const s of sinRegistrar.sort((a, b) => (b.dias ?? 999) - (a.dias ?? 999))) {
  console.log(`   ${s.dias === null ? "nunca" : s.dias + " d"} · ${s.nombre}`)
}

// ── Ventanas de carga abiertas
const { data: ventanas } = await sb
  .from("ventanas_carga").select("tipo, clave, abierta")
  .eq("escuela_id", escuela.id).eq("abierta", true)
console.log(`\nVentanas de carga abiertas: ${ventanas?.length ?? 0}`)
if (!ventanas?.length) {
  console.log("   -> sin ventanas abiertas, no hay 'notas sin cargar' que mostrar")
}

// ── Asignaciones docentes (base del cruce de carga pendiente)
const { count: nAsig } = await sb
  .from("asignacion_docentes").select("*", { count: "exact", head: true })
  .eq("escuela_id", escuela.id)
console.log(`Asignaciones docentes: ${nAsig ?? 0}`)
if (!nAsig) console.log("   -> sin asignaciones, el panel no puede medir quién no cargó")

// ── Stock bajo mínimo
const { data: stock } = await sb
  .from("stock").select("cantidad, productos(nombre)")
  .eq("escuela_id", escuela.id).lt("cantidad", 5)
console.log(`\nStock bajo mínimo (<5): ${stock?.length ?? 0}`)

// ── Tareas vencidas
const hoy = new Date().toISOString().split("T")[0]
const { data: tareas } = await sb
  .from("tareas_programadas").select("titulo, fecha_prevista, entornos(nombre)")
  .eq("escuela_id", escuela.id).eq("completada", false).lt("fecha_prevista", hoy)
console.log(`Tareas vencidas: ${tareas?.length ?? 0}`)
for (const t of (tareas ?? []).slice(0, 5)) {
  console.log(`   ${dias(t.fecha_prevista)} d · ${t.titulo} (${t.entornos?.nombre ?? "—"})`)
}

console.log("\n--- Resumen de lo que mostraría el panel ---")
const total = sinRegistrar.length + (stock?.length ? 1 : 0) + (tareas?.length ?? 0)
console.log(`Puntos aproximados: ${total}`)
if (total === 0) console.log('Mostraría el estado "Todo al día".')

// ── Tareas vencidas agrupadas por entorno (como las muestra el panel)
const grupos = new Map()
for (const t of tareas ?? []) {
  const k = t.entornos?.nombre ?? "Sin entorno"
  const d = dias(t.fecha_prevista) ?? 0
  const g = grupos.get(k) ?? { count: 0, masVieja: 0 }
  g.count++; if (d > g.masVieja) g.masVieja = d
  grupos.set(k, g)
}
console.log("\nTareas vencidas AGRUPADAS (lo que se ve en el panel):")
for (const [k, g] of grupos) console.log(`   ${g.count} tareas · ${k} · más atrasada ${g.masVieja} d`)
console.log(`\nFilas reales en el panel: ${sinRegistrar.length + grupos.size + (stock?.length ? 1 : 0)}`)
