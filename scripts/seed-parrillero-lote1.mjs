// Carga el Lote 1 de parrilleros (planilla "Cría de Pollos Parrilleros — Resultados Lote N° 1").
// Uso: node scripts/seed-parrillero-lote1.mjs [--dry]
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: esc } = await sb.from("escuelas").select("id").limit(1).single()
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id").eq("escuela_id", esc.id).eq("anio", 2026).single()
const { data: ent } = await sb.from("entornos").select("id").eq("escuela_id", esc.id).eq("tipo", "avicola_parrillero").single()

// ── Datos de la planilla ──
const LOTE = {
  nombre: "Lote 1",
  proveedor: "Jusena (Garcia)",
  fecha_ingreso: "2026-02-02",
  cantidad_inicial: 250,
  costo_pollos_bb: 345000,
  costo_sanitarios: 500,
  costo_transporte: 15000,
  costo_otros: null,   // $1.206.100 del margen es el TOTAL de costos (BB+alimento+sanitarios+transporte), no un costo extra
  observaciones: "Faena aprox. 3/4/26 (60 dias). Planilla: ingresaron 250, murieron 157, se faenaron 93. Conversion alimenticia 4,3 kg alimento / 1 kg carne.",
}

// Faenas reales: fecha, dias de crianza, cantidad, promedio kg/ave
const FAENAS = [
  { fecha: "2026-04-08", dias: 65, cantidad: 42, promKg: 2.950 },
  { fecha: "2026-04-15", dias: 72, cantidad: 30, promKg: 3.202 },
  { fecha: "2026-04-22", dias: 78, cantidad: 21, promKg: 2.912 },
]
const PRECIO_KG = 5000
const MORTANDAD = 157
const ALIMENTO_KG = 1208
const ALIMENTO_PRECIO_KG = 700

// Registro de faenas al comedor (tabla superior de la planilla)
const A_COMEDOR = { fecha: "2026-03-09", cantidad: 20, pesoKg: 38.83 }

const totalFaenados = FAENAS.reduce((s, f) => s + f.cantidad, 0)
const pesoTotal = FAENAS.reduce((s, f) => s + f.cantidad * f.promKg, 0)
// Promedio ponderado por cantidad de aves (no promedio simple de los promedios)
const promPonderadoKg = pesoTotal / totalFaenados
const diasPonderados = FAENAS.reduce((s, f) => s + f.cantidad * f.dias, 0) / totalFaenados

console.log(`Lote 1 — ${LOTE.cantidad_inicial} pollos, ingreso ${LOTE.fecha_ingreso}`)
console.log(`faenados: ${totalFaenados} · mortandad: ${MORTANDAD} · suman ${totalFaenados + MORTANDAD}`)
console.log(`peso total: ${pesoTotal.toFixed(2)} kg`)
console.log(`promedio ponderado: ${promPonderadoKg.toFixed(3)} kg/ave  (planilla: 3,023)`)
console.log(`dias ponderados: ${diasPonderados.toFixed(3)}  (planilla: 70,418)`)

if (DRY) { console.log("\n--dry: no se escribio nada"); process.exit(0) }

// ── 1. Lote ──
const { data: ya } = await sb.from("parrillero_lotes").select("id")
  .eq("entorno_id", ent.id).eq("nombre", LOTE.nombre).maybeSingle()
let loteId = ya?.id
if (loteId) {
  console.log("\nel Lote 1 ya existe, se actualiza")
  await sb.from("parrillero_lotes").update({
    proveedor: LOTE.proveedor, fecha_ingreso: LOTE.fecha_ingreso,
    cantidad_inicial: LOTE.cantidad_inicial, costo_pollos_bb: LOTE.costo_pollos_bb,
    costo_sanitarios: LOTE.costo_sanitarios, costo_transporte: LOTE.costo_transporte,
    costo_otros: LOTE.costo_otros, observaciones: LOTE.observaciones,
    estado: "faenado", fecha_cierre: FAENAS[FAENAS.length - 1].fecha,
  }).eq("id", loteId)
} else {
  const { data, error } = await sb.from("parrillero_lotes").insert({
    escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
    ...LOTE, estado: "faenado", fecha_cierre: FAENAS[FAENAS.length - 1].fecha,
  }).select("id").single()
  if (error) throw new Error(`lote: ${error.message}`)
  loteId = data.id
  console.log("\nLote 1 creado:", loteId)
}

// ── 2. Mortandad (registro unico) ──
const { data: mortYa } = await sb.from("parrillero_mortalidad").select("id").eq("lote_id", loteId)
if (mortYa?.length) await sb.from("parrillero_mortalidad").delete().eq("lote_id", loteId)
await sb.from("parrillero_mortalidad").insert({
  escuela_id: esc.id, lote_id: loteId,
  fecha: FAENAS[FAENAS.length - 1].fecha,
  cantidad: MORTANDAD,
  causa: "mortandad acumulada",
  observaciones: "Mortandad total del lote segun planilla (no se registro dia a dia).",
})
console.log(`mortandad: ${MORTANDAD} aves`)

