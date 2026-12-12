// Read-only: cuenta docentes (user_roles) y asignaciones por escuela.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const ROLES = ["directora", "jefe_area", "maestro_seccion", "docente", "preceptora", "equipo_orientacion", "administrativo"]

const { data: roles, error: e1 } = await sb
  .from("user_roles")
  .select("rol, activo, escuela_id, profiles(nombre, apellido)")
  .eq("activo", true)
if (e1) { console.error("user_roles:", e1.message) }

const porRol = {}
for (const r of roles ?? []) porRol[r.rol] = (porRol[r.rol] ?? 0) + 1
console.log("=== user_roles activos por rol ===")
console.log(porRol)

const docentes = (roles ?? []).filter((r) => ROLES.includes(r.rol))
console.log(`\nPosibles docentes (roles académicos): ${docentes.length}`)
for (const d of docentes) console.log(`  - [${d.rol}] ${d.profiles?.apellido ?? "?"}, ${d.profiles?.nombre ?? "?"}`)

const { count: asigCount, error: e2 } = await sb
  .from("asignacion_docentes")
  .select("*", { count: "exact", head: true })
if (e2) console.error("\nasignacion_docentes:", e2.message)
else console.log(`\n=== asignacion_docentes: ${asigCount} filas ===`)

const { count: matCount } = await sb.from("materias").select("*", { count: "exact", head: true })
console.log(`materias: ${matCount}`)
const { count: cursoCount } = await sb.from("cursos").select("*", { count: "exact", head: true })
console.log(`cursos: ${cursoCount}`)
