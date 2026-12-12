// Carga académica desde el Excel de notas de avance (multi-hoja, una por curso).
// Uso: node scripts/seed-xlsx.mjs "C:\ruta\al\archivo.xlsx"
// Idempotente. Carga: matrícula, notas de avance, recursadas, movimientos,
// REEB e intensificaciones (+ materias adeudadas como estado previa/pendiente).
import * as XLSX from "xlsx"
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const FILE = process.argv[2]
if (!FILE) { console.error("Pasá la ruta del .xlsx"); process.exit(1) }

const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const tally = {}; const bump = (k, n = 1) => { tally[k] = (tally[k] ?? 0) + n }
const warn = []
const clean = (s) => String(s ?? "").trim()
const norm = (s) => clean(s).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z]/g, "")

function avanceVal(raw) {
  const up = norm(raw)
  if (up.startsWith("TEA")) return "sostenida"
  if (up.startsWith("TED")) return "discontinua"
  if (up.includes("TEP")) return "en_proceso"
  return null
}
const isRecursa = (raw) => { const up = norm(raw); return up === "R" || up.includes("RECURSA") }
function movement(raw) {
  const up = clean(raw).toUpperCase()
  if (/PASE|TRASLAD/.test(up)) return "pase"
  if (/DESERT|ABANDON|\bBAJA\b/.test(up)) return "abandono"
  if (/FALLEC/.test(up)) return "fallecido"
  return null
}
function parseCurso(name) {
  const nums = name.replace(/\s/g, "").split("°").filter((x) => x !== "")
  return { anio: parseInt(nums[0], 10), division: nums[1] ? String(parseInt(nums[1], 10)) : "Única" }
}
function splitName(full) {
  const s = clean(full)
  if (s.includes(",")) { const [ap, ...r] = s.split(","); return { apellido: ap.trim(), nombre: r.join(",").trim() } }
  return { apellido: s, nombre: "" }
}
const normDni = (v) => { const d = clean(v).replace(/\D/g, ""); return d || null }

// Diccionario abreviatura(normalizada) -> materia canónica (debe existir como materia en DB)
const DIC = {
  MTS: "MATEMATICA", MAT: "MATEMATICA", MATE: "MATEMATICA", MATEMATICA: "MATEMATICA",
  IGL: "INGLES", IGLES: "INGLES", ING: "INGLES", INGLES: "INGLES",
  FQ: "FISICO QUIMICA", FFQ: "FISICO QUIMICA", FISICOQUIMICA: "FISICO QUIMICA",
  FISC: "FISICA", FIS: "FISICA", FISICA: "FISICA", FISCA: "FISICA", FIISCA: "FISICA", FIC: "FISICA", FICA: "FISICA", FISICACLAS: "FISICA",
  QUI: "QUIMICA", QUIM: "QUIMICA", QUIMICA: "QUIMICA", QUMICA: "QUIMICA", QIIMICA: "QUIMICA",
  HIST: "HISTORIA", HISTORIA: "HISTORIA", HIT: "HISTORIA", HISTIA: "HISTORIA",
  GEO: "GEOGRAFIA", GEOGRAF: "GEOGRAFIA", GEOGRAFIA: "GEOGRAFIA",
  BIO: "BIOLOGIA", BIOLO: "BIOLOGIA", BIOLOGIA: "BIOLOGIA",
  PLG: "PRACT. DEL LENGUAJE", PLENG: "PRACT. DEL LENGUAJE", PLENGUAJE: "PRACT. DEL LENGUAJE",
  CCD: "C.D.C", CDC: "C.D.C", CDD: "C.D.C",
  CS: "CS. NATURALES", CSNA: "CS. NATURALES", CSNATURALES: "CS. NATURALES",
  CSSOCIALES: "CS. SOCIALES", SOCIALES: "CS. SOCIALES",
  FORRAJE: "FORRAJES", FORRAJES: "FORRAJES", FORREJE: "FORRAJES",
  GANADERIA: "GANADERIA", GANDERIA: "GANADERIA", GANAD: "GANADERIA",
  MEC: "MECANICA AGRICOLA", MECANICA: "MECANICA AGRICOLA", MECAN: "MECANICA AGRICOLA", MECNICA: "MECANICA AGRICOLA", MCAGR: "MECANICA AGRICOLA",
  ORG: "ORG. Y GESTION", ORGESTION: "ORG. Y GESTION", ORGA: "ORG. Y GESTION", GESTION: "ORG. Y GESTION", GEST: "ORG. Y GESTION",
  OLEAGINOSAS: "OLEAGINOSAS", CEREALES: "CEREALES",
  SALUD: "SALUD Y ADOLESCENCIA",
  POLI: "POLITICA Y CIUD", CUI: "POLITICA Y CIUD",
  VIVERO: "VIVERO", GRANJA: "GRANJA",
  AGROALI: "AGROALIMENTOS", AGROALIMENTOS: "AGROALIMENTOS",
  AGROSISTEMA: "AGRO. INV. DEL MEDIO", AGROSISTEMAS: "AGRO. INV. DEL MEDIO", AGROSISESTIMA: "AGRO. INV. DEL MEDIO",
  MAQ: "MAQUINAS Y EQUIPOS",
}
const NOISE = /^(intensifica\w*|intensif\w*|intef\w*|recursan?\w*|recurso|recursa|rescursan|tep|tea|ted|adeuda|sin|de|anos?|estudiantes|pase|pasa|ingreso|cetp|cpt|entrevista|secretaria|abuela|inasistencia|citacion|para)$/i

