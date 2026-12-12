import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCicloActivo } from "@/lib/queries/academico"
import { getBoletinesCurso } from "@/lib/queries/boletin"
import { BoletinDocumento } from "@/components/academico/boletin-documento"
import { BoletinToolbar } from "@/components/academico/boletin-toolbar"

export default async function BoletinesCursoPage({ params }: { params: Promise<{ cursoId: string }> }) {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const escuelaNombre = activeRole.escuelas?.nombre ?? "Escuela Agraria"

  const { cursoId } = await params
  const ciclo = await getCicloActivo(activeRole.escuela_id).catch(() => null)
  if (!ciclo) redirect("/notas-avance")

  const { curso_label, boletines } = await getBoletinesCurso(cursoId, ciclo.id)
  const hoy = new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })

  return (
    <div className="min-h-screen bg-background print:bg-card p-4 sm:p-8 print:p-0">
      <div className="print:hidden max-w-[800px] mx-auto mb-2">
        <p className="text-sm text-muted-foreground">
          Boletines de <span className="font-medium text-foreground">{curso_label}</span> · {boletines.length} alumno{boletines.length !== 1 ? "s" : ""}
        </p>
      </div>
      <BoletinToolbar backHref={`/notas-avance?vista=planilla&cursoId=${cursoId}`} />

      {boletines.length === 0 ? (
        <p className="max-w-[800px] mx-auto text-center text-sm text-muted-foreground py-12">
          No hay alumnos con datos en este curso.
        </p>
      ) : (
        boletines.map((b, idx) => (
          <div
            key={b.alumno.id}
            className={idx < boletines.length - 1 ? "break-after-page mb-8 print:mb-0" : ""}
          >
            <BoletinDocumento boletin={b} escuelaNombre={escuelaNombre} hoy={hoy} />
          </div>
        ))
      )}
    </div>
  )
}
