"use client"

import { useState, useTransition } from "react"
import { NAV, ROL_LABELS } from "@/lib/nav"
import { ROLES_CONFIGURABLES, efectivoPermiso, moduloDeHref, type PermisoMap } from "@/lib/permisos"
import { setPermiso } from "@/lib/actions/permisos"
import type { RolPermisoRow } from "@/lib/queries/permisos"
import type { AppRole } from "@/types/database"
import { Eye, Pencil } from "lucide-react"
import { toast } from "sonner"

export function PermisosMatriz({ permisos }: { permisos: RolPermisoRow[] }) {
  const [rol, setRol] = useState<AppRole>(ROLES_CONFIGURABLES[0])
  const [pending, startTransition] = useTransition()
  // Overrides locales (optimistas) keyed por `${rol}__${modulo}`
  const [local, setLocal] = useState<Record<string, { ver: boolean; editar: boolean }>>({})

  // Mapa de filas guardadas por rol
  const serverMap: Record<string, PermisoMap> = {}
  for (const r of permisos) {
    if (!serverMap[r.rol]) serverMap[r.rol] = {}
    serverMap[r.rol][r.modulo] = { ver: r.puede_ver, editar: r.puede_editar }
  }

  const current = (modulo: string): { ver: boolean; editar: boolean } => {
    const key = `${rol}__${modulo}`
    if (local[key]) return local[key]
    return efectivoPermiso(modulo, rol, serverMap[rol] ?? {})
  }

  const guardar = (modulo: string, ver: boolean, editar: boolean) => {
    const editarFinal = ver && editar
    const key = `${rol}__${modulo}`
    setLocal((p) => ({ ...p, [key]: { ver, editar: editarFinal } }))
    startTransition(async () => {
      const r = await setPermiso(rol, modulo, ver, editarFinal)
      if (r?.error) toast.error(r.error)
    })
  }

  return (
    <div className="space-y-4">
      {/* Selector de rol */}
      <div className="flex flex-wrap gap-1.5">
        {ROLES_CONFIGURABLES.map((r) => (
          <button
            key={r}
            onClick={() => setRol(r)}
            className={`text-xs rounded-full px-3 py-1.5 border transition ${
              rol === r
                ? "bg-primary text-white border-primary"
                : "bg-card text-foreground border-border hover:bg-muted"
            }`}
          >
            {ROL_LABELS[r]}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Configurá qué <span className="font-medium">ve</span> y qué puede <span className="font-medium">editar</span> el rol{" "}
        <span className="font-medium text-success">{ROL_LABELS[rol]}</span>. Directora, inspector y director provincial
        siempre tienen acceso total.
      </p>

      <div className="space-y-4">
        {NAV.map((sec, i) => {
          // Los atajos (con `modulo` propio) comparten permiso con su módulo: no se repiten
          const items = sec.items.filter((it) => moduloDeHref(it.href) !== "dashboard" && !it.modulo)
          if (items.length === 0) return null
          return (
            <div key={i}>
              {sec.title && (
                <h4 className="text-label font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">{sec.title}</h4>
              )}
              <div className="bg-card rounded-lg border border-border divide-y divide-border">
                {items.map((it) => {
                  const modulo = moduloDeHref(it.href)
                  const { ver, editar } = current(modulo)
                  return (
                    <div key={it.href} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span className="text-sm text-foreground">{it.label}</span>
                      <div className="flex items-center gap-4 shrink-0">
                        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                          <Eye className="w-3.5 h-3.5" />
                          <input
                            type="checkbox"
                            checked={ver}
                            disabled={pending}
                            onChange={(e) => guardar(modulo, e.target.checked, editar)}
                            className="accent-primary"
                          />
                          Ver
                        </label>
                        <label className={`flex items-center gap-1.5 text-xs cursor-pointer ${ver ? "text-muted-foreground" : "text-[#cbd5c8] cursor-not-allowed"}`}>
                          <Pencil className="w-3.5 h-3.5" />
                          <input
                            type="checkbox"
                            checked={editar}
                            disabled={pending || !ver}
                            onChange={(e) => guardar(modulo, ver, e.target.checked)}
                            className="accent-primary"
                          />
                          Editar
                        </label>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
