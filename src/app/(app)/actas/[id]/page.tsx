import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { requireVer } from "@/lib/auth/gate"
import { getActaById } from "@/lib/queries/actas"
import { getAlumnos, getDocentesEscuela } from "@/lib/queries/academico"
import { getActaTipoConfig } from "@/lib/actas-templates"
import { Topbar } from "@/components/shell/topbar"
import { ActaVistaImprimible } from "@/components/actas/acta-vista-imprimible"
import { ChevronLeft } from "lucide-react"
import { fechaLocal } from "@/lib/utils"

const PUEDE_BORRAR = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"]

export default async function ActaDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const session = (await requireVer("actas")).session
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]

  const [acta, todosAlumnos, todosDocentes] = await Promise.all([
    getActaById(id).catch(() => null),
    getAlumnos(activeRole.escuela_id).catch(() => []),
    getDocentesEscuela(activeRole.escuela_id).catch(() => []),
  ])

  if (!acta) notFound()

  const cfg = getActaTipoConfig(acta.tipo)
  const alumnosResueltos = (acta.alumnos_ids ?? [])
    .map((aid) => todosAlumnos.find((a) => a.id === aid))
    .filter(Boolean) as { id: string; nombre: string; apellido: string; dni: string | null }[]

  const docentesResueltos = (acta.docentes_ids ?? [])
    .map((did) => todosDocentes.find((d) => d.user_id === did))
    .filter(Boolean) as { user_id: string; rol: string; nombre: string; apellido: string }[]

  const puedeBorrar = PUEDE_BORRAR.includes(activeRole.rol)

  return (
    <>
      <Topbar
        titulo={cfg.label}
        subtitulo={acta.libro || acta.folio ? `Libro ${acta.libro ?? "—"} · Folio ${acta.folio ?? "—"}${acta.numero ? ` · N° ${acta.numero}` : ""}` : `Acta del ${fechaLocal(acta.fecha).toLocaleDateString("es-AR")}`}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6 space-y-4 print:p-0">
        <Link href="/actas"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors print:hidden">
          <ChevronLeft className="w-3.5 h-3.5" />
          Volver a Actas
        </Link>

        <ActaVistaImprimible
          acta={acta}
          escuelaNombre={activeRole.escuelas?.nombre ?? ""}
          alumnosResueltos={alumnosResueltos}
          docentesResueltos={docentesResueltos}
          puedeBorrar={puedeBorrar}
        />
      </main>
    </>
  )
}
