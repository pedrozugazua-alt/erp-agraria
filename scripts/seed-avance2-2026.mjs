// Carga la 2ª nota de avance (2do cuatrimestre 2026) desde la planilla por curso.
// Uso: node scripts/seed-avance2-2026.mjs "<ruta.xlsx>" [--run]
// Dry-run por defecto. Idempotente (upsert por curso+materia+alumno+instancia).
// Solo escribe notas_avance con instancia "2do_avance": no crea alumnos ni materias;
// lo que no cruza se informa. Con materias homónimas gana la del año del curso.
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
const norm = (s) => clean(s).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z0-9]/g, "")

function valoracion(raw) {
  const up = norm(raw)
  if (!up) return null
  if (up.startsWith("TEA")) return "sostenida"
  if (up.startsWith("TED")) return "discontinua"
  if (up.startsWith("TEP")) return "en_proceso"
  return undefined // texto no reconocido
}

// Encabezado de la planilla (normalizado) → nombre de la materia en el catálogo
const MAPA = {
  CSNATURALES: "Ciencias Naturales", CSSOCIALES: "Ciencias Sociales",
  EDARTISTICA: "Educación Artística", ARTE: "Educación Artística", EDFISICA: "Educación Física",
  INGLES: "Inglés", MATEMATICA: "Matemática",
  PDELLENGUAJE: "Prácticas del Lenguaje", PRACTDELLENGUAJE: "Prácticas del Lenguaje",
  LITERATURA: "Prácticas del Lenguaje/Literatura",
  CDC: "Construcción de la Ciudadanía",
  AGROINVDELMEDIO: "Agrosistema del Conocimiento y el Ambiente",
  CTA: "Agrosistema del Conocimiento y el Ambiente",
  COCONIMIENTODELTERRITORIOYELAMBIENTE: "Agrosistema del Conocimiento y el Ambiente",
  AGROPRODANIMAL: "Producción Animal", AGROPRODVEGETAL: "Producción Vegetal",
  ANIMAL: "Agrosistemas - Área Animal", AREAANIMAL: "Agrosistemas - Área Animal",
  VEGETAL: "Agrosistemas – Área Vegetal", AREAVEGETAL: "Agrosistemas – Área Vegetal",
  TECNOLOGIADELTALLERRURAL: "Tecnología del Taller Rural",
  PRACTFORMCOMPLEM: "Prácticas Formativas Complementarias",
  PRACTICAFORMTIVACOMPLEMENTARIAP: "Prácticas Formativas Complementarias",
  PROYSOCCOMUNITARIO: "Proyecto Socio Comunitario",
  BIOLOGIA: "Biología", FISICOQUIMICA: "Físico-Química", GEOGRAFIA: "Geografía",
  HISTORIA: ["Historia", "Historía"],
  ORGYGESTION: "Organización y Gestión", GANADERIA: "Ganadería", GANADDELACARNE: "Ganadería",
  FORRAJES: "Forraje", MECANICAAGRICOLA: "Mecánica Agrícola",
  SALUDYADOLESCENCIA: "Salud y Adolescencia", NTICX: "NTICx",
  INTFISICA: "Física", FISICA: "Física", INQUIMICA: "Química",
  CEREALES: "Cereales", MAQEINSTAL: "Maquinaria e Instalaciones",
  POLITICAYCIUD: "Política y Ciudadanía", QUIMICADELCARBONO: "Química del Carbono",
  CSDELATIERRA: "Ciencias de la Tierra",
  GANADERIADELECHE: "Ganadería de la Leche", GANDELALECHE: "Ganadería de la Leche",
  OLEAGINOSAS: "Oleaginosas y Cultivos Industriales", MAQUINASYEQUIPOS: "Maquinaria y Equipos",
  FILOSEHISTCSYTECN: "FILOS. E HIST. CS Y TECN.", CIUDADANIAYTRABAJO: "CIUDADANIA Y TRABAJO",
  FISICACLASICAYMOD: "FISICA CLASICA Y MOD", QUIMICA: "Química Aplicada",
  BIOLOGIAGENYSOC: "Biología, Genética y Sociedad", AMBIENTEYSOCIEDAD: "AMBIENTE Y SOCIEDAD",
  GESTIONDEPROYECTO: "Gestión de Proyecto", AGROALIMENTOS: "AGROALIMENTOS",
  INTENSIFAGROPECUARIA: "Introducción Agropecuaria",
  PRACTPROFESIONALIZANTES: "Prácticas Profesionalizantes",
  FORREJES: "Producción y Utilización de Forrajes",
  AREADELATECNOLOGIA: "Tecnología", AREADEMANEJOYGESTION: "Manejo y Gestión", AREADELAPRODUCCION: "Producción",
}

