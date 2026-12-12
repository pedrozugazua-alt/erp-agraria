"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import { Printer, ArrowLeft } from "lucide-react"

export function ComprobanteToolbar() {
  const router = useRouter()
  return (
    <div className="print:hidden flex items-center justify-between max-w-[800px] mx-auto mb-4">
      <button onClick={() => conCarga(router).push("/cooperadora")}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" /> Volver a caja
      </button>
      <button onClick={() => window.print()}
        className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors">
        <Printer className="w-4 h-4" /> Imprimir / Guardar PDF
      </button>
    </div>
  )
}
