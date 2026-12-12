// Normaliza nombres y fechas de los cuatrimestres del ciclo activo.
// NO toca ventanas_carga ni calificaciones. Idempotente.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: ciclo } = await sb.from("ciclos_lectivos").select("id, anio").eq("activo", true).maybeSingle()
const y = ciclo.anio
const objetivo = {
  1: { nombre: "1° Cuatrimestre", fecha_inicio: `${y}-03-01`, fecha_fin: `${y}-07-15` },
  2: { nombre: "2° Cuatrimestre", fecha_inicio: `${y}-07-16`, fecha_fin: `${y}-12-15` },
}

const { data: periodos } = await sb
  .from("periodos_evaluacion")
  .select("id, nombre, numero")
  .eq("ciclo_lectivo_id", ciclo.id)
  .in("numero", [1, 2])

for (const p of periodos ?? []) {
  const t = objetivo[p.numero]
  if (!t) continue
  const { error } = await sb.from("periodos_evaluacion").update(t).eq("id", p.id)
  if (error) console.log(`✗ #${p.numero}: ${error.message}`)
  else console.log(`✓ #${p.numero}  "${p.nombre}" -> "${t.nombre}"  ${t.fecha_inicio} → ${t.fecha_fin}`)
}

const { data: check } = await sb
  .from("periodos_evaluacion")
  .select("numero, nombre, fecha_inicio, fecha_fin")
  .eq("ciclo_lectivo_id", ciclo.id)
  .order("numero")
console.log("\n── estado final ──")
for (const p of check ?? []) console.log(`  #${p.numero} ${p.nombre}  ${p.fecha_inicio} → ${p.fecha_fin}`)
