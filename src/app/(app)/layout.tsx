import { redirect } from "next/navigation"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { MobileNav } from "@/components/shell/mobile-nav"
import { getSession } from "@/lib/auth/actions"
import { getPermisosRol } from "@/lib/queries/permisos"
import { Suspense } from "react"
import { BarraCarga } from "@/components/shell/barra-carga"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()

  if (!session || !session.roles.length) {
    redirect("/login")
  }

  // El operador de plagas queda encerrado en su módulo: si no tiene ningún otro
  // rol del sistema, no puede ver el resto de la app (ni entrando por URL).
  if (session.roles.every((r) => r.rol === "operador_plagas")) {
    redirect("/plagas")
  }

  const activeRole = session.roles[0]
  const nombreCompleto = session.profile
    ? `${session.profile.nombre} ${session.profile.apellido}`.trim()
    : session.user.email ?? "Usuario"

  const permisos = await getPermisosRol(activeRole.escuela_id, activeRole.rol).catch(() => ({}))

  return (
    <SidebarProvider>
      <Suspense fallback={null}><BarraCarga /></Suspense>
      <AppSidebar
        rol={activeRole.rol}
        nombreCompleto={nombreCompleto}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
        permisos={permisos}
      />
      {/* overflow-x-clip: nada puede ensanchar la página en el celular (las tablas anchas scrollean en su propia caja) */}
      <SidebarInset className="min-w-0 overflow-x-clip bg-background">
        {/* pb-16 en mobile: deja lugar a la barra inferior para que no tape el
            último bloque de contenido ni los botones de un formulario. */}
        <div className="pb-16 md:pb-0">{children}</div>
      </SidebarInset>
      <MobileNav rol={activeRole.rol} permisos={permisos} />
    </SidebarProvider>
  )
}
