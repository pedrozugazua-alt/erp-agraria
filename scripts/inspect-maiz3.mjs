import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const AGRI = "4eb2a610-12b6-45fd-8f7c-84dbaae02239", PARR = "ad3fc76a-3042-438f-b4e3-7e7e859df94c"

const { data: d1 } = await sb.from("distribuciones").select("fecha,producto,cantidad,entorno_id,entorno_destino_id").eq("entorno_id", AGRI)
console.log("Distribuciones DESDE Agricultura:", d1?.length ?? 0, JSON.stringify(d1))
const { data: d2 } = await sb.from("distribuciones").select("fecha,producto,cantidad,entorno_id").eq("entorno_destino_id", PARR)
console.log("Distribuciones HACIA Parrilleros:", d2?.length ?? 0, JSON.stringify(d2))
const { data: campanas } = await sb.from("agricola_campanas").select("id,cultivo").limit(20)
console.log("Campañas agrícolas:", JSON.stringify(campanas))
