import * as XLSX from "xlsx"
import { readFileSync } from "node:fs"

const FILE = process.argv[2]
const wb = XLSX.read(readFileSync(FILE), { type: "buffer", cellDates: true })
const clean = (s) => String(s ?? "").trim()
const SECTION = /2026|notas de avance|periodos|intensif|^re+b$|rebb|reeb|total de est|materias que recursa|adeuda|^marzo$|^julio$|^diciembre|^febrero|^pp$/i

for (const sheet of wb.SheetNames) {
  const ws = wb.Sheets[sheet]
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: "" })
  const labelIdx = rows.findIndex((r) => /nombre y apellido/i.test(clean(r[0])))
  if (labelIdx < 1) continue
  const matRow = rows[labelIdx - 1]
  const labelRow = rows[labelIdx]

  // detectar fin de materias
  let matEnd = 2
  for (let c = 2; c < matRow.length; c++) {
    const h1 = clean(matRow[c]); const h2 = clean(labelRow[c])
    if (!h1 && !h2) { if (matEnd > 2) break; else continue }
    if (SECTION.test(h1) || SECTION.test(h2)) { matEnd = c; break }
    matEnd = c + 1
  }

  const maxCol = Math.max(...rows.map((r) => r.length))
  console.log(`\n══════ ${sheet} (materias terminan en col ${matEnd}) ══════`)
  for (let c = matEnd; c < maxCol; c++) {
    const h1 = clean(matRow[c]); const h2 = clean(labelRow[c])
    const vals = []
    for (let r = labelIdx + 1; r < rows.length; r++) {
      const v = clean(rows[r][c]); if (v) vals.push(v)
    }
    if (!h1 && !h2 && vals.length === 0) continue
    console.log(`  col ${c} · H1="${h1}" H2="${h2}" · ${vals.length} valores`)
    vals.forEach((v) => console.log(`        • ${v}`))
  }
}
