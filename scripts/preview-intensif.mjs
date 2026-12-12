// PREVIEW (no escribe en DB): interpreta las columnas de intensificación.
import * as XLSX from "xlsx"
import { readFileSync } from "node:fs"

const FILE = process.argv[2]
const wb = XLSX.read(readFileSync(FILE), { type: "buffer", cellDates: true })
const clean = (s) => String(s ?? "").trim()
const SECTION = /2026|notas de avance|periodos|intensif|^re+b$|rebb|reeb|total de est|materias que recursa|adeuda|^marzo$|^julio$|^diciembre|^febrero|^pp$/i

// Diccionario abreviatura(normalizada) -> materia canónica
const DIC = {
  MTS: "MATEMATICA", MAT: "MATEMATICA", MATE: "MATEMATICA", MATEMATICA: "MATEMATICA",
  IGL: "INGLES", IGLES: "INGLES", ING: "INGLES", INGLES: "INGLES",
  FQ: "FISICO QUIMICA", FISICOQUIMICA: "FISICO QUIMICA",
  FISC: "FISICA", FIS: "FISICA", FISICA: "FISICA", FISCA: "FISICA", FISICACLAS: "FISICA",
  QUI: "QUIMICA", QUIM: "QUIMICA", QUIMICA: "QUIMICA", QUMICA: "QUIMICA", QIIMICA: "QUIMICA",
  HIST: "HISTORIA", HISTORIA: "HISTORIA", HIT: "HISTORIA", HISTIA: "HISTORIA",
  GEO: "GEOGRAFIA", GEOGRAF: "GEOGRAFIA", GEOGRAFIA: "GEOGRAFIA",
  BIO: "BIOLOGIA", BIOLO: "BIOLOGIA", BIOLOGIA: "BIOLOGIA",
  PLG: "PRACT. DEL LENGUAJE", PLENG: "PRACT. DEL LENGUAJE", PLENGUAJE: "PRACT. DEL LENGUAJE",
  CCD: "C.D.C", CDC: "C.D.C", CDD: "C.D.C",
  CS: "CS. NATURALES", CSNA: "CS. NATURALES", CSNATURALES: "CS. NATURALES", CSNATURAL: "CS. NATURALES",
  CSSOCIALES: "CS. SOCIALES", SOCIALES: "CS. SOCIALES",
  FORRAJE: "FORRAJES", FORRAJES: "FORRAJES", FORREJE: "FORRAJES", FORRAJES2: "FORRAJES",
  GANADERIA: "GANADERIA", GANDERIA: "GANADERIA", GANAD: "GANADERIA",
  MEC: "MECANICA AGRICOLA", MECANICA: "MECANICA AGRICOLA", MECAN: "MECANICA AGRICOLA", MECNICA: "MECANICA AGRICOLA", MCAGR: "MECANICA AGRICOLA",
  ORG: "ORG. Y GESTION", ORGESTION: "ORG. Y GESTION", ORGA: "ORG. Y GESTION", ORGYGESTION: "ORG. Y GESTION", ORGANIZYGESTION: "ORG. Y GESTION",
  OLEAGINOSAS: "OLEAGINOSAS",
  CEREALES: "CEREALES",
  SALUD: "SALUD Y ADOLESCENCIA",
  POLI: "POLITICA Y CIUD", CUI: "POLITICA Y CIUD",
  VIVERO: "VIVERO", GRANJA: "GRANJA",
  AGROALI: "AGROALIMENTOS", AGROALIMENTOS: "AGROALIMENTOS",
}
const NOISE = /^(intensifica\w*|intensif\w*|recursan?\w*|recurso|recursa|rescursan|tep|tea|ted|adeuda|sin|de|años?|estudiantes|pase|pasa|ingreso|cetp|cpt|entrevista|y|el|la|los|para|con|secretaria|abuela|inasistencia|citacion)$/i

const norm = (s) => clean(s).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z]/g, "")

