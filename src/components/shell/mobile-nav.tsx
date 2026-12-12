"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, Plus } from "lucide-react"

import { cn } from "@/lib/utils"
import { useSidebar } from "@/components/ui/sidebar"
import { quickNavItems } from "@/lib/nav"
import { puedeVer, moduloDeItem, type PermisoMap } from "@/lib/permisos"
import { navIcon } from "@/components/shell/nav-icons"
import type { AppRole } from "@/types/database"

/**
 * Barra inferior de navegación (solo mobile).
 *
 * Antes: la hamburguesa abría una lista de 26 ítems que no entra en pantalla,
 * así que para llegar a Finanzas o Configuración había que scrollear dentro del
 * menú. Las 4 pantallas que se usan a diario quedaban enterradas entre 22 que
 * se usan una vez por mes.
 *
 * Ahora: 4 destinos al alcance del pulgar según el rol (ver QUICK_NAV en
 * lib/nav.ts) + "Más", que abre el mismo drawer completo. No se pierde ningún
 * ítem; dejan de estar en el camino.
 *
 * Respeta la matriz de permisos: si el rol no puede ver un módulo, no aparece.
 */
export function MobileNav({
  rol,
  permisos = {},
}: {
  rol: AppRole
  permisos?: PermisoMap
}) {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  const items = quickNavItems(rol).filter((i) =>
    puedeVer(moduloDeItem(i), rol, permisos)
  )

  if (items.length === 0) return null
  // Dentro del formulario de carga la barra taparía el botón Guardar.
  if (/^\/cargar\/[^/]+$/.test(pathname)) return null

  // Quien carga producción tiene el botón grande "Cargar" en el medio.
  const conCargar = puedeVer("cargar", rol, permisos) && rol !== "operador_plagas"
  const izq = conCargar ? items.slice(0, 2) : items
  const der = conCargar ? items.slice(2, 3) : []
  const cargarActivo = pathname === "/cargar" || pathname.startsWith("/cargar/")

  return (
    <nav
      aria-label="Navegación principal"
      data-print-hide
      data-barra-movil
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar md:hidden",
        // Respeta la barra de gestos del teléfono.
        "pb-[env(safe-area-inset-bottom)]"
      )}
    >
      <ul className="flex items-stretch">
        {[...izq, ...(conCargar ? [null] : []), ...der].map((item) => {
          if (!item) {
            return (
              <li key="cargar" className="flex-1">
                <Link href="/cargar" aria-current={cargarActivo ? "page" : undefined}
                  className="flex min-h-[56px] flex-col items-center justify-end gap-1 px-1 pb-2 text-center">
                  <span className="-mt-6 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 ring-4 ring-sidebar">
                    <Plus className="size-7" strokeWidth={2.6} />
                  </span>
                  <span className="text-[11px] font-bold leading-tight text-sidebar-foreground">Cargar</span>
                </Link>
              </li>
            )
          }
          const Icon = navIcon(item.icon)
          const activo =
            pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-center transition-colors",
                  activo
                    ? "text-sidebar-primary"
                    : "text-sidebar-foreground/55 active:text-sidebar-foreground"
                )}
              >
                <Icon
                  className="size-5 shrink-0"
                  strokeWidth={activo ? 2.4 : 1.8}
                />
                <span
                  className={cn(
                    "w-full truncate text-[11px] leading-tight",
                    activo && "font-semibold"
                  )}
                >
                  {etiquetaCorta(item.label)}
                </span>
              </Link>
            </li>
          )
        })}

        {/* El menú completo sigue disponible acá. */}
        <li className="flex-1">
          <button
            type="button"
            onClick={() => setOpenMobile(true)}
            className="flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-sidebar-foreground/55 transition-colors active:text-sidebar-foreground"
          >
            <Menu className="size-5 shrink-0" strokeWidth={1.8} />
            <span className="text-[10px] leading-tight">Más</span>
          </button>
        </li>
      </ul>
    </nav>
  )
}

/**
 * Nombres cortos para que la etiqueta no se corte en pantallas de 360px.
 * "Entornos Formativos" no entra en 1/5 de pantalla; "Entornos" sí.
 */
const CORTAS: Record<string, string> = {
  "Entornos Formativos": "Entornos",
  "Panel Académico": "Panel",
  "Notas de Avance": "Notas",
  "Control de Plagas": "Plagas",
  "Intensificación": "Intensif.",
  Cooperadora: "Coop.",
  Configuración: "Config.",
  Calificaciones: "Notas",
  Movimientos: "Movim.",
  Inicio: "Hoy",
}

const etiquetaCorta = (label: string) => CORTAS[label] ?? label
