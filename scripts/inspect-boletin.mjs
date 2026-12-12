// Read-only: verifica que haya notas_avance y muestra un boletín de ejemplo.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { count } = await sb.from("notas_avance").select("*", { count: "exact", head: true })
console.log(`notas_avance: ${count} filas`)

const { data: sample } = await sb
  .from("notas_avance")
  .select("alumno_id, curso_id, materia_id, instancia, valoracion, alumnos(nombre, apellido), materias(nombre)")
  .not("valoracion", "is", null)
  .limit(1)

if (!sample?.length) { console.log("Sin notas con valoración."); process.exit(0) }
const ej = sample[0]
console.log(`\nEjemplo alumno: ${ej.alumnos?.apellido}, ${ej.alumnos?.nombre} (${ej.alumno_id})`)

const { data: rows } = await sb
  .from("notas_avance")
  .select("materia_id, instancia, valoracion, materias(nombre)")
  .eq("curso_id", ej.curso_id)
  .eq("alumno_id", ej.alumno_id)

const porMat = {}
for (const r of rows ?? []) {
  porMat[r.materias?.nombre ?? r.materia_id] ??= {}
  porMat[r.materias?.nombre ?? r.materia_id][r.instancia] = r.valoracion
}
console.log(`Materias con avance: ${Object.keys(porMat).length}`)
for (const [mat, inst] of Object.entries(porMat).slice(0, 8)) {
  console.log(`  ${mat}: ${JSON.stringify(inst)}`)
}
console.log(`\nURL de prueba: /boletin/${ej.alumno_id}`)
