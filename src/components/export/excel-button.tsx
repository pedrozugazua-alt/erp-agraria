"use client"

import { Download } from "lucide-react"
import { exportToExcel, type CeldaExcel } from "@/lib/export/excel"

interface Props {
  filename: string
  headers: string[]
  rows: CeldaExcel[][]
  sheetName?: string
  label?: string
  disabled?: boolean
  className?: string
}

/**
 * Botón reutilizable "Exportar Excel". Recibe headers + filas ya armadas
 * (serializables), así puede usarse desde Server Components.
 */
export function ExcelButton({
  filename, headers, rows, sheetName, label = "Exportar Excel", disabled, className,
}: Props) {
  const vacio = rows.length === 0
  return (
    <button
      type="button"
      onClick={() => exportToExcel({ filename, headers, rows, sheetName })}
      disabled={disabled || vacio}
      title={vacio ? "No hay datos para exportar" : undefined}
      className={
        className ??
        "flex items-center gap-1.5 px-3 py-2 bg-card border border-border text-foreground text-sm font-medium rounded-lg hover:bg-card transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      }
    >
      <Download className="w-4 h-4" />
      {label}
    </button>
  )
}
