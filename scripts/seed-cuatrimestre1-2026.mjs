// Carga notas del 1er cuatrimestre 2026 + inasistencias mensuales desde el
// "Cuadernillo de tablas" (hojas BASE Notas y BASE Estudiantes).
// Uso: node scripts/seed-cuatrimestre1-2026.mjs "<ruta.xlsx>" [--run]
// Sin --run es DRY-RUN: muestra el cruce y no escribe. Idempotente (upsert).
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

const clean = (s) => String(s ?? "").trim()
const norm = (s) => clean(s).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim()
const normDni = (v) => { const d = clean(v).replace(/\D/g, ""); return d || null }

// "1º 1ª" → {anio:1, division:"1"} · "3º" → {anio:3, division:"Única"}
function parseCurso(s) {
  const nums = clean(s).match(/\d+/g) ?? []
  return { anio: Number(nums[0]), division: nums[1] ?? "Única" }
}

// Materia del Excel → nombre en el catálogo. Por año porque los nombres se repiten.
const MAP_COMUN = {
  "ED. ARTISTICA": "Educación Artística", "ED. FISICA": "Educación Física", "MATEMATICA": "Matemática",
  "INGLES": "Inglés", "C.D.C": "Construcción de la Ciudadanía", "HISTORIA": "Historia", "GEOGRAFIA": "Geografía",
  "BIOLOGIA": "Biología", "FISICO QUIMICA": "Físico-Química", "PRACT. DEL LENGUAJE": "Prácticas del Lenguaje",
  "P. DEL LENGUAJE": "Prácticas del Lenguaje", "LITERATURA": "Prácticas del Lenguaje/Literatura",
  "PRACT. PROFESIONALIZANTES": "Prácticas Profesionalizantes", "ORG. Y GESTION": "Organización y Gestión",
}
const MAP_ANIO = {
  1: {
    "CS. NATURALES": "Ciencias Naturales", "CS. SOCIALES": "Ciencias Sociales",
    "AGRO. INV. DEL MEDIO": "Agrosistema del Conocimiento y el Ambiente", "AGRO. PROD ANIMAL": "Producción Animal",
    "AGRO. PROD. VEGETAL": "Producción Vegetal", "PRACT. FORM. COMPLEM.": "Prácticas Formativas Complementarias",
    "PROY. SOC. COMUNITARIO": "Proyecto Socio Comunitario",
  },
  2: { "VIVERO": "Vivero", "TALLER RURAL": "Tecnología del Taller Rural", "GRANJA": "Agrosistemas - Área Animal", "PP": "Proyecto Tecnológico" },
  3: { "GANADERIA": "Ganadería", "FORRAJES": "Forraje", "MECANICA AGRICOLA": "Mecánica Agrícola" },
  4: { "SALUD Y ADOLESCENCIA": "Salud y Adolescencia", "NTICX": "NTICx", "INT. FISICA": "Física", "IN. QUIMICA": "Química", "CEREALES": "Cereales", "MAQ. E INSTAL": "Maquinaria e Instalaciones" },
  5: {
    "POLITICA Y CIUD.": "Política y Ciudadanía", "ARTE": "Arte", "QUIMICA DEL CARBONO": "Química del Carbono",
    "GAN. DE LA LECHE": "Ganadería de la Leche", "OLEAGINOSAS": "Oleaginosas y Cultivos Industriales",
    "MAQUINAS Y EQUIPOS": "Maquinaria y Equipos", "FISICA": "Física", "CS DE LA TIERRA": "Ciencias de la Tierra",
  },
  6: {
    "FILOS. E HIST. CS Y TECN.": "FILOS. E HIST. CS Y TECN.", "CIUDADANIA Y TRABAJO": "CIUDADANIA Y TRABAJO",
    "FISICA CLASICA Y MOD": "FISICA CLASICA Y MOD", "QUIMICA": "Química Aplicada", "BIOLOGIA, GEN. Y SOC.": "Biología, Genética y Sociedad",
    "AMBIENTE Y SOCIEDAD": "AMBIENTE Y SOCIEDAD", "GESTION DE PROYECTO": "Gestión de Proyecto", "AGROALIMENTOS": "AGROALIMENTOS",
    "INTENSIF. AGROPECUARIA": "Introducción Agropecuaria", "forrejes": "Producción y Utilización de Forrajes",
  },
  7: { "AREA DE LA TECNOLOGIA": "Tecnología", "AREA DE MANEJO Y GESTION": "Manejo y Gestión", "AREA DE LA PRODUCCION": "Producción" },
}
const SKIP_MATERIA = new Set(["SIN ROTULO (col 15)"])

