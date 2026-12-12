// Read-only: deriva el/los año(s) de cada materia a partir de dónde se la usa:
// asignacion_docentes, calificaciones y notas_avance (todas vía curso -> anio_cursada).
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// cursos -> anio_cursada
const { data: cursos } = await sb.from("cursos").select("id, anio_cursada")
const cursoAnio = new Map(cursos.map((c) => [c.id, c.anio_cursada]))

const aniosPorMateria = new Map() // materia_id -> Set<anio>
function add(materiaId, cursoId) {
  const a = cursoAnio.get(cursoId)
  if (a == null) return
  if (!aniosPorMateria.has(materiaId)) aniosPorMateria.set(materiaId, new Set())
  aniosPorMateria.get(materiaId).add(a)
}

for (const tabla of ["asignacion_docentes", "calificaciones", "notas_avance"]) {
  const { data, error } = await sb.from(tabla).select("materia_id, curso_id")
  if (error) { console.log(`(${tabla}: ${error.message})`); continue }
  for (const r of data) if (r.materia_id && r.curso_id) add(r.materia_id, r.curso_id)
  console.log(`${tabla}: ${data.length} filas`)
}

const { data: materias } = await sb
  .from("materias")
  .select("id, nombre, anio, anios")
  .order("nombre")

let derivables = 0, sinDato = 0
console.log("\n=== PROPUESTA ===")
for (const m of materias) {
  const yaTiene = (m.anios && m.anios.length) || m.anio != null
  if (yaTiene) continue
  const set = aniosPorMateria.get(m.id)
  if (set && set.size) {
    derivables++
    console.log(`  ${m.nombre}  ->  anios=[${[...set].sort((a,b)=>a-b).join(", ")}]`)
  } else {
    sinDato++
  }
}
console.log(`\nDerivables: ${derivables} · Sin dato en ninguna tabla: ${sinDato}`)
console.log("\n=== SIN DATO (quedarían sin año, requieren carga manual) ===")
for (const m of materias) {
  const yaTiene = (m.anios && m.anios.length) || m.anio != null
  if (yaTiene) continue
  if (!aniosPorMateria.get(m.id)?.size) console.log(`  · ${m.nombre}`)
}