function parseCurso(name) {
  const nums = name.replace(/\s/g, "").split("°").filter(Boolean)
  return { anio: parseInt(nums[0], 10), division: nums[1] ? String(parseInt(nums[1], 10)) : "Única" }
}

// ── DB ──
const { data: ciclo } = await sb.from("ciclos_lectivos").select("id, escuela_id, anio").eq("activo", true).single()
const { data: cursos } = await sb.from("cursos").select("id, anio_cursada, division").eq("ciclo_lectivo_id", ciclo.id)
const { data: materias } = await sb.from("materias").select("id, nombre, anios, es_global").eq("escuela_id", ciclo.escuela_id)
const { data: insc } = await sb.from("inscripciones").select("curso_id, alumnos(id, nombre, apellido, dni, activo)").eq("ciclo_lectivo_id", ciclo.id)
const prev = []
for (let f = 0; ; f += 1000) {
  const { data } = await sb.from("notas_avance").select("curso_id, materia_id").eq("ciclo_lectivo_id", ciclo.id).eq("instancia", "1er_avance").range(f, f + 999)
  prev.push(...data); if (data.length < 1000) break
}
const usadasEnCurso = new Map()
for (const r of prev) { if (!usadasEnCurso.has(r.curso_id)) usadasEnCurso.set(r.curso_id, new Set()); usadasEnCurso.get(r.curso_id).add(r.materia_id) }

function resolverMateria(header, curso) {
  const destino = MAPA[norm(header)]
  if (!destino) return null
  const nombres = (Array.isArray(destino) ? destino : [destino]).map(norm)
  const cands = materias.filter((m) => !m.es_global && nombres.includes(norm(m.nombre)))
  if (!cands.length) return null
  const usadas = usadasEnCurso.get(curso.id) ?? new Set()
  // Primero la del año del curso; entre varias de ese año, la que ya usó el 1er avance
  const delAnio = cands.filter((m) => (m.anios ?? []).includes(curso.anio_cursada))
  return delAnio.find((m) => usadas.has(m.id)) ?? delAnio[0] ?? cands.find((m) => usadas.has(m.id)) ?? cands[0]
}

// Alumnos del curso: DNI, o apellido+nombre por tokens
const tokens = (s) => norm(s.replace(/,/g, " ")) && clean(s).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z ]/g, " ").split(/\s+/).filter((t) => t.length > 1)
function buscarAlumno(lista, dni, nombre) {
  if (dni) { const a = lista.find((x) => (x.dni ?? "").replace(/\D/g, "") === dni); if (a) return a }
  const tk = new Set(tokens(nombre))
  let mejor = null, score = 0
  for (const a of lista) {
    const at = tokens(`${a.apellido} ${a.nombre}`)
    const comunes = at.filter((t) => tk.has(t)).length
    const s = comunes / Math.max(2, Math.min(at.length, tk.size))
    if (s > score) { score = s; mejor = a }
  }
  return score >= 0.66 ? mejor : null
}

