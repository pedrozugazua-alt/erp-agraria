import * as XLSX from "xlsx"
import { readFileSync } from "node:fs"

const FILE = process.argv[2]
const wb = XLSX.read(readFileSync(FILE), { type: "buffer", cellDates: true })

console.log(`Hojas (${wb.SheetNames.length}): ${wb.SheetNames.join(" | ")}\n`)

for (const name of wb.SheetNames) {
  const ws = wb.Sheets[name]
  const ref = ws["!ref"] ?? "vacía"
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: "" })
  console.log(`══ Hoja "${name}" · rango ${ref} · ${rows.length} filas ══`)
  rows.slice(0, 8).forEach((r, i) => {
    const cells = r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c))).map((s) => (s.length > 18 ? s.slice(0, 17) + "…" : s))
    console.log(`  [${i}] ${cells.join(" | ")}`)
  })
  console.log("")
}