function dicLookup(key) {
  if (DIC[key]) return DIC[key]
  const ks = Object.keys(DIC).filter((k) => key.startsWith(k) && k.length >= 3).sort((a, b) => b.length - a.length)
  return ks.length ? DIC[ks[0]] : null
}
function parseIntensif(raw) {
  const txt = clean(raw)
  if (!txt) return []
  if (/estudiantes|intensifican\s*[:;]?\s*\d|^\d+\s/i.test(txt) && !/\//.test(txt)) return []
  const out = []
  for (let tk of txt.split(/[\/,]+/)) {
    tk = clean(tk); if (!tk) continue
    for (const sub of tk.split(/\s+y\s+/i)) {
      const key = norm(sub)
      if (!key || key.length < 2 || NOISE.test(clean(sub))) continue
      const materia = dicLookup(key); if (!materia) continue
      const ym = clean(sub).match(/[1-7]/)
      out.push({ materia, anio: ym ? parseInt(ym[0], 10) : null })
    }
  }
  return out
}

// ── leer workbook ──
const wb = XLSX.read(readFileSync(FILE), { type: "buffer", cellDates: true })
const materiaNames = new Map()
const materiaAnios = new Map() // nombre.toLowerCase() -> Set<anio> (según la hoja/curso donde aparece)
const cursosParsed = []
const students = []
const ckey = (a, d) => `${a}-${d}`

for (const sheet of wb.SheetNames) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, blankrows: false, defval: "" })
  const labelIdx = rows.findIndex((r) => /nombre y apellido/i.test(clean(r[0])))
  if (labelIdx < 1) { warn.push(`hoja ${sheet}: sin encabezado`); continue }
  const matRow = rows[labelIdx - 1], labelRow = rows[labelIdx]
  const { anio, division } = parseCurso(sheet)
  const key = ckey(anio, division)
  cursosParsed.push({ sheet, anio, division, key })

  // fin de materias: banner en matRow o columna REEB en labelRow
  let matEnd = matRow.length
  for (let c = 2; c < matRow.length; c++) {
    const h1 = clean(matRow[c]), h2 = clean(labelRow[c])
    if (/^(2026|notas de avance|periodos de inten|total de est|materias que recursa)/i.test(h1) || /^re+b$|rebb|reeb/i.test(h2)) { matEnd = c; break }
  }
  const matCols = []
  for (let c = 2; c < matEnd; c++) { const h1 = clean(matRow[c]); if (h1) { matCols.push({ c, nombre: h1 }); materiaNames.set(h1.toLowerCase(), h1); const low = h1.toLowerCase(); if (!materiaAnios.has(low)) materiaAnios.set(low, new Set()); if (Number.isFinite(anio)) materiaAnios.get(low).add(anio) } }
  let reebCol = -1
  for (let c = 2; c < labelRow.length; c++) { if (/^re+b$|rebb|reeb/i.test(clean(labelRow[c]))) { reebCol = c; break } }
  const intCols = []
  for (let c = matEnd; c < matRow.length; c++) {
    const h1 = clean(matRow[c]), h2 = clean(labelRow[c])
    if (/intensif|adeuda/i.test(h1) || /intensif|adeuda/i.test(h2) || (!h1 && !h2)) intCols.push(c)
  }

  for (let r = labelIdx + 1; r < rows.length; r++) {
    const row = rows[r]
    const nameCell = clean(row[0])
    if (!/[A-Za-zÀ-ÿ]/.test(nameCell)) continue
    if (/^(e\.e\.s\.a|materias|nombre y apellido|rebb|reeb|totales)/i.test(nameCell)) continue
    const dni = normDni(row[1])
    const avances = []; const recursadas = []; let estado = "activo"; let hadData = false
    for (const { c, nombre } of matCols) {
      const v = clean(row[c]); if (!v) continue
      const mv = movement(v); if (mv) { estado = mv; hadData = true; continue }
      if (isRecursa(v)) { recursadas.push(nombre); hadData = true; continue }
      const av = avanceVal(v); if (av) { avances.push({ materia: nombre, val: av }); hadData = true }
    }
    if (!dni && !hadData) continue
    const reeb = []
    if (reebCol >= 0) { const rv = clean(row[reebCol]); if (rv && rv.length > 1 && !/^x$/i.test(rv) && !movement(rv)) reeb.push(rv) }
    const intensif = []
    const seen = new Set()
    for (const c of intCols) {
      for (const it of parseIntensif(clean(row[c]))) {
        const k = `${it.materia}|${it.anio ?? ""}`
        if (!seen.has(k)) { seen.add(k); intensif.push(it) }
      }
    }
    const { apellido, nombre } = splitName(nameCell)
    students.push({ apellido, nombre, dni, cursoKey: key, anio, estado, avances, recursadas, reeb, intensif })
  }
}
console.log(`Parseado: ${cursosParsed.length} cursos · ${materiaNames.size} materias · ${students.length} alumnos`)

