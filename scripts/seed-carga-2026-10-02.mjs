// Carga del 29/9 al 2/10/2026 (lo que mandó Pedro el 4/10):
//   · Huevos: saldo de la oficina en 0 al 28/9 y arranca de nuevo con 29/9 → 2/10.
//   · Leche: 26/9 → 2/10 (8 vacas, ordeñe de la mañana), kiosco lo indicado y el resto a Agrícola.
//     Antes corrige salidas mal fechadas del tambo (ver "Correcciones").
//   · Agricultura: dos labores en el Lote 3.
// Idempotente: re-correrlo no duplica nada.
// Uso: node scripts/seed-carga-2026-10-02.mjs [--dry]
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
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id").eq("escuela_id", esc.id).eq("anio", 2026).single()
const { data: entornos } = await sb.from("entornos").select("id, tipo").eq("escuela_id", esc.id)
const tambo = entornos.find((e) => e.tipo === "tambo")
const postura = entornos.find((e) => e.tipo === "avicola_postura")
const agricultura = entornos.find((e) => e.tipo === "agricultura")
const { data: cliAgricola } = await sb.from("clientes").select("id").eq("escuela_id", esc.id).eq("nombre", "Agrícola").single()

function check(error, que) { if (error) throw new Error(`${que}: ${error.message}`) }

async function productoId(nombre) {
  const { data } = await sb.from("productos").select("id").eq("escuela_id", esc.id).ilike("nombre", nombre).single()
  return data.id
}
async function sumarStock(entornoId, nombre, delta) {
  if (!delta || DRY) return
  const pid = await productoId(nombre)
  const { data: row } = await sb.from("stock").select("id, cantidad")
    .eq("escuela_id", esc.id).eq("entorno_id", entornoId).eq("producto_id", pid).maybeSingle()
  if (row) {
    const { error } = await sb.from("stock").update({ cantidad: Number(row.cantidad) + delta, updated_at: new Date().toISOString() }).eq("id", row.id)
    check(error, "stock")
  } else {
    const { error } = await sb.from("stock").insert({ escuela_id: esc.id, entorno_id: entornoId, producto_id: pid, cantidad: delta })
    check(error, "stock")
  }
}

// ═════════════════════════════════════════════ LECHE
console.log("── LECHE")

// Correcciones. Se detectaron por la hora de creación (mismo segundo que su producción):
//  · 19/9 y 20/9 se cargaron con fecha 26/9 y 27/9 y después se editó la fecha de la
//    producción; las salidas quedaron en la fecha vieja → vuelven a su día.
//  · 28/9: salidas de una producción que se borró (era un primer intento del 25/9,
//    que se recargó bien un minuto después) → se eliminan.
const ANTES_DE_ESTA_CARGA = "2026-10-01"
{
  const { data: d26 } = await sb.from("distribuciones").select("id").eq("entorno_id", tambo.id)
    .eq("fecha", "2026-09-26").eq("es_comedor", true).eq("cantidad", 50).lt("created_at", ANTES_DE_ESTA_CARGA)
  const { data: d27 } = await sb.from("distribuciones").select("id").eq("entorno_id", tambo.id)
    .eq("fecha", "2026-09-27").eq("cliente_id", cliAgricola.id).eq("cantidad", 40).lt("created_at", ANTES_DE_ESTA_CARGA)
  const { data: d28 } = await sb.from("distribuciones").select("id, cantidad").eq("entorno_id", tambo.id)
    .eq("fecha", "2026-09-28").lt("created_at", ANTES_DE_ESTA_CARGA)

  console.log(`corrige: ${d26.length} salida 26/9→19/9 · ${d27.length} salida 27/9→20/9 · ${d28.length} salidas huérfanas del 28/9 a borrar`)
  if (!DRY) {
    if (d26.length) check((await sb.from("distribuciones").update({ fecha: "2026-09-19" }).in("id", d26.map((x) => x.id))).error, "mover 26/9")
    if (d27.length) check((await sb.from("distribuciones").update({ fecha: "2026-09-20" }).in("id", d27.map((x) => x.id))).error, "mover 27/9")
    if (d28.length) {
      check((await sb.from("distribuciones").delete().in("id", d28.map((x) => x.id))).error, "borrar 28/9")
      // esas salidas habían descontado del tanque
      await sumarStock(tambo.id, "Leche", d28.reduce((s, x) => s + Number(x.cantidad), 0))
    }
  }
}

