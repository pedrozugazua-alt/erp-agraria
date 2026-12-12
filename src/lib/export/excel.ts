import * as XLSX from "xlsx"

export type CeldaExcel = string | number | null | undefined

export interface ExportExcelArgs {
  /** Nombre base del archivo, sin extensión. Se le agrega la fecha y `.xlsx`. */
  filename: string
  /** Encabezados de columna (primera fila). */
  headers: string[]
  /** Filas de datos, una por registro. Cada fila es un arreglo alineado con `headers`. */
  rows: CeldaExcel[][]
  /** Nombre de la hoja. */
  sheetName?: string
}

/**
 * Base reutilizable de export a Excel (SheetJS).
 * Corre en el cliente: dispara la descarga del .xlsx en el navegador.
 *
 * Las props son serializables a propósito (headers + matriz de filas), para poder
 * pasarlas desde un Server Component a un botón cliente sin romper el límite RSC.
 */
export function exportToExcel({ filename, headers, rows, sheetName = "Hoja1" }: ExportExcelArgs) {
  const aoa: CeldaExcel[][] = [headers, ...rows]
  const ws = XLSX.utils.aoa_to_sheet(aoa.map((fila) => fila.map((c) => (c == null ? "" : c))))

  // Ancho de columna automático según el contenido más largo
  ws["!cols"] = headers.map((h, i) => {
    const maxLen = Math.max(
      h.length,
      ...rows.map((r) => String(r[i] ?? "").length),
    )
    return { wch: Math.min(Math.max(maxLen + 2, 10), 48) }
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  const stamp = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(wb, `${filename}-${stamp}.xlsx`)
}
