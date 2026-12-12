// Read-only: clientes + entornos y cuántos registros referencian a cada cliente.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: clientes } = await sb.from("clientes").select("id, nombre, tipo, activo").order("nombre")
const { data: entornos } = await sb.from("entornos").select("id, nombre, tipo, activo").order("nombre")

console.log("── ENTORNOS ──")
for (const e of entornos ?? []) console.log(`  ${e.activo ? "•" : "·"} ${e.nombre}  [${e.tipo}]  id=${e.id}`)

console.log("\n── CLIENTES ──")
// contar referencias por cliente
async function count(tabla, col, val) {
  const { count, error } = await sb.from(tabla).select("*", { count: "exact", head: true }).eq(col, val)
  return error ? `${tabla}?` : count
}
for (const c of clientes ?? []) {
  const dist = await count("distribuciones", "cliente_id", c.id)
  const ven = await count("ventas", "cliente_id", c.id)
  console.log(`  ${c.activo ? "•" : "·"} ${c.nombre}  [${c.tipo}]  distribuciones=${dist}  ventas=${ven}  id=${c.id}`)
}