// ── DB base ──
const { data: esc } = await sb.from("escuelas").select("id, nombre").limit(1).single()
const escuelaId = esc.id
let { data: ciclo } = await sb.from("ciclos_lectivos").select("id, anio").eq("escuela_id", escuelaId).eq("activo", true).maybeSingle()
if (!ciclo) { const r = await sb.from("ciclos_lectivos").insert({ escuela_id: escuelaId, anio: 2026, activo: true }).select("id,anio").single(); ciclo = r.data }
const cicloId = ciclo.id
console.log(`${esc.nombre} · ciclo ${ciclo.anio}`)

// cursos
const { data: cursosEx } = await sb.from("cursos").select("id, anio_cursada, division").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId)
const cursoMap = new Map((cursosEx ?? []).map((c) => [ckey(c.anio_cursada, String(c.division)), c.id]))
for (const c of cursosParsed) {
  if (cursoMap.has(c.key)) continue
  if (c.anio > 6) { warn.push(`curso ${c.sheet}: año ${c.anio} excede constraint 1..6 (corré supabase/fix-cursos-7anios.sql).`); continue }
  const { data: row, error } = await sb.from("cursos").insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, anio_cursada: c.anio, division: c.division, turno: "Mañana" }).select("id").single()
  if (error) { warn.push(`curso ${c.sheet}: ${error.message}`); continue }
  cursoMap.set(c.key, row.id); bump("cursos")
}

