"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"

interface Props {
  action: (formData: FormData) => Promise<void>
  fields: Record<string, string>  // ej: { colmena_id: "abc", entorno_id: "xyz" }
  label?: string
  className?: string
}

export function DeleteEntityButton({ action, fields, label = "Eliminar", className }: Props) {
  const [confirm, setConfirm] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()

  function handleDelete() {
    const fd = new FormData()
    for (const [k, v] of Object.entries(fields)) fd.set(k, v)
    start(async () => { await action(fd); router.refresh() })
  }

  if (confirm) {
    return (
      <span className={`inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 ${className ?? ""}`}>
        <span className="text-label text-red-700">¿Eliminar?</span>
        <button type="button" onClick={handleDelete} disabled={pending}
          className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
          {pending ? "…" : "Sí"}
        </button>
        <button type="button" onClick={() => setConfirm(false)} className="text-label text-muted-foreground hover:text-foreground ml-0.5">
          No
        </button>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); setConfirm(true) }}
      className={`inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-red-600 hover:bg-red-50 px-2 py-1 rounded transition-colors ${className ?? ""}`}
      title={label}
    >
      <Trash2 className="w-3 h-3" />
      <span className="text-label">{label}</span>
    </button>
  )
}