// ── 3. Faenas ──
const { data: faenaYa } = await sb.from("parrillero_faenas").select("id").eq("lote_id", loteId)
if (faenaYa?.length) await sb.from("parrillero_faenas").delete().eq("lote_id", loteId)

const filasFaena = FAENAS.map((f) => {
  const pesoKg = Math.round(f.cantidad * f.promKg * 1000) / 1000
  const alComedor = f.fecha === FAENAS[0].fecha ? A_COMEDOR.cantidad : 0
  return {
    escuela_id: esc.id, lote_id: loteId, fecha_faena: f.fecha,
    cantidad_faenados: f.cantidad,
    peso_vivo_total_kg: pesoKg,
    peso_canal_total_kg: pesoKg,
    // El destino real (comedor vs kiosco) se detalla en las distribuciones.
    destino: "venta",
    precio_kg: PRECIO_KG,
    observaciones: `${f.dias} dias de crianza · ${f.promKg.toFixed(3)} kg/ave promedio` +
      (alComedor ? ` · ${alComedor} aves al comedor (${A_COMEDOR.pesoKg} kg) el ${A_COMEDOR.fecha}` : ""),
  }
})
const { error: eF } = await sb.from("parrillero_faenas").insert(filasFaena)
if (eF) throw new Error(`faenas: ${eF.message}`)
console.log(`faenas: ${FAENAS.length} registros · ${totalFaenados} aves · ${pesoTotal.toFixed(2)} kg`)

// ── 4. Alimento consumido ──
const { data: alimYa } = await sb.from("parrillero_alimentacion").select("id").eq("lote_id", loteId)
if (alimYa?.length) await sb.from("parrillero_alimentacion").delete().eq("lote_id", loteId)
await sb.from("parrillero_alimentacion").insert({
  escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id, lote_id: loteId,
  fecha: LOTE.fecha_ingreso, tipo_alimento: "Balanceado",
  kg_alimento: ALIMENTO_KG, costo_total: ALIMENTO_KG * ALIMENTO_PRECIO_KG,
  observaciones: `Total del lote segun planilla · $${ALIMENTO_PRECIO_KG}/kg · conversion 4,3:1`,
})
console.log(`alimento: ${ALIMENTO_KG} kg · $${(ALIMENTO_KG * ALIMENTO_PRECIO_KG).toLocaleString("es-AR")}`)

// ── 5. Distribuciones: comedor + venta ──
const { data: distYa } = await sb.from("distribuciones").select("id")
  .eq("entorno_id", ent.id).eq("producto", "Pollo")
  .gte("fecha", "2026-03-01").lte("fecha", "2026-04-30")
if (distYa?.length) await sb.from("distribuciones").delete().in("id", distYa.map((d) => d.id))

const base = {
  escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
  producto: "Pollo", unidad: "kg", cliente_id: null,
  es_descarte: false, es_stock: false, entorno_destino_id: null,
}
const dist = [{
  ...base, fecha: A_COMEDOR.fecha, es_comedor: true, destino_especial: null,
  cantidad: A_COMEDOR.pesoKg, precio_unitario: null,
  observaciones: `${A_COMEDOR.cantidad} pollos al comedor escolar`,
}]
for (const f of filasFaena) {
  const aComedor = f.fecha_faena === FAENAS[0].fecha ? A_COMEDOR.pesoKg : 0
  const aVenta = Math.round((f.peso_canal_total_kg - aComedor) * 100) / 100
  if (aVenta > 0) {
    dist.push({
      ...base, fecha: f.fecha_faena, es_comedor: false, destino_especial: "kiosco",
      cantidad: aVenta, precio_unitario: PRECIO_KG,
      observaciones: `Venta de faena del ${f.fecha_faena}`,
    })
  }
}
const { error: eD } = await sb.from("distribuciones").insert(dist)
if (eD) throw new Error(`distribuciones: ${eD.message}`)
const kgVenta = dist.filter((d) => !d.es_comedor).reduce((s, d) => s + d.cantidad, 0)
console.log(`distribuciones: ${A_COMEDOR.pesoKg} kg comedor · ${kgVenta.toFixed(2)} kg venta ($${Math.round(kgVenta * PRECIO_KG).toLocaleString("es-AR")})`)

const kgSaldo = Math.round((pesoTotal - A_COMEDOR.pesoKg - kgVenta) * 100) / 100
console.log(`\nsaldo del lote: ${kgSaldo} kg (producido ${pesoTotal.toFixed(2)} − comedor ${A_COMEDOR.pesoKg} − venta ${kgVenta.toFixed(2)})`)
console.log("\nListo.")
