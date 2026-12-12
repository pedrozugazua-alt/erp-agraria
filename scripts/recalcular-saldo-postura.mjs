// Recalcula el saldo rodante de huevos del gallinero.
//   - Elimina las filas "es_stock" diarias (no son entregas: los huevos se quedan).
//   - Deja el stock del entorno igual al saldo real (recolectado − entregado).
//   - Reporta los días en que el saldo acumulado da negativo, para revisar contra el papel.
// Uso: node scripts/recalcular-saldo-postura.mjs [--dry]
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")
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

// 1. Las filas es_stock no son entregas — se van.
const { data: filasStock } = await sb.from("distribuciones").select("id, cantidad")
  .eq("entorno_id", ent.id).eq("producto", "Huevos").eq("es_stock", true)
console.log(`filas "a stock" a eliminar: ${filasStock?.length ?? 0} (${(filasStock ?? []).reduce((s, r) => s + r.cantidad, 0)} huevos)`)
if (!DRY && filasStock?.length) {
  const { error } = await sb.from("distribuciones").delete().in("id", filasStock.map((r) => r.id))
  if (error) throw new Error(error.message)
}

// 2. Saldo inicial: el gallinero venía con huevos de 2025 (en enero se entregaban
//    3 maples/día recolectando ~82). Se registra como una producción del 31/12/2025
//    para que el saldo rodante arranque bien.
const SALDO_INICIAL = 309
const FECHA_INICIAL = "2025-12-31"
{
  const { data: ya } = await sb.from("postura_produccion").select("id")
    .eq("entorno_id", ent.id).eq("fecha", FECHA_INICIAL).maybeSingle()
  if (ya) {
    console.log(`
saldo inicial ya cargado en ${FECHA_INICIAL}`)
  } else if (!DRY) {
    const { data: ciclo } = await sb.from("ciclos_lectivos").select("id")
      .eq("escuela_id", esc.id).eq("anio", 2026).single()
    const { error } = await sb.from("postura_produccion").insert({
      escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
      fecha: FECHA_INICIAL, huevos_totales: SALDO_INICIAL, gallinas_activas: null,
      precio_unidad: null,
      observaciones: "Saldo inicial — huevos en existencia al cierre de 2025 (arrastre previo a la planilla)",
    })
    if (error) throw new Error(error.message)
    console.log(`
saldo inicial de ${SALDO_INICIAL} huevos cargado en ${FECHA_INICIAL}`)
  } else {
    console.log(`
--dry: cargaría saldo inicial de ${SALDO_INICIAL} huevos en ${FECHA_INICIAL}`)
  }
}

// 3. Saldo rodante día a día
const { data: prod } = await sb.from("postura_produccion")
  .select("fecha, huevos_totales").eq("entorno_id", ent.id).order("fecha")
const { data: dist } = await sb.from("distribuciones")
  .select("fecha, cantidad, es_stock").eq("entorno_id", ent.id).eq("producto", "Huevos")

const entregas = new Map()
for (const d of dist) {
  if (d.es_stock) continue
  entregas.set(d.fecha, (entregas.get(d.fecha) ?? 0) + Number(d.cantidad))
}

let saldo = 0
const negativos = []
for (const p of prod) {
  saldo += Number(p.huevos_totales) - (entregas.get(p.fecha) ?? 0)
  if (saldo < 0) negativos.push({ fecha: p.fecha, saldo })
}

console.log(`\nsaldo final: ${saldo} huevos = ${Math.floor(saldo / HUEVOS_POR_MAPLE)} maples + ${saldo % HUEVOS_POR_MAPLE} sueltos`)

if (negativos.length) {
  console.log(`\n⚠ ${negativos.length} días con saldo negativo (se entregó más de lo disponible).`)
  const porMes = {}
  for (const n of negativos) {
    const m = n.fecha.slice(0, 7)
    porMes[m] = porMes[m] ?? { dias: 0, peor: 0 }
    porMes[m].dias++
    porMes[m].peor = Math.min(porMes[m].peor, n.saldo)
  }
  console.log("  mes      días  peor saldo")
  for (const [m, v] of Object.entries(porMes)) {
    console.log(`  ${m}  ${String(v.dias).padStart(5)}  ${String(v.peor).padStart(10)}`)
  }
  console.log("  → revisá esos meses contra la planilla en papel (maples mal transcriptos).")
}

// 4. Stock del entorno = saldo
if (!DRY) {
  const { data: prodHuevos } = await sb.from("productos").select("id")
    .eq("escuela_id", esc.id).ilike("nombre", "Huevos").maybeSingle()
  if (prodHuevos) {
    const { data: row } = await sb.from("stock").select("id")
      .eq("escuela_id", esc.id).eq("entorno_id", ent.id).eq("producto_id", prodHuevos.id).maybeSingle()
    if (row) {
      await sb.from("stock").update({ cantidad: saldo, updated_at: new Date().toISOString() }).eq("id", row.id)
    } else {
      await sb.from("stock").insert({ escuela_id: esc.id, entorno_id: ent.id, producto_id: prodHuevos.id, cantidad: saldo })
    }
    console.log(`\nstock de ${ent.nombre} seteado en ${saldo} huevos`)
  }
} else {
  console.log("\n--dry: no se escribió nada")
}
