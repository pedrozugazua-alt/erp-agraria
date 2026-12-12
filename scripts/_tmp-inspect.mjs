import XLSX from "xlsx"
for (const f of process.argv.slice(2)) {
  const wb = XLSX.readFile(f)
  console.log("\n#####", f, wb.SheetNames)
  for (const n of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" })
    console.log(`\n=== ${n} (${rows.length} filas)`)
    for (const r of rows.slice(0, 9)) console.log(JSON.stringify(r).slice(0, 400))
  }
}
