// Carga septiembre 2026 desde scripts/postura-septiembre-2026.json.
// Idempotente: pisa los días que ya existan con lo que dice la planilla.
// Uso: node scripts/seed-postura-septiembre.mjs [--dry]
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")
const AVES = 103   // plantel real del sistema (la planilla dice 108)
const HUEVOS_POR_MAPLE = 30

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: esc } = await sb.from("escuelas").select("id").limit(1).single()
const { data: ent } = await sb.from("entornos").select("id, nombre")
  .eq("escuela_id", esc.id).eq("tipo", "avicola_postura").single()
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id")
  .eq("escuela_id", esc.id).eq("anio", 2026).single()

const { filas } = JSON.parse(readFileSync("scripts/postura-septiembre-2026.json", "utf8"))

let creados = 0, actualizados = 0
for (const [fecha, huevos, mComedor, mKiosco, precioMaple] of filas) {
  const precioUnidad = precioMaple / HUEVOS_POR_MAPLE

  if (DRY) {
    console.log(`${fecha}: ${huevos} huevos · ${mComedor ?? 0} comedor + ${mKiosco ?? 0} kiosco`)
    continue
  }

  // Producción (upsert por fecha)
  const { data: ex } = await sb.from("postura_produccion").select("id")
    .eq("entorno_id", ent.id).eq("fecha", fecha).maybeSingle()
  if (ex) {
    await sb.from("postura_produccion")
      .update({ huevos_totales: huevos, gallinas_activas: AVES, precio_unidad: precioUnidad })
      .eq("id", ex.id)
    actualizados++
  } else {
    await sb.from("postura_produccion").insert({
      escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
      fecha, huevos_totales: huevos, gallinas_activas: AVES, precio_unidad: precioUnidad,
    })
    creados++
  }

  // Distribuciones: rehacer las del día (respetando los ajustes de inventario)
  const { data: viejas } = await sb.from("distribuciones").select("id, observaciones")
    .eq("entorno_id", ent.id).eq("producto", "Huevos").eq("fecha", fecha)
  const borrables = (viejas ?? []).filter((v) => !v.observaciones?.startsWith("Ajuste"))
  if (borrables.length) await sb.from("distribuciones").delete().in("id", borrables.map((v) => v.id))

  const base = {
    escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
    fecha, producto: "Huevos", unidad: "unidades", cliente_id: null,
    es_descarte: false, entorno_destino_id: null,
  }
  const rows = []
  if (mComedor) rows.push({ ...base, es_comedor: true, es_stock: false, destino_especial: null,
    cantidad: mComedor * HUEVOS_POR_MAPLE, precio_unitario: null })
  if (mKiosco) rows.push({ ...base, es_comedor: false, es_stock: false, destino_especial: "kiosco",
    cantidad: mKiosco * HUEVOS_POR_MAPLE, precio_unitario: precioUnidad })
  if (rows.length) await sb.from("distribuciones").insert(rows)
}

if (DRY) { console.log("\n--dry: no se escribió nada"); process.exit(0) }

console.log(`${creados} días creados · ${actualizados} actualizados`)

// Stock del entorno = saldo real
const { data: prod } = await sb.from("postura_produccion").select("huevos_totales").eq("entorno_id", ent.id)
const { data: dist } = await sb.from("distribuciones").select("cantidad")
  .eq("entorno_id", ent.id).eq("producto", "Huevos").eq("es_stock", false)
const saldo = prod.reduce((s, p) => s + p.huevos_totales, 0) - dist.reduce((s, d) => s + d.cantidad, 0)

const { data: prodHuevos } = await sb.from("productos").select("id")
  .eq("escuela_id", esc.id).ilike("nombre", "Huevos").maybeSingle()
const { data: row } = await sb.from("stock").select("id")
  .eq("entorno_id", ent.id).eq("producto_id", prodHuevos.id).maybeSingle()
if (row) await sb.from("stock").update({ cantidad: saldo, updated_at: new Date().toISOString() }).eq("id", row.id)

console.log(`saldo del gallinero: ${saldo} huevos (${(saldo / HUEVOS_POR_MAPLE).toFixed(1)} maples)`)
