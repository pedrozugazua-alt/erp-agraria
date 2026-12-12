// Read-only: ¿existen las tablas de los módulos que dependen de una migración?
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const checks = {
  "Plagas (20260611_plagas.sql)":            ["plagas_trampas", "plagas_inspecciones"],
  "Industria (20260619_industria.sql)":       ["industria_elaboraciones", "industria_recetas", "industria_insumos"],
  "Canjes/Alimento (20260624_canjes_alimento.sql)": ["canjes"],
  "Horarios/Grupos (20260623_horarios_grupos.sql)": ["grupos"],
  "Ventanas de carga (20260701)":             ["ventanas_carga"],
}

for (const [label, tablas] of Object.entries(checks)) {
  const estados = []
  for (const t of tablas) {
    const { error } = await sb.from(t).select("*", { head: true, count: "exact" }).limit(1)
    estados.push(`${t}:${error ? (/(does not exist|schema cache|find the table)/i.test(error.message) ? "NO EXISTE" : "?") : "ok"}`)
  }
  console.log(`${label}\n   ${estados.join("  ·  ")}`)
}
