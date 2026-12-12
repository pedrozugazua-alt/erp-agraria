"use client"

import { Printer } from "lucide-react"

interface Props {
  label?: string
  className?: string
}

/**
 * Botón reutilizable "Imprimir / Guardar PDF".
 * Dispara el diálogo de impresión del navegador (que permite guardar como PDF).
 * Combinar con la utilidad CSS `print:hidden` para ocultar controles al imprimir,
 * y `data-print-hide` para ocultar cualquier elemento por fuera de Tailwind.
 */
export function PrintButton({ label = "Imprimir / Guardar PDF", className }: Props) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={
        className ??
        "flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors"
      }
    >
      <Printer className="w-4 h-4" />
      {label}
    </button>
  )
}
