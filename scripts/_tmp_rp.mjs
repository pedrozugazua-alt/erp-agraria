import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
const env = {}; for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "") }
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data: an } = await sb.from("porcinos_animales").select("id, caravana, categoria, activo, parto_id, madre_id, motivo_baja, fecha_baja")
const car = new Map(an.map(a => [a.id, a.caravana]))
const { data: rep } = await sb.from("porcinos_reproduccion").select("*").order("created_at")
const ids = new Set(rep.map(r => r.id))
for (const r of rep) {
  const hijos = an.filter(a => a.parto_id === r.id)
  console.log(`madre=${car.get(r.madre_id)} serv=${r.fecha_servicio ?? "-"} parto=${r.fecha_parto_real ?? "-"} vivos=${r.cantidad_nacidos_vivos ?? "-"} diag=${r.resultado_diagnostico ?? "-"} | lechones ${hijos.length} (${hijos.filter(h => h.activo).length} vivos)`)
}
const huerf = an.filter(a => a.parto_id && !ids.has(a.parto_id))
const sinParto = an.filter(a => a.categoria === "lechon" && !a.parto_id)
console.log("\nlechones con parto inexistente:", huerf.length, huerf.slice(0, 20).map(a => `${a.caravana}(${a.activo ? "vivo" : "baja"}, madre ${car.get(a.madre_id)})`).join(", "))
console.log("lechones sin parto:", sinParto.map(a => `${a.caravana}(${a.activo ? "vivo" : "baja"})`).join(", "))
console.log("activos por categoría:", JSON.stringify(an.filter(a => a.activo).reduce((o, a) => (o[a.categoria] = (o[a.categoria] ?? 0) + 1, o), {})))
const { data: tareas } = await sb.from("tareas_programadas").select("id, titulo, individuo_id, individuo_tipo, completada").eq("individuo_tipo", "porcinos_parto")
const huerfTareas = (tareas ?? []).filter(t => t.individuo_id && !ids.has(t.individuo_id))
console.log("tareas de partos borrados:", huerfTareas.length, huerfTareas.map(t => t.titulo).join(" | "))
