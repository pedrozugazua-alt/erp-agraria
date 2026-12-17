import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getPermisosEscuela } from "@/lib/queries/permisos"
import { Topbar } from "@/components/shell/topbar"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"
import { PermisosMatriz } from "@/components/configuracion/permisos-matriz"

const PUEDE_CONFIGURAR = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]

export default async function PermisosPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const permisos = await getPermisosEscuela(activeRole.escuela_id).catch(() => [])

  return (
    <>
      <Topbar
        titulo="Permisos por rol"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Permisos por rol"
          descripcion="Definí qué módulos ve y cuáles puede editar cada rol. Lo que no configures usa el comportamiento por defecto."
        />
        <PermisosMatriz permisos={permisos} />
      </main>
    </>
  )
}
