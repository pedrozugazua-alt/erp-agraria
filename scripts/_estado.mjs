import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ENT = "daaecb2a-d352-4273-bf98-1478b11de134"
const { data: p } = await sb.from("postura_produccion").select("id, fecha, huevos_totales, gallinas_activas, created_at").eq("entorno_id", ENT).gte("fecha","2026-08-25").order("fecha")
console.log("PRODUCCIÓN desde 25/8:")
for (const x of p) console.log(` ${x.fecha} | aves ${x.gallinas_activas} | ${x.huevos_totales} huevos | id ${x.id.slice(0,8)}`)
const { data: d } = await sb.from("distribuciones").select("id, fecha, cantidad, es_comedor, destino_especial, observaciones").eq("entorno_id", ENT).eq("producto","Huevos").gte("fecha","2026-08-25").order("fecha")
console.log("\nDISTRIBUCIONES desde 25/8:")
for (const x of d) console.log(` ${x.fecha} | ${x.cantidad} huevos (${x.cantidad/30} maples) | ${x.es_comedor?"comedor":x.destino_especial} ${x.observaciones?"| AJUSTE":""}`)
const { data: tot } = await sb.from("postura_produccion").select("fecha").eq("entorno_id", ENT)
console.log("\ntotal registros:", tot.length)