function parseCell(raw) {
  const txt = clean(raw)
  if (!txt) return []
  // sacar frases de conteo tipo "INTENSIFICAN:9", "13 ESTUDIANTES"
  if (/estudiantes|intensifican\s*[:;]?\s*\d|^\d+\s/i.test(txt) && !/\//.test(txt)) return []
  const out = []
  // separar por / , //
  for (let tk of txt.split(/[\/,]+/)) {
    tk = clean(tk)
    if (!tk) continue
    // año: dígito pegado o "DE X" o "X AÑO" o "X°"
    let anio = null
    const ym = tk.match(/(?:de\s*)?(\d)\s*(?:°|años?)?\b/i) || tk.match(/([1-7])(?=\D*$)/)
    if (ym) anio = parseInt(ym[1], 10)
    // posible "FISICA Y GANADERIA" -> dos
    const subs = tk.split(/\sY\s|\sy\s/)
    for (const sub of subs) {
      const key = norm(sub)
      if (!key || key.length < 2 || NOISE.test(sub.trim())) continue
      // intentar match exacto, luego por prefijo
      let materia = DIC[key]
      if (!materia) {
        const hit = Object.keys(DIC).find((k) => key.startsWith(k) || k.startsWith(key.slice(0, 4)))
        if (hit) materia = DIC[hit]
      }
      out.push({ raw: sub.trim(), key, materia: materia ?? null, anio })
    }
  }
  return out
}

// recolectar celdas de intensificación
let cells = 0, items = 0, mapped = 0
const unmapped = new Map()
const samples = []
for (const sheet of wb.SheetNames) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, blankrows: false, defval: "" })
  const labelIdx = rows.findIndex((r) => /nombre y apellido/i.test(clean(r[0])))
  if (labelIdx < 1) continue
  const matRow = rows[labelIdx - 1], labelRow = rows[labelIdx]
  // fin de materias
  let matEnd = 2
  for (let c = 2; c < matRow.length; c++) {
    const h1 = clean(matRow[c]), h2 = clean(labelRow[c])
    if (!h1 && !h2) { if (matEnd > 2) break; else continue }
    if (SECTION.test(h1) || SECTION.test(h2)) { matEnd = c; break }
    matEnd = c + 1
  }
  // columnas de intensificación: header intensif/adeuda + columnas sin header con texto de lista
  const intCols = []
  for (let c = matEnd; c < matRow.length; c++) {
    const h1 = clean(matRow[c]), h2 = clean(labelRow[c])
    if (/intensif|adeuda/i.test(h1) || /intensif|adeuda/i.test(h2)) intCols.push(c)
    else if (!h1 && !h2) intCols.push(c) // sin etiqueta: puede tener listas
  }
  for (let r = labelIdx + 1; r < rows.length; r++) {
    for (const c of intCols) {
      const v = clean(rows[r][c])
      if (!v || !/[a-z]/i.test(v)) continue
      const parsed = parseCell(v)
      if (!parsed.length) continue
      cells++
      for (const p of parsed) {
        items++
        if (p.materia) mapped++
        else unmapped.set(p.key, (unmapped.get(p.key) ?? 0) + 1)
      }
      if (samples.length < 18) samples.push({ sheet, v, parsed })
    }
  }
}

console.log(`Celdas con intensificación: ${cells}`)
console.log(`Ítems (materias) detectados: ${items} · mapeados: ${mapped} (${Math.round(mapped / items * 100)}%) · sin mapear: ${items - mapped}`)
console.log(`\n── Tokens SIN mapear (revisar diccionario) ──`)
;[...unmapped.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log(`  ${k}  ×${n}`))
console.log(`\n── Muestras de interpretación ──`)
for (const s of samples) {
  const txt = s.parsed.map((p) => p.materia ? `${p.materia}${p.anio ? `(${p.anio}°)` : ""}` : `??${p.raw}`).join(", ")
  console.log(`  [${s.sheet}] "${s.v}"\n        → ${txt}`)
}
