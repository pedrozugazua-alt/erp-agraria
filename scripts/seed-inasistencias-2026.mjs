// Carga las inasistencias mensuales desde "PLAN CONCURRENCIA DIARIA Y SOSTENIDA".
// Uso: node scripts/seed-inasistencias-2026.mjs "<ruta.xlsx>" [--run]
// Dry-run por defecto. Idempotente: upsert por (alumno, año, mes).
//
// La planilla trae faltas por mes (sin DNI). Días hábiles: la fila "DÍAS HÁBILES" de
// cada hoja; las hojas sin esa fila (3°, 4°) usan la de 5°; un mes en blanco toma el
// último valor de la hoja; si no hay nada, días de semana menos feriados.
import * as XLSX from "xlsx"
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const FILE = process.argv[2]
const RUN = process.argv.includes("--run")
if (!FILE) { console.error("Pasá la ruta del .xlsx"); process.exit(1) }

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const ANIO = 2026
const MESES = { MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12 }
const SIN_CLASES = { 8: ["2026-08-17"], 9: ["2026-09-21"], 10: ["2026-10-12"], 11: ["2026-11-23"], 12: ["2026-12-08"] }
function diasHabiles(mes) {
  let n = 0
  const fin = new Date(Date.UTC(ANIO, mes, 0)).getUTCDate()
  for (let d = 1; d <= fin; d++) {
    const dt = new Date(Date.UTC(ANIO, mes - 1, d)); const dow = dt.getUTCDay()
    if (dow === 0 || dow === 6) continue
    if ((SIN_CLASES[mes] ?? []).includes(dt.toISOString().slice(0, 10))) continue
    n++
  }
  return n
}

const clean = (s) => String(s ?? "").trim()
const tokens = (s) => clean(s).replace(/\(.*?\)/g, " ").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z ]/g, " ").split(/\s+/).filter((t) => t.length > 1)
function parseCurso(name) {
  const nums = name.replace(/\s/g, "").split(/[º°]/).filter(Boolean)
  return { anio: parseInt(nums[0], 10), division: nums[1] ? String(parseInt(nums[1], 10)) : "Única" }
}
// distancia de edición (tolera "Schavab"/"Schvab", "Reading"/"Reding")
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
const parecido = (t, x) => t === x || (Math.min(t.length, x.length) >= 4 && (t.startsWith(x) || x.startsWith(t) || lev(t, x) <= (Math.min(t.length, x.length) >= 7 ? 2 : 1)))
function buscar(lista, nombre) {
  const tk = new Set(tokens(nombre))
  let mejor = null, score = 0, empate = false
  for (const a of lista) {
    const at = tokens(`${a.apellido} ${a.nombre}`)
    const comunes = at.filter((t) => tk.has(t)).length
    // también prefijos y errores de tipeo ("BEHERAN" vs "Behera", "Josafaf" vs "Josafat")
    const pref = at.filter((t) => !tk.has(t) && [...tk].some((x) => parecido(t, x))).length
    const s = (comunes + pref * 0.8) / Math.max(2, Math.min(at.length, tk.size))
    if (s > score) { score = s; mejor = a; empate = false } else if (s === score && s > 0) empate = true
  }
  if (score >= 0.66 && !empate) return mejor
  // Último recurso: un único alumno de la lista con ese apellido ("LARREA Thaiel" ↔ "Larrea taniel Kalen")
  const ap = tokens(nombre)[0]
  const mismos = lista.filter((a) => tokens(a.apellido)[0] === ap)
  return mismos.length === 1 ? mismos[0] : null
}

// ── DB ──
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id, escuela_id").eq("activo", true).single()
const { data: cursos } = await sb.from("cursos").select("id, anio_cursada, division").eq("ciclo_lectivo_id", ciclo.id)
const { data: insc } = await sb.from("inscripciones").select("curso_id, alumnos(id, nombre, apellido, activo)").eq("ciclo_lectivo_id", ciclo.id)
const todos = (insc ?? []).filter((i) => i.alumnos).map((i) => ({ ...i.alumnos, curso_id: i.curso_id }))
const previas = []
for (let f = 0; ; f += 1000) {
  const { data } = await sb.from("inasistencias_mensuales").select("alumno_id, mes, faltas, dias_habiles").eq("anio", ANIO).range(f, f + 999)
  previas.push(...data); if (data.length < 1000) break
}
const previa = new Map(previas.map((r) => [`${r.alumno_id}|${r.mes}`, r]))
// días hábiles típicos por curso y mes (para quien no tenía fila)
const modaDias = (cursoId, mes) => {
  const ids = new Set((insc ?? []).filter((i) => i.curso_id === cursoId && i.alumnos).map((i) => i.alumnos.id))
  const cuenta = {}
  for (const r of previas) if (r.mes === mes && ids.has(r.alumno_id) && r.dias_habiles) cuenta[r.dias_habiles] = (cuenta[r.dias_habiles] ?? 0) + 1
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]
  return top ? Number(top[0]) : diasHabiles(mes)
}