// ── Excel ──
const wb = XLSX.read(readFileSync(FILE), { type: "buffer" })
const rowsOf = (n) => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }).slice(4)
const estRows = rowsOf("BASE Estudiantes").filter((r) => typeof r[0] === "number")
const notaRows = rowsOf("BASE Notas").filter((r) => typeof r[0] === "number")

// ── DB ──
const { data: escuela } = await sb.from("escuelas").select("id").limit(1).single()
const escuelaId = escuela.id
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id, anio").eq("escuela_id", escuelaId).eq("anio", 2026).single()
const { data: periodo } = await sb.from("periodos_evaluacion").select("id").eq("ciclo_lectivo_id", ciclo.id).eq("numero", 1).single()
const { data: cursos } = await sb.from("cursos").select("id, anio_cursada, division").eq("ciclo_lectivo_id", ciclo.id)
const { data: materias } = await sb.from("materias").select("id, nombre, anios, anio").eq("escuela_id", escuelaId)
const insc = []
for (let from = 0; ; from += 1000) {
  const { data } = await sb.from("inscripciones").select("curso_id, alumnos!inner(id, nombre, apellido, dni)").eq("ciclo_lectivo_id", ciclo.id).range(from, from + 999)
  insc.push(...data); if (data.length < 1000) break
}
const na = []
for (let from = 0; ; from += 1000) {
  const { data } = await sb.from("notas_avance").select("curso_id, materia_id").range(from, from + 999)
  na.push(...data); if (data.length < 1000) break
}
const usadaEnCurso = new Set(na.map((r) => `${r.curso_id}|${r.materia_id}`))

const cursoKey = (anio, div) => cursos.find((c) => c.anio_cursada === anio && String(c.division) === String(div))
const alumnosPorCurso = new Map()
const alumnoPorDni = new Map()
for (const i of insc) {
  const a = i.alumnos
  if (!alumnosPorCurso.has(i.curso_id)) alumnosPorCurso.set(i.curso_id, [])
  alumnosPorCurso.get(i.curso_id).push(a)
  const d = normDni(a.dni); if (d) alumnoPorDni.set(d, { ...a, curso_id: i.curso_id })
}

// Matching por nombre: todos los tokens del más corto deben estar en el otro.
function matchNombre(curso, full) {
  const toks = norm(full).split(" ").filter((t) => t.length > 1)
  const cands = (alumnosPorCurso.get(curso.id) ?? []).map((a) => {
    const at = norm(`${a.apellido} ${a.nombre}`).split(" ").filter((t) => t.length > 1)
    const hit = toks.filter((t) => at.includes(t)).length
    return { a, score: hit / Math.min(toks.length, at.length) }
  }).filter((c) => c.score >= 0.99 || (c.score >= 0.66))
  cands.sort((x, y) => y.score - x.score)
  if (!cands.length) return null
  if (cands.length > 1 && cands[0].score === cands[1].score) return null
  return cands[0].a
}

function resolverMateria(curso, nombreExcel) {
  const canon = MAP_ANIO[curso.anio_cursada]?.[nombreExcel] ?? MAP_COMUN[nombreExcel]
  if (!canon) return { error: `sin mapeo: ${nombreExcel}` }
  const cands = materias.filter((m) => m.nombre === canon)
  if (!cands.length) return { error: `no existe en catálogo: ${canon}` }
  const usada = cands.find((m) => usadaEnCurso.has(`${curso.id}|${m.id}`))
  const porAnio = cands.find((m) => (m.anios ?? [m.anio]).includes(curso.anio_cursada))
  return { materia: usada ?? porAnio ?? cands[0], sinAnio: !usada && !porAnio }
}

