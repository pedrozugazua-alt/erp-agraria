"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { PrintButton } from "@/components/export/print-button"

export function BoletinToolbar({ backHref }: { backHref: string }) {
  const router = useRouter()
  return (
    <div className="print:hidden flex items-center justify-between max-w-[800px] mx-auto mb-4">
      <button onClick={() => conCarga(router).push(backHref)}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" /> Volver
      </button>
      <PrintButton />
    </div>
  )
}