// [fecha, litros, kiosco] — 8 vacas, ordeñe de la mañana; lo que no va al kiosco va a Agrícola
const LECHE = [
  ["2026-09-26", 50, 25],
  ["2026-09-27", 55, 0],
  ["2026-09-28", 60, 29],
  ["2026-09-29", 40, 0],
  ["2026-09-30", 55, 0],
  ["2026-10-01", 65, 0],
  ["2026-10-02", 60, 13],
]
{
  let deltaTanque = 0
  for (const [fecha, litros, kiosco] of LECHE) {
    const agricola = litros - kiosco
    const { data: ya } = await sb.from("tambo_produccion").select("id").eq("entorno_id", tambo.id).eq("fecha", fecha).maybeSingle()
    if (ya) { console.log(`${fecha}: ya cargado, se saltea`); continue }
    console.log(`${fecha}: ${litros} L → kiosco ${kiosco} · Agrícola ${agricola}`)
    if (DRY) continue

    check((await sb.from("tambo_produccion").insert({
      escuela_id: esc.id, entorno_id: tambo.id, ciclo_lectivo_id: ciclo.id,
      fecha, turno: "mañana", litros, vacas_en_ordeño: 8, precio_litro: null, observaciones: null,
    })).error, `producción ${fecha}`)

    const base = {
      escuela_id: esc.id, entorno_id: tambo.id, ciclo_lectivo_id: ciclo.id, fecha,
      producto: "Leche", unidad: "L", es_descarte: false, es_stock: false, es_comedor: false, entorno_destino_id: null,
    }
    const rows = []
    if (kiosco) rows.push({ ...base, cliente_id: null, destino_especial: "kiosco", cantidad: kiosco, precio_unitario: 1200 })
    if (agricola) rows.push({ ...base, cliente_id: cliAgricola.id, destino_especial: null, cantidad: agricola, precio_unitario: 500 })
    check((await sb.from("distribuciones").insert(rows)).error, `salidas ${fecha}`)
    deltaTanque += litros - kiosco - agricola
  }
  await sumarStock(tambo.id, "Leche", deltaTanque)
}

// ═════════════════════════════════════════════ HUEVOS
console.log("\n── HUEVOS")

async function saldoHuevos(hasta) {
  const [{ data: p }, { data: d }] = await Promise.all([
    sb.from("postura_produccion").select("huevos_totales").eq("entorno_id", postura.id).lte("fecha", hasta),
    sb.from("distribuciones").select("cantidad").eq("entorno_id", postura.id).eq("producto", "Huevos").eq("es_stock", false).lte("fecha", hasta),
  ])
  return p.reduce((s, x) => s + Number(x.huevos_totales), 0) - d.reduce((s, x) => s + Number(x.cantidad), 0)
}

// Lleva el saldo de la oficina a `objetivo` al cierre de `fecha`.
// Sobra → salida "Ajuste" (sin destino: no fue al kiosco ni se tiró). Falta → entrada "Ajuste".
async function ajustarSaldo(fecha, objetivo, nota) {
  const actual = DRY ? null : await saldoHuevos(fecha)
  if (DRY) { console.log(`${fecha}: ajuste para dejar ${objetivo} en la oficina`); return }
  const ajuste = objetivo - actual
  console.log(`${fecha}: saldo calculado ${actual} → ${objetivo} (ajuste ${ajuste > 0 ? "+" : ""}${ajuste})`)
  if (!ajuste) return
  const observaciones = `Ajuste de inventario — ${nota}`
  if (ajuste < 0) {
    check((await sb.from("distribuciones").insert({
      escuela_id: esc.id, entorno_id: postura.id, ciclo_lectivo_id: ciclo.id, fecha,
      producto: "Huevos", unidad: "unidades", cantidad: -ajuste, precio_unitario: null, cliente_id: null,
      es_descarte: false, es_comedor: false, es_stock: false, destino_especial: null, entorno_destino_id: null,
      observaciones,
    })).error, `ajuste ${fecha}`)
  } else {
    check((await sb.from("postura_produccion").insert({
      escuela_id: esc.id, entorno_id: postura.id, ciclo_lectivo_id: ciclo.id, fecha,
      huevos_totales: ajuste, gallinas_activas: null, precio_unidad: null, observaciones,
    })).error, `ajuste ${fecha}`)
  }
}

await ajustarSaldo("2026-09-28", 0,
  "saldo de la oficina puesto en 0 a pedido de Pedro (el acumulado quedaba siempre por encima de lo que sobra al armar los maples).")

const { data: ultimoPrecio } = await sb.from("postura_produccion").select("precio_unidad")
  .eq("entorno_id", postura.id).not("precio_unidad", "is", null).order("fecha", { ascending: false }).limit(1).single()
