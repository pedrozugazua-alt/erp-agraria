"use client"

import { revocarRol } from "@/lib/actions/configuracion"

/** "Revocar" pedía cero confirmación: un toque y la persona perdía el acceso. */
export function RevocarRolButton({ userRolId, nombre }: { userRolId: string; nombre: string }) {
  return (
    <form
      action={revocarRol}
      onSubmit={(e) => {
        if (!confirm(`¿Quitarle el acceso a ${nombre}? No va a poder entrar al sistema hasta que lo reactives (abajo, en "Sin acceso").`)) e.preventDefault()
      }}
    >
      <input type="hidden" name="user_rol_id" value={userRolId} />
      <button type="submit" className="text-xs text-muted-foreground transition-colors hover:text-danger">
        Revocar
      </button>
    </form>
  )
}
