"use client"

// Botón de borrado con confirmación inline, reutilizable. Recibe la server action
// de eliminación y los campos del FormData a enviar.

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"

export function ConfirmDeleteButton({
  action, fields,
}: {
  action: (fd: FormData) => Promise<void>
  fields: Record<string, string>
}) {
  const [confirm, setConfirm] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()

  function go() {
    const fd = new FormData()
    Object.entries(fields).forEach(([k, v]) => fd.set(k, v))
    start(async () => { await action(fd); router.refresh() })
  }

  if (!confirm) {
    return (
      <button type="button" onClick={() => setConfirm(true)} title="Eliminar"
        className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
      <span className="text-label text-red-700">¿Eliminar?</span>
      <button onClick={go} disabled={pending} className="text-label font-semibold text-red-700 disabled:opacity-50">{pending ? "…" : "Sí"}</button>
      <button onClick={() => setConfirm(false)} className="text-label text-muted-foreground">No</button>
    </span>
  )
}
