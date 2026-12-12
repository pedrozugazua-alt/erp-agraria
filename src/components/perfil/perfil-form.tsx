"use client"

import { useActionState } from "react"
import { actualizarPerfilPropio } from "@/lib/actions/perfil"

interface Props {
  nombre: string
  apellido: string
  dni: string | null
  telefono: string | null
  avatar_url: string | null
}

export function PerfilForm({ nombre, apellido, dni, telefono, avatar_url }: Props) {
  const [result, action, pending] = useActionState(actualizarPerfilPropio, null)

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
          <input name="nombre" required defaultValue={nombre}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Apellido <span className="text-red-500">*</span></label>
          <input name="apellido" required defaultValue={apellido}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">DNI</label>
          <input name="dni" defaultValue={dni ?? ""}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Teléfono</label>
          <input name="telefono" type="tel" defaultValue={telefono ?? ""}
            placeholder="2664-..."
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Foto de perfil (URL)</label>
        <input name="avatar_url" type="url" defaultValue={avatar_url ?? ""}
          placeholder="https://..."
          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
      </div>

      {result?.error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
      )}
      {result?.ok && !pending && (
        <p className="text-sm text-success bg-success-muted px-3 py-2 rounded border border-success/30">
          ✓ Datos guardados correctamente.
        </p>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={pending}
          className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  )
}
