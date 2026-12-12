// Corrige notas cargadas contra la materia homónima de OTRO año
// (ej. "Inglés" de 1°-2° usado en 6°, cuando existe "Inglés" de 3°-6°).
// Uso: node scripts/fix-materia-por-anio.mjs [--run]   (dry-run por defecto)
// Toca notas_avance y calificaciones. Si en la materia correcta ya hay una nota
// para ese alumno/instancia, no pisa: lo informa.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const RUN = process.argv.includes("--run")
const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const norm = (s) => String(s ?? "").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z]/g, "")

const { data: ciclo } = await sb.from("ciclos_lectivos").select("id").eq("activo", true).single()
const { data: cursos } = await sb.from("cursos").select("id, anio_cursada").eq("ciclo_lectivo_id", ciclo.id)
const { data: materias } = await sb.from("materias").select("id, nombre, anios, es_global")
const anioCurso = new Map(cursos.map((c) => [c.id, c.anio_cursada]))
const mat = new Map(materias.map((m) => [m.id, m]))

function destino(materiaId, anio) {
  const m = mat.get(materiaId)
  if (!m || (m.anios ?? []).includes(anio)) return null
  const c = materias.filter((x) => x.id !== m.id && !x.es_global && norm(x.nombre) === norm(m.nombre) && (x.anios ?? []).includes(anio))
  return c.length === 1 ? c[0] : null
}

async function todas(tabla, cols) {
  const out = []
  for (let f = 0; ; f += 1000) {
    const { data, error } = await sb.from(tabla).select(cols).eq("ciclo_lectivo_id", ciclo.id).range(f, f + 999)
    if (error) throw error
    out.push(...data); if (data.length < 1000) break
  }
  return out
}

const tablas = [
  { tabla: "notas_avance", cols: "id, curso_id, alumno_id, materia_id, instancia", clave: (r) => `${r.curso_id}|${r.alumno_id}|${r.instancia}` },
  { tabla: "calificaciones", cols: "id, curso_id, alumno_id, materia_id, periodo_id", clave: (r) => `${r.curso_id}|${r.alumno_id}|${r.periodo_id}` },
]

for (const { tabla, cols, clave } of tablas) {
  const rows = await todas(tabla, cols)
  const existe = new Set(rows.map((r) => `${clave(r)}|${r.materia_id}`))
  const mover = [], choques = [], resumen = {}
  for (const r of rows) {
    const d = destino(r.materia_id, anioCurso.get(r.curso_id))
    if (!d) continue
    const k = `${mat.get(r.materia_id).nombre} [${mat.get(r.materia_id).anios}] → [${d.anios}] en ${anioCurso.get(r.curso_id)}°`
    if (existe.has(`${clave(r)}|${d.id}`)) { choques.push(r); continue }
    mover.push({ id: r.id, materia_id: d.id })
    resumen[k] = (resumen[k] ?? 0) + 1
  }
  console.log(`\n== ${tabla}: ${mover.length} a mover · ${choques.length} con nota ya cargada en la materia correcta`)
  for (const [k, n] of Object.entries(resumen)) console.log(`   ${n.toString().padStart(4)}  ${k}`)
  if (RUN) {
    for (const m of mover) {
      const { error } = await sb.from(tabla).update({ materia_id: m.materia_id }).eq("id", m.id)
      if (error) { console.error("   ERROR", m.id, error.message); break }
    }
    console.log(`   ✓ movidas ${mover.length}`)
  }
}
if (!RUN) console.log("\n(dry-run: agregá --run para aplicar)")
