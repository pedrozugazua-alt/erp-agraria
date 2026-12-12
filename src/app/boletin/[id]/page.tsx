import { redirect, notFound } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCicloActivo } from "@/lib/queries/academico"
import { getBoletinAlumno } from "@/lib/queries/boletin"
import { BoletinDocumento } from "@/components/academico/boletin-documento"
import { BoletinToolbar } from "@/components/academico/boletin-toolbar"

export default async function BoletinPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaNombre = activeRole.escuelas?.nombre ?? "Escuela Agraria"

  const { id } = await params
  const cicloActivo = await getCicloActivo(activeRole.escuela_id).catch(() => null)
  const boletin = await getBoletinAlumno(activeRole.escuela_id, id, cicloActivo?.id)
  if (!boletin) notFound()

  const hoy = new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })

  return (
    <div className="min-h-screen bg-background print:bg-card p-4 sm:p-8 print:p-0">
      <BoletinToolbar backHref={`/alumnos/${id}`} />
      <BoletinDocumento boletin={boletin} escuelaNombre={escuelaNombre} hoy={hoy} />
    </div>
  )
}
