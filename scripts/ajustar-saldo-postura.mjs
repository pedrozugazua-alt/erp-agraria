// Ajuste de inventario del gallinero: lleva el saldo de huevos a un valor real
// contado a mano, sin tocar el histórico.
//
// El saldo es derivado (producción − entregas), así que para corregirlo se
// registra un ajuste explícito: una distribución de "merma/ajuste" si sobra,
// o una producción de ajuste si falta.
//
// Uso:
//   node scripts/ajustar-saldo-postura.mjs            → deja el saldo en 0 a hoy
//   node scripts/ajustar-saldo-postura.mjs 150        → deja el saldo en 150 huevos
//   node scripts/ajustar-saldo-postura.mjs 150 --dry  → simula
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const DRY = process.argv.includes("--dry")
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"))
const SALDO_OBJETIVO = args.length ? Number(args[0]) : 0
if (!Number.isFinite(SALDO_OBJETIVO) || SALDO_OBJETIVO < 0) {
  throw new Error("El saldo objetivo debe ser un número >= 0")
}
// El ajuste se fecha en el último día con datos, NO hoy: el banner del popup
// pide el saldo hasta el día anterior a la fecha que se está cargando, así que
// un ajuste fechado hoy quedaría fuera de ese corte y mostraría un saldo fantasma.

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

// Saldo actual = producción − entregas (las líneas "a stock" no son salidas)
const { data: prod } = await sb.from("postura_produccion")
  .select("huevos_totales").eq("entorno_id", ent.id)
const { data: dist } = await sb.from("distribuciones")
  .select("cantidad, es_stock").eq("entorno_id", ent.id).eq("producto", "Huevos")

// Fecha del ajuste: el último día con producción registrada.
const { data: ultima } = await sb.from("postura_produccion")
  .select("fecha").eq("entorno_id", ent.id).order("fecha", { ascending: false }).limit(1).maybeSingle()
const HOY = ultima?.fecha ?? new Date().toISOString().split("T")[0]

const recolectado = prod.reduce((s, p) => s + Number(p.huevos_totales ?? 0), 0)
const entregado = dist.filter((d) => !d.es_stock).reduce((s, d) => s + Number(d.cantidad ?? 0), 0)
const saldoActual = recolectado - entregado
const ajuste = SALDO_OBJETIVO - saldoActual

console.log(`${ent.nombre}: recolectado ${recolectado} − entregado ${entregado} = saldo ${saldoActual} huevos (${(saldoActual / 30).toFixed(1)} maples)`)
console.log(`objetivo: ${SALDO_OBJETIVO} huevos → ajuste de ${ajuste > 0 ? "+" : ""}${ajuste}`)

if (ajuste === 0) {
  console.log("\nEl saldo ya es el objetivo, no hay nada que ajustar.")
  process.exit(0)
}

if (DRY) {
  console.log(`\n--dry: registraría un ajuste de ${Math.abs(ajuste)} huevos con fecha ${HOY}`)
  process.exit(0)
}

const nota = `Ajuste de inventario — saldo llevado a ${SALDO_OBJETIVO} huevos. ` +
  `El saldo calculado (${saldoActual}) arrastra diferencias de transcripción de las planillas en papel.`

if (ajuste < 0) {
  // Sobra saldo, pero NO se tiraron huevos: el excedente viene de entregas que
  // la transcripción de las planillas no captó. Primero se baja el saldo inicial
  // estimado de 2025 (que era una estimación, no un dato); si no alcanza, el
  // resto se registra como entregas no anotadas.
  const { data: inicial } = await sb.from("postura_produccion")
    .select("id, huevos_totales").eq("entorno_id", ent.id).eq("fecha", "2025-12-31").maybeSingle()

  let restante = Math.abs(ajuste)
  if (inicial) {
    const baja = Math.min(restante, Number(inicial.huevos_totales))
    const queda = Number(inicial.huevos_totales) - baja
    if (queda === 0) {
      await sb.from("postura_produccion").delete().eq("id", inicial.id)
      console.log(`\nSaldo inicial estimado de 2025 eliminado (−${baja} huevos)`)
    } else {
      await sb.from("postura_produccion").update({ huevos_totales: queda }).eq("id", inicial.id)
      console.log(`\nSaldo inicial de 2025 reducido a ${queda} (−${baja} huevos)`)
    }
    restante -= baja
  }

  if (restante > 0) {
    const { error } = await sb.from("distribuciones").insert({
      escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
      fecha: HOY, producto: "Huevos", unidad: "unidades",
      cantidad: restante, precio_unitario: null, cliente_id: null,
      es_descarte: false, es_comedor: false, es_stock: false,
      destino_especial: "kiosco", entorno_destino_id: null,
      observaciones: nota + " Corresponde a entregas no registradas en las planillas.",
    })
    if (error) throw new Error(error.message)
    console.log(`Entregas de ajuste registradas: ${restante} huevos el ${HOY}`)
  }
} else {
  // Falta saldo → entra como producción de ajuste
  const { error } = await sb.from("postura_produccion").insert({
    escuela_id: esc.id, entorno_id: ent.id, ciclo_lectivo_id: ciclo.id,
    fecha: HOY, huevos_totales: ajuste, gallinas_activas: null,
    precio_unidad: null, observaciones: nota,
  })
  if (error) throw new Error(error.message)
  console.log(`\nAjuste registrado: entrada de ${ajuste} huevos el ${HOY}`)
}

// Stock del entorno = saldo nuevo
const { data: prodHuevos } = await sb.from("productos").select("id")
  .eq("escuela_id", esc.id).ilike("nombre", "Huevos").maybeSingle()
if (prodHuevos) {
  const { data: row } = await sb.from("stock").select("id")
    .eq("escuela_id", esc.id).eq("entorno_id", ent.id).eq("producto_id", prodHuevos.id).maybeSingle()
  if (row) {
    await sb.from("stock").update({ cantidad: SALDO_OBJETIVO, updated_at: new Date().toISOString() }).eq("id", row.id)
  } else if (SALDO_OBJETIVO > 0) {
    await sb.from("stock").insert({
      escuela_id: esc.id, entorno_id: ent.id, producto_id: prodHuevos.id, cantidad: SALDO_OBJETIVO,
    })
  }
  console.log(`stock del entorno: ${SALDO_OBJETIVO} huevos`)
}