// materias — se guarda `anios` según en qué hoja/curso aparece cada materia
const { data: matEx } = await sb.from("materias").select("id, nombre, anio, anios").eq("escuela_id", escuelaId)
const matMap = new Map((matEx ?? []).map((m) => [clean(m.nombre).toLowerCase(), m.id]))
const matNorm = new Map((matEx ?? []).map((m) => [norm(m.nombre), m.id]))
const aniosDe = (low) => [...(materiaAnios.get(low) ?? [])].sort((a, b) => a - b)
for (const [low, nombre] of materiaNames) {
  if (matMap.has(low)) continue
  const anios = aniosDe(low)
  const r = await sb.from("materias").insert({ escuela_id: escuelaId, nombre, anios, anio: anios[0] ?? null }).select("id").single()
  if (r.error) { warn.push(`materia ${nombre}: ${r.error.message}`); continue }
  matMap.set(low, r.data.id); matNorm.set(norm(nombre), r.data.id); bump("materias")
}
// backfill de años en materias ya existentes que quedaron sin ninguno
for (const m of matEx ?? []) {
  const yaTiene = (m.anios && m.anios.length) || m.anio != null
  if (yaTiene) continue
  const anios = aniosDe(clean(m.nombre).toLowerCase())
  if (!anios.length) continue
  const r = await sb.from("materias").update({ anios, anio: anios[0] }).eq("id", m.id)
  if (r.error) warn.push(`materia anios ${m.nombre}: ${r.error.message}`); else bump("materias_anio")
}
const resolveMateria = (nombre) => matNorm.get(norm(nombre)) ?? null

// alumnos
const { data: alEx } = await sb.from("alumnos").select("id, dni, nombre, apellido").eq("escuela_id", escuelaId)
const byDni = new Map(); const byName = new Map()
for (const a of alEx ?? []) { if (a.dni) byDni.set(a.dni, a.id); byName.set(`${clean(a.apellido).toLowerCase()}|${clean(a.nombre).toLowerCase()}`, a.id) }
const idFor = (s) => (s.dni && byDni.get(s.dni)) || byName.get(`${s.apellido.toLowerCase()}|${s.nombre.toLowerCase()}`) || null
const nuevos = students.filter((s) => !idFor(s))
for (let i = 0; i < nuevos.length; i += 200) {
  const chunk = nuevos.slice(i, i + 200)
  const payload = chunk.map((s) => ({ escuela_id: escuelaId, nombre: s.nombre, apellido: s.apellido, dni: s.dni, activo: s.estado === "activo", estado: s.estado }))
  const { data: ins, error } = await sb.from("alumnos").insert(payload).select("id, dni, nombre, apellido")
  if (error) { warn.push(`alumnos lote: ${error.message}`); continue }
  for (const a of ins) { if (a.dni) byDni.set(a.dni, a.id); byName.set(`${clean(a.apellido).toLowerCase()}|${clean(a.nombre).toLowerCase()}`, a.id) }
  bump("alumnos", ins.length)
}

// recolectar filas
const inscRows = []; const avanceRows = []; const recursaTodo = []; const movimientos = []
const intensifRows = []; const adeudaEstados = []; const reebMaterias = new Set()
for (const s of students) {
  const alumnoId = idFor(s); const cursoId = cursoMap.get(s.cursoKey)
  if (!alumnoId || !cursoId) continue
  inscRows.push({ alumno_id: alumnoId, curso_id: cursoId, ciclo_lectivo_id: cicloId, estado: s.estado, condicion: (s.recursadas.length || s.intensif.length) ? "recursante" : "regular" })
  if (s.estado !== "activo") movimientos.push({ alumnoId, estado: s.estado })
  for (const a of s.avances) { const m = resolveMateria(a.materia); if (m) avanceRows.push({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoId, materia_id: m, alumno_id: alumnoId, instancia: "1er_avance", valoracion: a.val, updated_at: new Date().toISOString() }) }
  for (const m of s.recursadas) { const id = resolveMateria(m); if (id) recursaTodo.push({ alumnoId, matId: id }) }
  for (const rm of s.reeb) reebMaterias.add(rm)
  for (const it of s.intensif) {
    const m = resolveMateria(it.materia); if (!m) continue
    intensifRows.push({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, alumno_id: alumnoId, materia_id: m, curso_id: cursoId, instancia: "diciembre", resultado: "pendiente", anio_origen: it.anio, observaciones: it.anio ? `Adeuda de ${it.anio}° (planilla)` : "Adeuda intensificar (planilla)" })
    adeudaEstados.push({ alumnoId, matId: m, estado: it.anio && it.anio < s.anio ? "previa" : "pendiente" })
  }
}

