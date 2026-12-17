import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getClientes } from "@/lib/queries/clientes"
import { Topbar } from "@/components/shell/topbar"
import { ClientesSection } from "@/components/configuracion/clientes-section"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function ClientesPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const clientes = await getClientes(escuelaId).catch(() => [])

  return (
    <>
      <Topbar
        titulo="Clientes / Destinos"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Clientes y destinos"
          descripcion="Destinos donde se entrega producción: Comedor, kiosco, asilos, carnicerías, etc."
        />
        <ClientesSection clientes={clientes} />
      </main>
    </>
  )
}
