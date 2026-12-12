import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
const env = {}
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "") }
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data: escuela } = await sb.from("escuelas").select("id").limit(1).single()
const { data: materias } = await sb.from("materias").select("id, nombre, anios, anio, diseno, es_global, materia_padre_id").eq("escuela_id", escuela.id).order("nombre")
async function notas(id) { let t = 0; for (const tb of ["notas_avance","calificaciones","alumnos_materias_estado","intensificaciones"]) { const { count } = await sb.from(tb).select("*", { head: true, count: "exact" }).eq("materia_id", id); t += count ?? 0 } return t }
const out = []
for (const m of materias) out.push({ nombre: m.nombre, anios: (m.anios?.length ? m.anios : (m.anio != null ? [m.anio] : [])), diseno: m.diseno, global: m.es_global, padre: m.materia_padre_id ? true : false, notas: await notas(m.id) })
console.log(JSON.stringify(out))
