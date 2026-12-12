import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { PLAGAS_ROLES } from "@/lib/nav"

/**
 * Shell del módulo de Control de Plagas.
 * Vive en su propio route group para que el `operador_plagas` (que NO puede ver
 * el resto del sistema) tenga acá su único espacio. También entran los admins.
 */
export default async function PlagasLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session || !session.roles.length) redirect("/login")

  // Solo roles habilitados para plagas (operador dedicado + administración).
  const habilitado = session.roles.some((r) => PLAGAS_ROLES.includes(r.rol))
  if (!habilitado) redirect("/dashboard")

  return <div className="min-h-screen bg-background">{children}</div>
}
