// Read-only: ¿dónde está hoy registrada la leche que fue a "Industria"/"Agrícola"?
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 1) Clientes que parezcan Industria / Agrícola
const { data: clientes } = await sb.from("clientes").select("id, nombre, tipo, activo")
const sospechosos = (clientes ?? []).filter((c) => /industr|agr[ií]col/i.test(c.nombre))
console.log("=== Clientes Industria/Agrícola ===")
for (const c of sospechosos) console.log(`  ${c.id}  "${c.nombre}" tipo=${c.tipo} activo=${c.activo}`)
const idsSosp = new Set(sospechosos.map((c) => c.id))

// 2) Entornos (para ver si ya existe uno "Industria")
const { data: entornos } = await sb.from("entornos").select("id, nombre, tipo, activo").order("tipo")
console.log("\n=== Entornos ===")
for (const e of entornos ?? []) console.log(`  [${e.tipo}] "${e.nombre}" activo=${e.activo}  ${e.id}`)

// 3) Distribuciones de leche por destino (cliente)
const { data: dist, error: dErr } = await sb
  .from("distribuciones")
  .select("id, fecha, producto, cantidad, unidad, precio_unitario, cliente_id, es_descarte, es_comedor, destino_especial")
  .ilike("producto", "%leche%")
  .order("fecha", { ascending: false })
if (dErr) console.log("\n[distribuciones] error:", dErr.message)
const dlist = dist ?? []
console.log(`\n=== Distribuciones de leche: ${dlist.length} filas ===`)

const porCliente = new Map()
for (const d of dlist) {
  const key = d.cliente_id ?? (d.es_descarte ? "descarte" : d.es_comedor ? "comedor" : d.destino_especial ?? "sin_destino")
  const e = porCliente.get(key) ?? { filas: 0, litros: 0 }
  e.filas++; e.litros += Number(d.cantidad) || 0
  porCliente.set(key, e)
}
const nombreCliente = new Map((clientes ?? []).map((c) => [c.id, c.nombre]))
for (const [key, e] of [...porCliente.entries()].sort((a, b) => b[1].litros - a[1].litros)) {
  const label = nombreCliente.get(key) ?? key
  const flag = idsSosp.has(key) ? "  <-- INDUSTRIA/AGRÍCOLA" : ""
  console.log(`  ${e.litros.toFixed(0).padStart(7)} L  (${e.filas} filas)  ${label}${flag}`)
}

// 4) Filas concretas de Industria/Agrícola
const industriaFilas = dlist.filter((d) => idsSosp.has(d.cliente_id))
console.log(`\n=== Filas de leche a Industria/Agrícola (distribuciones): ${industriaFilas.length} ===`)
for (const d of industriaFilas.slice(0, 40)) {
  console.log(`  ${d.fecha}  ${String(d.cantidad).padStart(6)} ${d.unidad}  ${nombreCliente.get(d.cliente_id)}  $${d.precio_unitario ?? "-"}`)
}

// 5) tambo_produccion: campo destino propio (puede traer 'industria')
const { data: prod } = await sb
  .from("tambo_produccion")
  .select("fecha, turno, litros, destino, precio_litro")
  .order("fecha", { ascending: false })
  .limit(60)
const porDestinoProd = new Map()
for (const p of prod ?? []) {
  const k = p.destino ?? "(sin destino)"
  const e = porDestinoProd.get(k) ?? { filas: 0, litros: 0 }
  e.filas++; e.litros += Number(p.litros) || 0
  porDestinoProd.set(k, e)
}
console.log("\n=== tambo_produccion.destino (últimas 60 ordeñas) ===")
for (const [k, e] of porDestinoProd) console.log(`  ${e.litros.toFixed(0).padStart(7)} L  (${e.filas})  destino="${k}"`)

const prodInd = (prod ?? []).filter((p) => /industr/i.test(p.destino ?? ""))
console.log(`\n=== Ordeñas con destino "industria" (campo propio): ${prodInd.length} ===`)
for (const p of prodInd) console.log(`  ${p.fecha} ${p.turno}  ${p.litros} L  $${p.precio_litro ?? "-"}`)