// ── Cruce de alumnos (ID del Excel → alumno DB) ──
const porId = new Map()
const sinMatch = []
for (const r of estRows) {
  const [id, cursoTxt, nombre, dni] = r
  const { anio, division } = parseCurso(cursoTxt)
  const curso = cursoKey(anio, division)
  if (!curso) { sinMatch.push(`${cursoTxt} ${nombre} (curso inexistente)`); continue }
  let a = normDni(dni) ? alumnoPorDni.get(normDni(dni)) : null
  let via = "dni"
  if (!a) { a = matchNombre(curso, nombre); via = "nombre" }
  if (!a && normDni(dni)) {
    // No está matriculado este ciclo (ej. 7°, que nunca se cargó): lo busco
    // en el padrón por DNI y si no existe lo doy de alta. Se inscribe abajo.
    const { data: ex } = await sb.from("alumnos").select("id, nombre, apellido, dni").eq("escuela_id", escuelaId).eq("dni", normDni(dni)).maybeSingle()
    const partes = clean(nombre).split(",")
    const nuevo = { apellido: clean(partes[0]), nombre: clean(partes.slice(1).join(",")) }
    if (ex) a = ex
    else if (RUN) {
      const { data: ins, error } = await sb.from("alumnos").insert({ escuela_id: escuelaId, ...nuevo, dni: normDni(dni), activo: true, estado: "activo" }).select("id, nombre, apellido, dni").single()
      if (error) { sinMatch.push(`${cursoTxt} · ${nombre} · ${error.message}`); continue }
      a = ins
    } else a = { id: `(nuevo)${normDni(dni)}`, ...nuevo }
    via = ex ? "padrón" : "alta"
    if (RUN) {
      const { error } = await sb.from("inscripciones").upsert({ alumno_id: a.id, curso_id: curso.id, ciclo_lectivo_id: ciclo.id, estado: "activo", condicion: "regular" }, { onConflict: "alumno_id,ciclo_lectivo_id" })
      if (error) console.log(`  ! inscripción ${nombre}: ${error.message}`)
    }
  }
  if (!a) { sinMatch.push(`${cursoTxt} · ${nombre} · DNI ${dni || "—"}`); continue }
  porId.set(id, { alumno: a, curso, via, fila: r })
}
const cuenta = (v) => [...porId.values()].filter((x) => x.via === v).length
console.log(`Alumnos Excel: ${estRows.length} · cruzados: ${porId.size} (dni ${cuenta("dni")}, nombre ${cuenta("nombre")}, padrón ${cuenta("padrón")}, alta nueva ${cuenta("alta")}) · sin cruce: ${sinMatch.length}`)
sinMatch.forEach((s) => console.log("  ✗", s))
for (const x of porId.values()) if (x.via !== "dni") console.log(`  ~ ${x.via}: "${x.fila[2]}" → ${x.alumno.apellido}, ${x.alumno.nombre}`)

// ── Notas ──
const notas = []
const errMat = new Map()
const agregarAnio = new Map()
let notasSinAlumno = 0
for (const [id, , , matTxt, nota] of notaRows) {
  if (SKIP_MATERIA.has(matTxt)) continue
  const x = porId.get(id)
  if (!x) { notasSinAlumno++; continue }
  const r = resolverMateria(x.curso, matTxt)
  if (r.error) { errMat.set(r.error, (errMat.get(r.error) ?? 0) + 1); continue }
  if (r.sinAnio) agregarAnio.set(r.materia.id, { m: r.materia, anio: x.curso.anio_cursada })
  notas.push({
    escuela_id: escuelaId, ciclo_lectivo_id: ciclo.id, curso_id: x.curso.id, alumno_id: x.alumno.id,
    materia_id: r.materia.id, periodo_id: periodo.id, nota: Number(nota), updated_at: new Date().toISOString(),
  })
}
// dedupe (mismo alumno+materia dos veces → última)
const dedup = new Map(notas.map((n) => [`${n.curso_id}|${n.alumno_id}|${n.materia_id}`, n]))
console.log(`\nNotas a cargar: ${dedup.size} (filas Excel ${notaRows.length}, sin alumno ${notasSinAlumno})`)
for (const [e, n] of errMat) console.log(`  ✗ ${e} (${n} notas)`)
for (const { m, anio } of agregarAnio.values()) console.log(`  + agrego año ${anio} a "${m.nombre}" (anios=${JSON.stringify(m.anios)})`)

