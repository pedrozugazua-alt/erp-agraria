// Read-only: cargas de combustible y duplicados por día + destino.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const clave = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ")

const { data } = await sb.from("combustible_cargas").select("id, escuela_id, fecha, tipo, destino, litros").order("fecha")
console.log(`Total cargas: ${data.length}`)
const m = new Map()
for (const c of data) { const k = `${c.escuela_id}|${c.fecha}|${clave(c.destino)}`; m.set(k, [...(m.get(k) ?? []), c]) }
const porDia = new Map()
for (const c of data) porDia.set(c.fecha, (porDia.get(c.fecha) ?? 0) + 1)
console.log("Días con más de una carga:", [...porDia].filter(([, n]) => n > 1).length)
for (const [k, v] of m) if (v.length > 1) console.log("DUP", k, v.map((c) => `${c.tipo} ${c.litros}L`).join(" | "))
console.log(data.slice(-10).map((c) => `${c.fecha} ${c.tipo} ${c.destino} ${c.litros}`).join("\n"))
