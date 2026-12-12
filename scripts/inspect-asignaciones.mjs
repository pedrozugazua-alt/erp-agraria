// Read-only: sondea qué columnas existen en tablas vacías probándolas una a una.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

async function probe(tabla, candidatas) {
  console.log(`\n=== ${tabla} ===`)
  const existen = []
  for (const col of candidatas) {
    const { error } = await sb.from(tabla).select(col).limit(1)
    if (!error) existen.push(col)
    else if (!/does not exist|could not find/i.test(error.message)) console.log(`  (${col}: ${error.message})`)
  }
  console.log("columnas existentes:", existen.join(", "))
}

await probe("asignacion_docentes", [
  "id", "escuela_id", "ciclo_lectivo_id", "curso_id", "materia_id", "docente_id", "created_at",
  "grupo_id", "dia", "dia_semana", "hora_inicio", "hora_fin", "horario", "modulo", "aula", "carga_horaria",
])
await probe("grupos", [
  "id", "escuela_id", "ciclo_lectivo_id", "curso_id", "materia_id", "nombre", "created_at",
  "anio_cursada", "division", "docente_id", "tipo",
])
