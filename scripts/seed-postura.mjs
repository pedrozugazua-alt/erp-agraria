// Carga idempotente de las planillas de huevos (ene–ago 2026) a Supabase.
// Fuente: scripts/postura-2026.json (transcripción de las planillas en papel).
//
// Uso:
//   node scripts/seed-postura.mjs           → carga (idempotente por fecha)
//   node scripts/seed-postura.mjs --dry     → sólo muestra qué haría
//   node scripts/seed-postura.mjs --reset   → borra lo cargado antes de volver a cargar
//
// Mapeo planilla → sistema:
//   "Transferencia al Comedor"      → distribución es_comedor (no se vende)
//   "Transferencia a la Cooperadora"→ distribución destino_especial="kiosco" (venta)
//   "Cantidad Maples"               → derivado (huevos/30), no se carga
//   Lo que no se reparte queda como stock del entorno.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")
const RESET = process.argv.includes("--reset")
const HUEVOS_POR_MAPLE = 30

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const meses = JSON.parse(readFileSync("scripts/postura-2026.json", "utf8"))

// ── contexto: escuela / ciclo / entorno ──
const { data: esc } = await sb.from("escuelas").select("id, nombre").limit(1).single()
const escuelaId = esc.id

const { data: ciclo } = await sb
  .from("ciclos_lectivos").select("id, anio")
  .eq("escuela_id", escuelaId).eq("anio", 2026).single()
if (!ciclo) throw new Error("No existe el ciclo lectivo 2026")

const { data: entorno } = await sb
  .from("entornos").select("id, nombre")
  .eq("escuela_id", escuelaId).eq("tipo", "avicola_postura").single()
if (!entorno) throw new Error("No existe el entorno de postura")

console.log(`${esc.nombre} · ciclo ${ciclo.anio} · entorno ${entorno.nombre}`)

// ── producto "Huevos" en el catálogo ──
let productoId
{
  const { data: ex } = await sb.from("productos").select("id")
    .eq("escuela_id", escuelaId).ilike("nombre", "Huevos").maybeSingle()
  if (ex) productoId = ex.id
  else if (!DRY) {
    const { data } = await sb.from("productos")
      .insert({ escuela_id: escuelaId, nombre: "Huevos", unidad_medida: "unidades", activo: true })
      .select("id").single()
    productoId = data.id
  }
}

const fechas = meses.flatMap((m) => m.filas.map((f) => f[0])).sort()
const desde = fechas[0], hasta = fechas[fechas.length - 1]

if (RESET && !DRY) {
  const { count: cp } = await sb.from("postura_produccion")
    .delete({ count: "exact" }).eq("entorno_id", entorno.id).gte("fecha", desde).lte("fecha", hasta)
  const { count: cd } = await sb.from("distribuciones")
    .delete({ count: "exact" }).eq("entorno_id", entorno.id).eq("producto", "Huevos")
    .gte("fecha", desde).lte("fecha", hasta)
  console.log(`reset: ${cp ?? 0} producciones y ${cd ?? 0} distribuciones borradas`)
}

// Fechas ya cargadas → no las volvemos a insertar
const { data: yaCargadas } = await sb.from("postura_produccion")
  .select("fecha").eq("entorno_id", entorno.id).gte("fecha", desde).lte("fecha", hasta)
const existentes = new Set((yaCargadas ?? []).map((r) => r.fecha))

const prod = []
const dist = []
let huevosAStock = 0
const resumen = []

for (const mes of meses) {
  let hM = 0, comM = 0, kioM = 0, stockM = 0
  for (const [fecha, aves, huevos, maplesComedor, maplesKiosco, precioMaple] of mes.filas) {
    hM += huevos
    if (existentes.has(fecha)) continue

    const precioUnidad = precioMaple ? precioMaple / HUEVOS_POR_MAPLE : null
    prod.push({
      escuela_id: escuelaId,
      entorno_id: entorno.id,
      ciclo_lectivo_id: ciclo.id,
      fecha,
      huevos_totales: huevos,
      gallinas_activas: aves,
      rotos: null,
      sucios: null,
      destino: null,
      precio_unidad: precioUnidad,
      observaciones: null,
    })

    const base = {
      escuela_id: escuelaId, entorno_id: entorno.id, ciclo_lectivo_id: ciclo.id,
      fecha, producto: "Huevos", unidad: "unidades", cliente_id: null,
      es_descarte: false, entorno_destino_id: null,
    }

    const huevosComedor = (maplesComedor ?? 0) * HUEVOS_POR_MAPLE
    const huevosKiosco = (maplesKiosco ?? 0) * HUEVOS_POR_MAPLE

    if (huevosComedor > 0) {
      comM += maplesComedor
      dist.push({ ...base, es_comedor: true, es_stock: false, destino_especial: null,
        cantidad: huevosComedor, precio_unitario: null })
    }
    if (huevosKiosco > 0) {
      kioM += maplesKiosco
      dist.push({ ...base, es_comedor: false, es_stock: false, destino_especial: "kiosco",
        cantidad: huevosKiosco, precio_unitario: precioUnidad })
    }

    // Lo que no se repartió queda en el entorno
    const resto = huevos - huevosComedor - huevosKiosco
    if (resto > 0) {
      stockM += resto
      huevosAStock += resto
      dist.push({ ...base, es_comedor: false, es_stock: true, destino_especial: null,
        cantidad: resto, precio_unitario: null })
    } else if (resto < 0) {
      // Se repartió más de lo recolectado ese día (sobrante del día anterior)
      huevosAStock += resto
      stockM += resto
    }
  }
  resumen.push({ mes: mes.mes, huevos: hM, comedor: comM, kiosco: kioM, stock: stockM })
}

console.table(resumen)
console.log(`\nA insertar: ${prod.length} producciones · ${dist.length} distribuciones`)
console.log(`Saldo neto a stock del entorno: ${huevosAStock} huevos (${(huevosAStock / 30).toFixed(1)} maples)`)
if (existentes.size) console.log(`Salteadas ${existentes.size} fechas ya cargadas`)

if (DRY) { console.log("\n--dry: no se escribió nada"); process.exit(0) }
if (prod.length === 0) { console.log("\nNada para cargar."); process.exit(0) }

// ── insert por lotes ──
async function insertarEnLotes(tabla, filas, tam = 200) {
  for (let i = 0; i < filas.length; i += tam) {
    const { error } = await sb.from(tabla).insert(filas.slice(i, i + tam))
    if (error) throw new Error(`${tabla}: ${error.message}`)
    process.stdout.write(`  ${tabla} ${Math.min(i + tam, filas.length)}/${filas.length}\r`)
  }
  console.log(`  ${tabla}: ${filas.length} filas ✓            `)
}

await insertarEnLotes("postura_produccion", prod)
await insertarEnLotes("distribuciones", dist)

// ── stock del entorno ──
if (productoId && huevosAStock !== 0) {
  const { data: row } = await sb.from("stock").select("id, cantidad")
    .eq("escuela_id", escuelaId).eq("entorno_id", entorno.id).eq("producto_id", productoId).maybeSingle()
  if (row) {
    await sb.from("stock").update({ cantidad: Number(row.cantidad) + huevosAStock, updated_at: new Date().toISOString() })
      .eq("id", row.id)
  } else if (huevosAStock > 0) {
    await sb.from("stock").insert({
      escuela_id: escuelaId, entorno_id: entorno.id, producto_id: productoId, cantidad: huevosAStock,
    })
  }
  console.log(`Stock del entorno ajustado en ${huevosAStock} huevos`)
}

console.log("\nListo.")