// ── Planilla ──
const wb = XLSX.read(readFileSync(FILE), { type: "buffer" })
const filas = []
const avisos = []
const resumen = []
for (const hoja of wb.SheetNames) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[hoja], { header: 1, defval: "" })
  const iLabel = rows.findIndex((r) => /nombre y apellido/i.test(clean(r[0])))
  if (iLabel < 1) { avisos.push(`${hoja}: sin encabezado`); continue }
  const matRow = rows[iLabel - 1], labelRow = rows[iLabel]
  const { anio, division } = parseCurso(hoja)
  const curso = cursos.find((c) => c.anio_cursada === anio && String(c.division) === division)
  if (!curso) { avisos.push(`${hoja}: curso ${anio}° ${division} no existe en el ciclo`); continue }

  // Columnas de materias: hasta el primer banner (2026 / notas de avance / intensificación) o la columna REEB
  const cols = []
  for (let c = 2; c < matRow.length; c++) {
    const h = clean(matRow[c]), l = clean(labelRow[c])
    if (/^(2026|notas de avance|periodos de inten|total de est|materias que recursa)/i.test(h) || /^re+b$|rebb|reeb/i.test(l) || h === "2026") break
    if (!h) continue
    const mat = resolverMateria(h, curso)
    if (!mat) avisos.push(`${hoja}: columna "${h}" sin materia en el catálogo`)
    cols.push({ c, header: h, mat })
  }

  const alumnosCurso = (insc ?? []).filter((i) => i.curso_id === curso.id && i.alumnos).map((i) => i.alumnos)
  let nAl = 0, nNotas = 0, sinAl = 0
  for (let r = iLabel + 1; r < rows.length; r++) {
    const row = rows[r]
    const nombre = clean(row[0])
    if (!/[A-Za-zÀ-ÿ]/.test(nombre) || /^(e\.e\.s\.a|materias|nombre y apellido|totales?)/i.test(nombre)) continue
    const vals = cols.map((k) => ({ ...k, raw: clean(row[k.c]) })).filter((k) => k.raw)
    if (!vals.length) continue
    const dni = String(row[1] ?? "").replace(/\D/g, "") || null
    const al = buscarAlumno(alumnosCurso, dni, nombre)
    if (!al) { sinAl++; avisos.push(`${hoja}: alumno sin cruzar "${nombre}" (${dni ?? "sin DNI"})`); continue }
    if (al.activo === false) avisos.push(`${hoja}: ${al.apellido} figura de baja en el sistema pero tiene notas`)
    nAl++
    for (const v of vals) {
      const val = valoracion(v.raw)
      if (val === undefined) { avisos.push(`${hoja}: ${al.apellido} · ${v.header} = "${v.raw}" (no es TEA/TEP/TED, se omite)`); continue }
      if (!v.mat) continue
      filas.push({
        escuela_id: ciclo.escuela_id, ciclo_lectivo_id: ciclo.id, curso_id: curso.id, materia_id: v.mat.id,
        alumno_id: al.id, instancia: "2do_avance", valoracion: val, updated_at: new Date().toISOString(),
      })
      nNotas++
    }
  }
  resumen.push(`${hoja.padEnd(5)} ${String(nAl).padStart(3)} alumnos · ${String(nNotas).padStart(4)} notas · ${sinAl} sin cruzar · materias: ${cols.map((k) => k.mat ? k.mat.nombre : `¿${k.header}?`).join(" | ")}`)
}

// dedup por clave
const vistos = new Map()
for (const f of filas) vistos.set(`${f.curso_id}|${f.materia_id}|${f.alumno_id}`, f)
const final = [...vistos.values()]
const dist = final.reduce((a, f) => ((a[f.valoracion] = (a[f.valoracion] ?? 0) + 1), a), {})

console.log(resumen.join("\n"))
console.log(`\nTotal: ${final.length} notas (${JSON.stringify(dist)})`)
if (avisos.length) { console.log(`\n── Avisos (${avisos.length}) ──`); for (const a of avisos) console.log("  ⚠ " + a) }

if (!RUN) { console.log("\n(dry-run: agregá --run para escribir)"); process.exit(0) }
let ok = 0
for (let i = 0; i < final.length; i += 500) {
  const { error } = await sb.from("notas_avance").upsert(final.slice(i, i + 500), { onConflict: "curso_id,materia_id,alumno_id,instancia" })
  if (error) { console.error("ERROR:", error.message); process.exit(1) }
  ok += Math.min(500, final.length - i)
}
console.log(`\n✓ ${ok} notas de 2do avance guardadas.`)
