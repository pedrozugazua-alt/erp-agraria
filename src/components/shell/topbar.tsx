"use client"

import { SidebarTrigger } from "@/components/ui/sidebar"
import type { AppRole } from "@/types/database"

interface TopbarProps {
  titulo: string
  subtitulo?: string
  rol: AppRole
  escuelaNombre: string
  /** Acciones de la pantalla (la principal, última). */
  children?: React.ReactNode
  /** La pantalla dibuja su propio encabezado en la compu (ej. el entorno): solo la barra del celular. */
  soloMovil?: boolean
}

/**
 * Encabezado de pantalla (rediseño 2026-10-31).
 *  - celular: barra verde fija con el menú, el logo y el título;
 *  - compu: título grande sobre el fondo de la página, acciones a la derecha
 *    (el menú lateral ya muestra la escuela, no hace falta repetirla).
 */
export function Topbar({ titulo, subtitulo, children, soloMovil }: TopbarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-sidebar px-3 text-sidebar-foreground md:hidden">
        <SidebarTrigger className="-ml-1 size-10 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-escuela.png" alt="" className="size-9 shrink-0 object-contain" />
        <h1 className="min-w-0 flex-1 truncate text-base font-bold text-white">{titulo}</h1>
      </header>

      {!soloMovil && <header className="flex flex-col gap-3 px-3 pt-4 sm:px-6 md:flex-row md:items-end md:justify-between md:pt-6">
        <div className="hidden min-w-0 md:block">
          <h1 className="truncate text-[22px] font-extrabold leading-7 tracking-tight text-foreground">{titulo}</h1>
          {subtitulo && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{subtitulo}</p>}
        </div>
        {subtitulo && <p className="text-sm text-muted-foreground md:hidden">{subtitulo}</p>}
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      </header>}
    </>
  )
}