// ── Inasistencias (mar-jun = col 9..12, julio = col 16) ──
const MESES = [[3, 9], [4, 10], [5, 11], [6, 12]]
// La planilla da días hábiles del CUATRIMESTRE (74/70/40 según curso), no por mes.
// Los reparto según los días de semana de cada mes (desde el 2/3), cuadrando el total.
function diasLaborables(mes) {
  let n = 0
  for (let d = new Date(2026, mes - 1, mes === 3 ? 2 : 1); d.getMonth() === mes - 1; d.setDate(d.getDate() + 1)) if (d.getDay() % 6) n++
  return n
}
function repartirDias(total) {
  if (!total) return {}
  const base = MESES.map(([m]) => diasLaborables(m)), sum = base.reduce((a, b) => a + b, 0)
  const out = MESES.map((_, i) => Math.floor((base[i] * total) / sum))
  for (let i = 0; out.reduce((a, b) => a + b, 0) < total; i++) out[i % out.length]++
  return Object.fromEntries(MESES.map(([m], i) => [m, out[i]]))
}
const inas = []
for (const x of porId.values()) {
  const r = x.fila
  const dias = repartirDias(Number(r[14]) || 0)
  for (const [mes, col] of MESES) {
    if (r[col] === "" || r[col] == null) continue
    inas.push({ mes, faltas: Number(r[col]), dias_habiles: dias[mes] ?? null, x })
  }
  if (r[16] !== "" && r[16] != null) inas.push({ mes: 7, faltas: Number(r[16]), dias_habiles: Number(r[17]) || null, x })
}
console.log(`Inasistencias mensuales a cargar: ${inas.length}`)

if (!RUN) { console.log("\nDRY-RUN. Agregá --run para escribir."); process.exit(0) }

// ── Escritura ──
for (const { m, anio } of agregarAnio.values()) {
  const anios = [...new Set([...(m.anios ?? []), anio])].sort()
  await sb.from("materias").update({ anios }).eq("id", m.id)
}
const lote = [...dedup.values()]
let ok = 0
for (let i = 0; i < lote.length; i += 500) {
  const { error } = await sb.from("calificaciones").upsert(lote.slice(i, i + 500), { onConflict: "curso_id,alumno_id,materia_id,periodo_id" })
  if (error) { console.error("calificaciones:", error.message); process.exit(1) }
  ok += Math.min(500, lote.length - i)
}
console.log(`✓ calificaciones upsert: ${ok}`)

const filasInas = inas.map(({ mes, faltas, dias_habiles, x }) => ({
  escuela_id: escuelaId, ciclo_lectivo_id: ciclo.id, curso_id: x.curso.id, alumno_id: x.alumno.id,
  anio: 2026, mes, faltas, dias_habiles,
}))
const dedInas = [...new Map(filasInas.map((f) => [`${f.alumno_id}|${f.mes}`, f])).values()]
const { error: eInas } = await sb.from("inasistencias_mensuales").upsert(dedInas, { onConflict: "alumno_id,anio,mes" })
if (eInas) console.error("✗ inasistencias_mensuales:", eInas.message, "→ ¿corriste supabase/migrations/20261008_inasistencias_combustibles_vehiculos.sql?")
else console.log(`✓ inasistencias_mensuales upsert: ${dedInas.length}`)
