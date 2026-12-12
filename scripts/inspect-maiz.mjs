// Read-only: ver qué pasó con el maíz (stock, movimientos, distribuciones, canjes).
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: entornos } = await sb.from("entornos").select("id, nombre, tipo").eq("activo", true)
console.log("=== Entornos ===")
for (const e of entornos ?? []) console.log(`  ${e.nombre} [${e.tipo}] ${e.id}`)
const nombreEnt = (id) => (entornos ?? []).find((e) => e.id === id)?.nombre ?? id

console.log("\n=== STOCK actual ===")
const { data: stock } = await sb.from("stock").select("entorno_id, cantidad, productos(nombre, unidad_medida)")
for (const s of stock ?? []) {
  console.log(`  ${nombreEnt(s.entorno_id)}: ${s.cantidad} ${s.productos?.unidad_medida ?? ""} de ${s.productos?.nombre ?? "?"}`)
}

console.log("\n=== MOVIMIENTOS recientes (10) ===")
const { data: movs } = await sb.from("movimientos")
  .select("fecha, tipo, cantidad, unidad_medida, entorno_id, productos(nombre), destino_especial")
  .order("created_at", { ascending: false }).limit(10)
for (const m of movs ?? []) {
  console.log(`  ${m.fecha} [${m.tipo}] ${m.cantidad} ${m.unidad_medida ?? ""} ${m.productos?.nombre ?? "?"} en ${nombreEnt(m.entorno_id)} ${m.destino_especial ? "→ " + m.destino_especial : ""}`)
}

console.log("\n=== DISTRIBUCIONES recientes (10) ===")
const { data: dist } = await sb.from("distribuciones")
  .select("fecha, producto, cantidad, unidad, entorno_id, entorno_destino_id, cliente_id")
  .order("fecha", { ascending: false }).limit(10)
for (const d of dist ?? []) {
  console.log(`  ${d.fecha} ${d.cantidad} ${d.unidad ?? ""} ${d.producto} desde ${nombreEnt(d.entorno_id)} ${d.entorno_destino_id ? "→ entorno " + nombreEnt(d.entorno_destino_id) : ""}`)
}

console.log("\n=== CANJES ===")
const { data: canjes } = await sb.from("canjes").select("fecha, grano, grano_cantidad, alimento_tipo, alimento_cantidad, entorno_origen_id, entorno_destino_id").order("fecha", { ascending: false }).limit(10)
if (!canjes?.length) console.log("  (ninguno)")
for (const c of canjes ?? []) console.log(`  ${c.fecha} ${c.grano_cantidad} de ${c.grano} → ${c.alimento_cantidad} ${c.alimento_tipo} (${nombreEnt(c.entorno_origen_id)}→${nombreEnt(c.entorno_destino_id)})`)