const { data: ultimasAves } = await sb.from("postura_produccion").select("gallinas_activas")
  .eq("entorno_id", postura.id).not("gallinas_activas", "is", null).order("fecha", { ascending: false }).limit(1).single()
const precio = Number(ultimoPrecio.precio_unidad)
const aves = ultimasAves.gallinas_activas
console.log(`precio $${precio}/huevo ($${precio * HUEVOS_POR_MAPLE}/maple) · ${aves} aves`)

// [fecha, huevos, maples, quedan en la oficina según Pedro (null = no lo dijo)]
const HUEVOS = [
  ["2026-09-29", 72, 2, null],
  ["2026-09-30", 76, 3, 12],
  ["2026-10-01", 76, 2, 28],
  ["2026-10-02", 65, 3, 3],
]
for (const [fecha, huevos, maples, quedan] of HUEVOS) {
  const { data: ya } = await sb.from("postura_produccion").select("id")
    .eq("entorno_id", postura.id).eq("fecha", fecha).is("observaciones", null).maybeSingle()
  if (ya) { console.log(`${fecha}: ya cargado, se saltea`) }
  else {
    console.log(`${fecha}: ${huevos} huevos · ${maples} maples al kiosco`)
    if (!DRY) {
      check((await sb.from("postura_produccion").insert({
        escuela_id: esc.id, entorno_id: postura.id, ciclo_lectivo_id: ciclo.id,
        fecha, huevos_totales: huevos, gallinas_activas: aves, precio_unidad: precio,
      })).error, `producción ${fecha}`)
      check((await sb.from("distribuciones").insert({
        escuela_id: esc.id, entorno_id: postura.id, ciclo_lectivo_id: ciclo.id, fecha,
        producto: "Huevos", unidad: "unidades", cantidad: maples * HUEVOS_POR_MAPLE, precio_unitario: precio,
        cliente_id: null, es_descarte: false, es_comedor: false, es_stock: false,
        destino_especial: "kiosco", entorno_destino_id: null,
      })).error, `salida ${fecha}`)
    }
  }
  // El conteo de la oficina manda: si el cálculo no da lo que contaron, se ajusta ese día.
  if (quedan != null && !DRY) {
    const saldo = await saldoHuevos(fecha)
    if (saldo !== quedan) {
      await ajustarSaldo(fecha, quedan, `conteo en la oficina: quedaban ${quedan} huevos (el cálculo daba ${saldo}).`)
    } else {
      console.log(`   ✓ quedan ${saldo} en la oficina, coincide con el conteo`)
    }
  }
}

if (!DRY) {
  const saldoFinal = await saldoHuevos("2026-12-31")
  const pid = await productoId("Huevos")
  const { error } = await sb.from("stock").update({ cantidad: saldoFinal, updated_at: new Date().toISOString() })
    .eq("entorno_id", postura.id).eq("producto_id", pid)
  check(error, "stock huevos")
  console.log(`saldo final en la oficina: ${saldoFinal} huevos`)
}

// ═════════════════════════════════════════════ AGRICULTURA
console.log("\n── AGRICULTURA")
const { data: lote3 } = await sb.from("agricola_lotes").select("id").eq("entorno_id", agricultura.id).eq("nombre", "Lote 3").single()
const LABORES = [
  { fecha: "2026-09-18", tipo: "aplicacion_fitosanitaria", descripcion: "Aplicación de glifosato", insumo: "Glifosato", maquinaria: null },
  { fecha: "2026-10-01", tipo: "labranza", descripcion: "Labranza con rastra de disco pesada", insumo: null, maquinaria: "Rastra de disco pesada" },
]
for (const l of LABORES) {
  const { data: ya } = await sb.from("agricola_labores").select("id")
    .eq("lote_id", lote3.id).eq("fecha", l.fecha).eq("tipo", l.tipo).maybeSingle()
  if (ya) { console.log(`${l.fecha} ${l.descripcion}: ya cargada, se saltea`); continue }
  console.log(`Lote 3 · ${l.fecha} · ${l.descripcion}`)
  if (DRY) continue
  check((await sb.from("agricola_labores").insert({
    escuela_id: esc.id, entorno_id: agricultura.id, ciclo_lectivo_id: ciclo.id,
    lote_id: lote3.id, campana_id: null, ...l,
    cantidad_insumo: null, unidad_insumo: null, observaciones: null,
  })).error, `labor ${l.fecha}`)
}

console.log(DRY ? "\n--dry: no se escribió nada" : "\nListo.")
