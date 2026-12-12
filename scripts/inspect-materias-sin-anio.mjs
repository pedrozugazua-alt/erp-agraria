// Read-only: lista materias del catálogo sin ningún año (anio null y anios vacío).
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data, error } = await sb
  .from("materias")
  .select("id, nombre, codigo, anio, anios, campo, escuela_id")
  .order("nombre")
if (error) { console.error(error); process.exit(1) }

const total = data.length
const sinAnio = data.filter((m) => m.anio == null && (!m.anios || m.anios.length === 0))
const conArray = data.filter((m) => m.anios && m.anios.length > 0)

console.log(`Total materias: ${total}`)
console.log(`Con array anios: ${conArray.length}`)
console.log(`Sin NINGÚN año (anio null + anios vacío): ${sinAnio.length}\n`)
for (const m of sinAnio) {
  console.log(`  · ${m.nombre}${m.codigo ? ` [${m.codigo}]` : ""}  campo=${m.campo ?? "—"}  id=${m.id}`)
}

// Mostrar distintos escuela_id por si hay más de una escuela
const escuelas = [...new Set(data.map((m) => m.escuela_id))]
console.log(`\nEscuelas con materias: ${escuelas.length} → ${escuelas.join(", ")}`)