// ── Planilla ──
const wb = XLSX.read(readFileSync(FILE), { type: "buffer" })
const filaDias = (rows) => {
  const head = rows[0].map((h) => clean(h).toUpperCase())
  const r = rows.find((x) => /^d[ií]as/i.test(clean(x[0])))
  if (!r) return null
  const out = {}; let ultimo = null
  for (const [h, i] of head.map((h, i) => [h, i])) { const m = MESES[h]; if (!m) continue; const v = Number(r[i]); if (v > 0) { out[m] = v; ultimo = v } else if (ultimo) out[m] = ultimo }
  return out
}
const diasPorHoja = Object.fromEntries(wb.SheetNames.map((n) => [n, filaDias(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }))]))
const diasRespaldo = diasPorHoja[wb.SheetNames.find((n) => n.startsWith("5"))] ?? {}
const filas = [], avisos = [], resumen = []
let cambian = 0, nuevas = 0, iguales = 0
for (const hoja of wb.SheetNames) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[hoja], { header: 1, defval: "" })
  const head = rows[0].map((h) => clean(h).toUpperCase())
  const cols = head.map((h, i) => [MESES[h], i]).filter(([m]) => m)
  const { anio, division } = parseCurso(hoja)
  const curso = cursos.find((c) => c.anio_cursada === anio && String(c.division) === division)
  if (!curso) { avisos.push(`${hoja}: curso no encontrado`); continue }
  const lista = (insc ?? []).filter((i) => i.curso_id === curso.id && i.alumnos).map((i) => i.alumnos)
  let n = 0, sin = 0, usados = new Set()
  for (const row of rows.slice(1)) {
    const nombre = clean(row[0])
    if (!/[A-Za-zÀ-ÿ]{3}/.test(nombre) || /^(total|estudiante|d[ií]as)/i.test(nombre)) continue
    const valores = cols.map(([mes, i]) => ({ mes, raw: clean(row[i]) })).filter((v) => v.raw !== "")
    if (!valores.length) continue
    let al = buscar(lista, nombre)
    let cursoReal = curso.id
    if (!al) { // anotado en otro curso en el sistema
      const otro = buscar(todos, nombre)
      if (otro) { al = otro; cursoReal = otro.curso_id; avisos.push(`${hoja}: "${nombre}" está anotado en otro curso en el sistema; se carga igual`) }
    }
    if (!al) { sin++; avisos.push(`${hoja}: sin cruzar "${nombre}"`); continue }
    if (usados.has(al.id)) avisos.push(`${hoja}: "${nombre}" cruzó con ${al.apellido}, ${al.nombre} que ya estaba usado`)
    usados.add(al.id); n++
    for (const { mes, raw } of valores) {
      const faltas = Number(String(raw).replace(",", "."))
      if (!Number.isFinite(faltas)) { avisos.push(`${hoja}: ${al.apellido} · mes ${mes} = "${raw}" (se omite)`); continue }
      const p = previa.get(`${al.id}|${mes}`)
      const dias = diasPorHoja[hoja]?.[mes] ?? diasRespaldo[mes] ?? p?.dias_habiles ?? modaDias(curso.id, mes)
      if (!p) nuevas++; else if (Number(p.faltas) !== faltas) cambian++; else iguales++
      filas.push({ escuela_id: ciclo.escuela_id, ciclo_lectivo_id: ciclo.id, curso_id: cursoReal, alumno_id: al.id, anio: ANIO, mes, faltas, dias_habiles: dias })
    }
  }
  const faltantes = lista.filter((a) => a.activo !== false && !usados.has(a.id))
  if (faltantes.length) avisos.push(`${hoja}: inscriptos activos sin fila en la planilla: ${faltantes.map((a) => `${a.apellido}, ${a.nombre}`).join(" · ")}`)
  resumen.push(`${hoja.padEnd(6)} ${String(n).padStart(3)} alumnos · ${sin} sin cruzar`)
}

const porMes = filas.reduce((a, f) => ((a[f.mes] = (a[f.mes] ?? 0) + 1), a), {})
console.log(resumen.join("\n"))
console.log(`\nFilas: ${filas.length} · por mes ${JSON.stringify(porMes)}`)
console.log(`Contra lo cargado: ${nuevas} nuevas · ${cambian} cambian · ${iguales} iguales`)
for (const [h, d] of Object.entries(diasPorHoja)) console.log(`Días ${h}: ${d ? JSON.stringify(d) : "sin fila → usa la de 5°"}`)
if (avisos.length) { console.log(`\n── Avisos (${avisos.length}) ──`); for (const a of avisos) console.log("  ⚠ " + a) }
if (!RUN) { console.log("\n(dry-run: agregá --run para escribir)"); process.exit(0) }

for (let i = 0; i < filas.length; i += 500) {
  const { error } = await sb.from("inasistencias_mensuales").upsert(filas.slice(i, i + 500), { onConflict: "alumno_id,anio,mes" })
  if (error) { console.error("ERROR:", error.message); process.exit(1) }
}
console.log(`\n✓ ${filas.length} filas de inasistencias guardadas.`)