async function batchUpsert(table, rows, onConflict, label) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 500), { onConflict })
    if (error) { warn.push(`${label}: ${error.message}`); return }
    bump(label, Math.min(500, rows.length - i))
  }
}
// inscripciones (fallback)
for (let i = 0; i < inscRows.length; i += 500) {
  const chunk = inscRows.slice(i, i + 500)
  let { error } = await sb.from("inscripciones").upsert(chunk, { onConflict: "alumno_id,ciclo_lectivo_id" })
  if (error) { const min = chunk.map((r) => ({ alumno_id: r.alumno_id, curso_id: r.curso_id, ciclo_lectivo_id: r.ciclo_lectivo_id })); const r2 = await sb.from("inscripciones").upsert(min, { onConflict: "alumno_id,ciclo_lectivo_id" }); if (r2.error) { warn.push(`inscripciones: ${r2.error.message}`); break } }
  bump("inscripciones", chunk.length)
}
await batchUpsert("notas_avance", avanceRows, "curso_id,materia_id,alumno_id,instancia", "notas_avance")
// dedup intensificaciones por (alumno, materia, instancia) — la clave única ignora el año
const seenInt = new Set()
const intensifDedup = intensifRows.filter((r) => { const k = `${r.alumno_id}|${r.materia_id}|${r.instancia}`; if (seenInt.has(k)) return false; seenInt.add(k); return true })
await batchUpsert("intensificaciones", intensifDedup, "alumno_id,materia_id,ciclo_lectivo_id,instancia", "intensificaciones")

// estados de materia: recursadas + adeudadas (no pisar una recursada existente)
const estadoItems = [
  ...recursaTodo.map((x) => ({ alumnoId: x.alumnoId, matId: x.matId, estado: "recursada" })),
  ...adeudaEstados,
]
for (const { alumnoId, matId, estado } of estadoItems) {
  const { data: ex } = await sb.from("alumnos_materias_estado").select("id, estado").eq("alumno_id", alumnoId).eq("materia_id", matId).eq("ciclo_lectivo_id", cicloId).maybeSingle()
  if (ex && ex.estado === "recursada") continue
  const p = { escuela_id: escuelaId, alumno_id: alumnoId, materia_id: matId, ciclo_lectivo_id: cicloId, estado, updated_at: new Date().toISOString() }
  const r = ex ? await sb.from("alumnos_materias_estado").update(p).eq("id", ex.id) : await sb.from("alumnos_materias_estado").insert(p)
  if (r.error) warn.push(`estado: ${r.error.message}`); else bump("estados_materia")
}
for (const { alumnoId, estado } of movimientos) { await sb.from("alumnos").update({ estado, activo: false }).eq("id", alumnoId); bump("movimientos") }

// REEB por materia marcada
const matEntries = [...matNorm.entries()]
function resolveReeb(txt) { const t = norm(txt); return matNorm.get(t) ?? (matEntries.find(([n]) => n.startsWith(t.slice(0, 5)) || t.startsWith(n.slice(0, 5)))?.[1] ?? null) }
for (const rm of reebMaterias) {
  const matId = resolveReeb(rm); if (!matId) continue
  const { data: ex } = await sb.from("reeb_casos").select("id").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId).eq("materia_id", matId).maybeSingle()
  if (ex) continue
  const r = await sb.from("reeb_casos").insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, materia_id: matId, motivo: "Marcada para REEB en planilla de notas de avance", estado: "abierto" })
  if (r.error) warn.push(`reeb ${rm}: ${r.error.message}`); else bump("reeb_casos")
}

console.log("\n── Resumen ──")
for (const [k, v] of Object.entries(tally)) console.log(`  ${k}: +${v}`)
if (warn.length) { console.log("\n── Avisos ──"); [...new Set(warn)].slice(0, 30).forEach((w) => console.log(`  ⚠ ${w}`)) }
else console.log("\n✓ Sin errores.")
