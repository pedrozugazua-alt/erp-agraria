// Carga las planillas del Entorno Formativo TAMBO (marzo, abril, 1-24 mayo 2026).
// Fuente: scripts/tambo-2026.json
//
// Uso: node scripts/seed-tambo.mjs [--dry]
//
// Mapeo planilla → sistema:
//   Comedor   → distribución es_comedor (interno, sin precio)
//   Agrícola  → envío al entorno Agricultura, $500/L
//   Industria → envío al entorno Industria (interno, sin precio)
//   Kiosco    → destino_especial "kiosco", $1200/L
// La leche se acumula en el tanque: el destino de un día puede superar sus litros
// (se entrega lo juntado). El saldo rueda, igual que en el gallinero.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")
const PRECIO_AGRICOLA = 500
const PRECIO_KIOSCO = 1200

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: esc } = await sb.from("escuelas").select("id").limit(1).single()
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id")
  .eq("escuela_id", esc.id).eq("anio", 2026).single()
const { data: entornos } = await sb.from("entornos").select("id, nombre, tipo").eq("escuela_id", esc.id)

const tambo = entornos.find((e) => e.tipo === "tambo")
const agricola = entornos.find((e) => e.tipo === "agricultura")
const industria = entornos.find((e) => e.tipo === "industria")
if (!tambo) throw new Error("No existe el entorno tambo")

console.log(`Tambo: ${tambo.id}`)
console.log(`Agrícola: ${agricola?.nombre ?? "(no existe)"} · Industria: ${industria?.nombre ?? "(no existe)"}`)

const { meses } = JSON.parse(readFileSync("scripts/tambo-2026.json", "utf8"))

// Producto "Leche" en el catálogo
let productoId
{
  const { data: ex } = await sb.from("productos").select("id")
    .eq("escuela_id", esc.id).ilike("nombre", "Leche").maybeSingle()
  if (ex) productoId = ex.id
  else if (!DRY) {
    const { data } = await sb.from("productos")
      .insert({ escuela_id: esc.id, nombre: "Leche", unidad_medida: "L", activo: true })
      .select("id").single()
    productoId = data.id
  }
  console.log(`Producto Leche: ${productoId ?? "(se creará)"}`)
}

let creados = 0, salteados = 0
const distribuciones = []
let litrosTotal = 0, entregadoTotal = 0

for (const mes of meses) {
  for (const [fecha, vacas, litros, comedor, agr, ind, kiosco] of mes.filas) {
    litrosTotal += litros

    const { data: ya } = await sb.from("tambo_produccion").select("id")
      .eq("entorno_id", tambo.id).eq("fecha", fecha).maybeSingle()
    if (ya) { salteados++; continue }

    const sinLuz = litros === 0
    if (!DRY) {
      await sb.from("tambo_produccion").insert({
        escuela_id: esc.id, entorno_id: tambo.id, ciclo_lectivo_id: ciclo.id,
        fecha, turno: "total", litros,
        vacas_en_ordeño: vacas || null,
        precio_litro: null,
        observaciones: sinLuz ? "Sin luz — no se registró ordeñe" : null,
      })
    }
    creados++

    const base = {
      escuela_id: esc.id, entorno_id: tambo.id, ciclo_lectivo_id: ciclo.id,
      fecha, producto: "Leche", unidad: "L", cliente_id: null,
      es_descarte: false, es_stock: false,
    }
    if (comedor) {
      distribuciones.push({ ...base, es_comedor: true, destino_especial: null,
        entorno_destino_id: null, cantidad: comedor, precio_unitario: null })
      entregadoTotal += comedor
    }
    if (agr && agricola) {
      distribuciones.push({ ...base, es_comedor: false, destino_especial: null,
        entorno_destino_id: agricola.id, cantidad: agr, precio_unitario: PRECIO_AGRICOLA })
      entregadoTotal += agr
    }
    if (ind && industria) {
      distribuciones.push({ ...base, es_comedor: false, destino_especial: null,
        entorno_destino_id: industria.id, cantidad: ind, precio_unitario: null })
      entregadoTotal += ind
    }
    if (kiosco) {
      distribuciones.push({ ...base, es_comedor: false, destino_especial: "kiosco",
        entorno_destino_id: null, cantidad: kiosco, precio_unitario: PRECIO_KIOSCO })
      entregadoTotal += kiosco
    }
  }
}

console.log(`\nproducciones: ${creados} a crear · ${salteados} ya existían`)
console.log(`distribuciones: ${distribuciones.length}`)
console.log(`litros: ${litrosTotal} producidos · ${entregadoTotal} entregados · saldo ${litrosTotal - entregadoTotal}`)

if (DRY) { console.log("\n--dry: no se escribió nada"); process.exit(0) }
if (!distribuciones.length && !creados) { console.log("\nNada para cargar."); process.exit(0) }

for (let i = 0; i < distribuciones.length; i += 200) {
  const { error } = await sb.from("distribuciones").insert(distribuciones.slice(i, i + 200))
  if (error) throw new Error(`distribuciones: ${error.message}`)
}
console.log(`${distribuciones.length} distribuciones insertadas`)

// Stock: saldo del tambo + lo que entró a los entornos receptores
async function setStock(entornoId, delta) {
  if (!productoId || !delta) return
  const { data: row } = await sb.from("stock").select("id, cantidad")
    .eq("escuela_id", esc.id).eq("entorno_id", entornoId).eq("producto_id", productoId).maybeSingle()
  if (row) {
    await sb.from("stock").update({ cantidad: Number(row.cantidad) + delta, updated_at: new Date().toISOString() }).eq("id", row.id)
  } else if (delta > 0) {
    await sb.from("stock").insert({ escuela_id: esc.id, entorno_id: entornoId, producto_id: productoId, cantidad: delta })
  }
}

await setStock(tambo.id, litrosTotal - entregadoTotal)
const aAgricola = distribuciones.filter((d) => d.entorno_destino_id === agricola?.id).reduce((s, d) => s + d.cantidad, 0)
const aIndustria = distribuciones.filter((d) => d.entorno_destino_id === industria?.id).reduce((s, d) => s + d.cantidad, 0)
if (aAgricola) await setStock(agricola.id, aAgricola)
if (aIndustria) await setStock(industria.id, aIndustria)

console.log(`stock: tambo ${litrosTotal - entregadoTotal} L · agrícola +${aAgricola} L · industria +${aIndustria} L`)
console.log("\nListo.")
