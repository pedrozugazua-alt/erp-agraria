"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, LogOut } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { NAV, ROL_LABELS } from "@/lib/nav"
import { puedeVer, moduloDeItem, type PermisoMap } from "@/lib/permisos"
import type { AppRole } from "@/types/database"
import { signOut } from "@/lib/auth/actions"
import { navIcon } from "@/components/shell/nav-icons"


interface AppSidebarProps {
  rol: AppRole
  nombreCompleto: string
  escuelaNombre: string
  permisos?: PermisoMap
}

const CLAVE_PLEGADOS = "erp.sidebar.plegados"

// Store mínimo sobre localStorage (useSyncExternalStore evita el mismatch de
// hidratación: el servidor siempre ve todo desplegado).
const EVENTO = "erp-sidebar-plegados"
const leerRaw = () => { try { return localStorage.getItem(CLAVE_PLEGADOS) ?? "{}" } catch { return "{}" } }
const suscribir = (cb: () => void) => { window.addEventListener(EVENTO, cb); return () => window.removeEventListener(EVENTO, cb) }

// Páginas sin ítem propio en el menú → ítem que se ilumina
const OCULTAS_EN: [string, string][] = [
  ["/recursantes", "/alertas"],
  ["/intensificacion", "/alertas"],
  ["/stock", "/entornos"],
  ["/movimientos", "/entornos"],
  ["/lotes", "/entornos"],
  ["/alimento", "/entornos"],
  ["/recursos", "/entornos"],
  ["/ventas", "/salidas"],
  ["/combustibles", "/vehiculos"],
  ["/calificaciones", "/notas-avance"],
  ["/panel-academico", "/alumnos"],
  ["/actividades", "/pasantias"],
  ["/integraciones", "/pasantias"],
]

export function AppSidebar({ rol, nombreCompleto, escuelaNombre, permisos = {} }: AppSidebarProps) {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()
  // Visibilidad: respeta la matriz de permisos (con default = comportamiento histórico del nav)
  const nav = NAV.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.oculto && !item.ocultoPara?.includes(rol) && puedeVer(moduloDeItem(item), rol, permisos)),
  })).filter((section) => section.items.length > 0)
  const iniciales = nombreCompleto.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()

  // Un solo ítem activo: el href más largo que coincide (así /asistencia/lista no
  // prende también "Asistencia"). Las páginas ocultas iluminan a su ítem padre.
  const ruta = OCULTAS_EN.find(([pre]) => pathname === pre || pathname.startsWith(pre + "/"))?.[1] ?? pathname
  const activeHref = nav.flatMap((s) => s.items).map((i) => i.href)
    .filter((h) => ruta === h || ruta.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0]

  // Todos los grupos arrancan desplegados (antes se veían 3 títulos cerrados y
  // había que adivinar dónde estaba cada cosa). Se pueden plegar y se recuerda.
  const raw = useSyncExternalStore(suscribir, leerRaw, () => "{}")
  const plegados = JSON.parse(raw) as Record<string, boolean>
  const toggle = (title: string) => {
    try { localStorage.setItem(CLAVE_PLEGADOS, JSON.stringify({ ...plegados, [title]: !plegados[title] })) } catch {}
    window.dispatchEvent(new Event(EVENTO))
  }

  return (
    <Sidebar className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <Link href="/dashboard" onClick={() => setOpenMobile(false)} className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-escuela.png" alt="Escuela Agraria Bernardo Yraizoz" className="size-12 shrink-0 object-contain" />
          <span className="min-w-0">
            <span className="block text-[15px] font-extrabold leading-tight tracking-tight text-white">Escuela Agraria</span>
            <span className="mt-0.5 block truncate text-xs font-semibold text-sidebar-foreground/65">{escuelaNombre}</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-2.5 py-3">
        {nav.map((section) => {
          const abierto = !section.title || !plegados[section.title]
          const tieneActivo = section.items.some((i) => i.href === activeHref)
          return (
          <SidebarGroup key={section.title ?? "main"} className={cn("px-0", section.title ? "pt-3 pb-1" : "pb-1")}>
            {section.title && (
              <SidebarGroupLabel
                render={
                  <button
                    type="button"
                    data-compact
                    onClick={() => toggle(section.title!)}
                    aria-expanded={abierto}
                  />
                }
                className="mb-0.5 flex h-6 w-full items-center gap-1.5 px-3 text-[10px] font-extrabold tracking-widest text-sidebar-foreground/55 uppercase transition-colors hover:text-sidebar-foreground/80"
              >
                {section.title}
                {!abierto && tieneActivo && <span className="size-1.5 rounded-full bg-sidebar-primary" />}
                <ChevronRight
                  className={cn(
                    "ml-auto size-3.5 shrink-0 opacity-60 transition-transform",
                    abierto && "rotate-90"
                  )}
                />
              </SidebarGroupLabel>
            )}
            <SidebarMenu hidden={!abierto}>
              {section.items.map((item) => {
                const Icon = navIcon(item.icon)
                const active = item.href === activeHref
                return (
                  <SidebarMenuItem key={item.href} className={cn(item.soloMovil && "md:hidden")}>
                    <SidebarMenuButton
                      isActive={active}
                      render={
                        <Link
                          href={item.href}
                          onClick={() => setOpenMobile(false)}
                          className={cn(
                            "h-9 gap-2.5 rounded-lg px-3",
                            active ? "bg-white font-bold text-sidebar-primary-foreground hover:bg-white hover:text-sidebar-primary-foreground" : "font-semibold text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-white"
                          )}
                        />
                      }
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="text-[13px]">{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-3 py-3">
        <div className="flex items-center gap-2.5">
          <Link href="/perfil" onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5 flex-1 min-w-0 hover:opacity-80 transition-opacity" title="Mi perfil">
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="bg-sidebar-accent text-xs font-extrabold text-white">
                {iniciales}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold leading-tight text-white">{nombreCompleto}</p>
              <p className="truncate text-xs leading-tight text-sidebar-foreground/60">
                {ROL_LABELS[rol]}
              </p>
            </div>
          </Link>
          <form action={signOut}>
            <button type="submit" title="Salir" data-compact className="group rounded-md p-1.5 transition-colors hover:bg-danger/10">
              <LogOut className="size-3.5 text-sidebar-foreground/40 transition-colors group-hover:text-danger" />
            </button>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
