// Read-only: buscar la cosecha de maíz y a dónde se "movió".
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: entornos } = await sb.from("entornos").select("id, nombre").eq("activo", true)
const nombreEnt = (id) => (entornos ?? []).find((e) => e.id === id)?.nombre ?? id

console.log("=== agricola_cosechas ===")
const { data: cos, error: e1 } = await sb.from("agricola_cosechas").select("*").order("created_at", { ascending: false }).limit(10)
if (e1) console.log("  error:", e1.message)
for (const c of cos ?? []) console.log("  ", JSON.stringify(c))

console.log("\n=== distribuciones con maíz o destino Parrilleros ===")
const { data: dist } = await sb.from("distribuciones").select("*").or("producto.ilike.%maiz%,producto.ilike.%maíz%").limit(20)
for (const d of dist ?? []) console.log(`  ${d.fecha} ${d.cantidad} ${d.unidad} ${d.producto} desde ${nombreEnt(d.entorno_id)} → ${d.entorno_destino_id ? nombreEnt(d.entorno_destino_id) : (d.cliente_id ?? "stock/otros")}`)

console.log("\n=== parrillero_alimentacion (10) ===")
const { data: ali, error: e3 } = await sb.from("parrillero_alimentacion").select("*").order("created_at", { ascending: false }).limit(10)
if (e3) console.log("  error:", e3.message)
for (const a of ali ?? []) console.log("  ", JSON.stringify(a))

console.log("\n=== productos que contienen 'maiz' ===")
const { data: prods } = await sb.from("productos").select("id, nombre, unidad_medida").or("nombre.ilike.%maiz%,nombre.ilike.%maíz%")
for (const p of prods ?? []) console.log(`  ${p.nombre} (${p.unidad_medida}) ${p.id}`)
