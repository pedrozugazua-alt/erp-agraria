// One-off: pasa la leche histórica del CLIENTE "Industria" al ENTORNO "Industria".
// - Re-vincula esas distribuciones: cliente_id=null, entorno_destino_id=<entorno Industria>
// - Suma los litros al stock del entorno Industria (producto Leche)
// Idempotente: al re-vincular ya no quedan filas con ese cliente_id → segunda corrida no hace nada.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 1) Resolver ids
const { data: clienteInd } = await sb.from("clientes").select("id, escuela_id").ilike("nombre", "Industria").maybeSingle()
if (!clienteInd) { console.log("No existe cliente 'Industria' — nada que migrar."); process.exit(0) }
const escuelaId = clienteInd.escuela_id

const { data: entornoInd } = await sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("tipo", "industria").maybeSingle()
if (!entornoInd) { console.log("No existe entorno tipo 'industria'. Crealo primero."); process.exit(1) }

// 2) Filas de leche con ese cliente
const { data: filas } = await sb
  .from("distribuciones")
  .select("id, fecha, cantidad, unidad")
  .eq("cliente_id", clienteInd.id)
  .ilike("producto", "%leche%")
if (!filas || filas.length === 0) { console.log("No hay salidas de leche con cliente Industria (ya migradas?). Nada que hacer."); process.exit(0) }

const totalLitros = filas.reduce((s, f) => s + (Number(f.cantidad) || 0), 0)
console.log(`Cliente Industria: ${clienteInd.id}`)
console.log(`Entorno Industria: ${entornoInd.id} ("${entornoInd.nombre}")`)
console.log(`Filas de leche a migrar: ${filas.length}  (total ${totalLitros} L)`)
for (const f of filas) console.log(`  ${f.fecha}  ${f.cantidad} ${f.unidad}`)

// 3) Re-vincular las distribuciones al entorno
const ids = filas.map((f) => f.id)
const { error: upErr } = await sb
  .from("distribuciones")
  .update({ cliente_id: null, entorno_destino_id: entornoInd.id })
  .in("id", ids)
if (upErr) { console.error("Error actualizando distribuciones:", upErr.message); process.exit(1) }
console.log(`\n✅ ${ids.length} salidas re-vinculadas al entorno Industria.`)

// 4) Producto Leche
const { data: prodLeche } = await sb
  .from("productos").select("id").eq("escuela_id", escuelaId).ilike("nombre", "Leche").maybeSingle()
if (!prodLeche) { console.log("⚠️ No encontré producto 'Leche'. No sumé stock (revisá catálogo)."); process.exit(0) }

// 5) Sumar al stock del entorno Industria (read-then-write, igual que ajustarStock)
const { data: stockRow } = await sb
  .from("stock").select("id, cantidad")
  .eq("escuela_id", escuelaId).eq("entorno_id", entornoInd.id).eq("producto_id", prodLeche.id)
  .maybeSingle()
if (stockRow) {
  const nueva = Number(stockRow.cantidad) + totalLitros
  await sb.from("stock").update({ cantidad: nueva, updated_at: new Date().toISOString() }).eq("id", stockRow.id)
  console.log(`✅ Stock Industria/Leche: ${stockRow.cantidad} → ${nueva} L`)
} else {
  await sb.from("stock").insert({ escuela_id: escuelaId, entorno_id: entornoInd.id, producto_id: prodLeche.id, cantidad: totalLitros })
  console.log(`✅ Stock Industria/Leche creado: ${totalLitros} L`)
}
console.log("\nListo. La leche de Industria ahora vive en el entorno Industria.")
