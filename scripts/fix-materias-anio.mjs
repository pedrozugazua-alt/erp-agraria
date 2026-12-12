// Backfill de `materias.anios` derivando el año de su uso real (asignaciones,
// calificaciones, notas_avance -> curso.anio_cursada). Sólo toca materias cuyo
// anio y anios están vacíos; nunca pisa datos ya cargados.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: cursos } = await sb.from("cursos").select("id, anio_cursada")
const cursoAnio = new Map(cursos.map((c) => [c.id, c.anio_cursada]))

const aniosPorMateria = new Map()
function add(materiaId, cursoId) {
  const a = cursoAnio.get(cursoId)
  if (a == null) return
  if (!aniosPorMateria.has(materiaId)) aniosPorMateria.set(materiaId, new Set())
  aniosPorMateria.get(materiaId).add(a)
}
for (const tabla of ["asignacion_docentes", "calificaciones", "notas_avance"]) {
  const { data, error } = await sb.from(tabla).select("materia_id, curso_id")
  if (error) continue
  for (const r of data) if (r.materia_id && r.curso_id) add(r.materia_id, r.curso_id)
}

const { data: materias } = await sb.from("materias").select("id, nombre, anio, anios")

let updated = 0
for (const m of materias) {
  const yaTiene = (m.anios && m.anios.length) || m.anio != null
  if (yaTiene) continue
  const set = aniosPorMateria.get(m.id)
  if (!set || !set.size) continue
  const anios = [...set].sort((a, b) => a - b)
  const { error } = await sb
    .from("materias")
    .update({ anios, anio: anios[0] })
    .eq("id", m.id)
  if (error) { console.log(`✗ ${m.nombre}: ${error.message}`); continue }
  console.log(`✓ ${m.nombre} -> [${anios.join(", ")}]`)
  updated++
}
console.log(`\nActualizadas: ${updated}`)
