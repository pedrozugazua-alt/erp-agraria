// Read-only: estado de periodos_evaluacion y ventanas_carga del ciclo activo.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: ciclo } = await sb.from("ciclos_lectivos").select("id, anio").eq("activo", true).maybeSingle()
console.log(`Ciclo activo: ${ciclo?.anio} (${ciclo?.id})\n`)

const { data: periodos } = await sb
  .from("periodos_evaluacion")
  .select("id, nombre, numero, fecha_inicio, fecha_fin")
  .eq("ciclo_lectivo_id", ciclo.id)
  .order("numero")
console.log("── periodos_evaluacion ──")
for (const p of periodos ?? []) console.log(`  #${p.numero} ${p.nombre}  ${p.fecha_inicio} → ${p.fecha_fin}  id=${p.id}`)

const { data: ventanas, error } = await sb
  .from("ventanas_carga")
  .select("tipo, clave, abierta")
  .eq("ciclo_lectivo_id", ciclo.id)
  .order("tipo")
console.log("\n── ventanas_carga ──")
if (error) { console.log(`  ERROR: ${error.message}`); process.exit(0) }
const perNombre = new Map((periodos ?? []).map((p) => [p.id, p.nombre]))
for (const v of ventanas ?? []) {
  const etq = v.tipo === "cuatrimestre" ? (perNombre.get(v.clave) ?? v.clave) : v.clave
  console.log(`  ${v.abierta ? "🔓 ABIERTA " : "🔒 cerrada "} ${v.tipo.padEnd(12)} ${etq}`)
}
console.log(`\nTotal ventanas: ${ventanas?.length ?? 0} · abiertas: ${(ventanas ?? []).filter((v) => v.abierta).length}`)
