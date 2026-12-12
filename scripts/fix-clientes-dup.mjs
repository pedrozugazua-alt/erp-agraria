// Desactiva (soft-delete) los clientes duplicados de destinos que ya existen como
// entorno ("Industria") o como opción fija ("Kiosco escolar"). NO borra nada:
// los registros históricos siguen apuntando a la fila (que queda inactiva) y se
// muestran igual. Idempotente. Solo toca clientes tipo 'otro' activos.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const DUPLICADOS = ["Industria", "Kiosco"] // nombres exactos de los clientes redundantes

const { data: clientes } = await sb
  .from("clientes")
  .select("id, nombre, tipo, activo")
  .in("nombre", DUPLICADOS)
  .eq("tipo", "otro")
  .eq("activo", true)

if (!clientes?.length) { console.log("No hay clientes duplicados activos para desactivar."); process.exit(0) }

for (const c of clientes) {
  const { error } = await sb.from("clientes").update({ activo: false }).eq("id", c.id)
  if (error) console.log(`✗ ${c.nombre}: ${error.message}`)
  else console.log(`✓ desactivado cliente "${c.nombre}"  id=${c.id} (registros históricos intactos)`)
}
