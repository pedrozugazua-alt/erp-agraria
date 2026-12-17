import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getMaterias } from "@/lib/queries/academico"
import { Topbar } from "@/components/shell/topbar"
import { NuevaMateriaDialog } from "@/components/configuracion/nueva-materia-dialog"
import { MateriasFiltradas } from "@/components/configuracion/materias-filtradas"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function MateriasPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const materias = await getMaterias(escuelaId).catch(() => [])
  const globales = materias.filter((m) => m.es_global).map((m) => ({ id: m.id, nombre: m.nombre }))

  return (
    <>
      <Topbar
        titulo="Materias"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Catálogo de materias"
          descripcion={`${materias.length} materia${materias.length !== 1 ? "s" : ""} registrada${materias.length !== 1 ? "s" : ""}. Agrupadas por año académico.`}
          actions={<NuevaMateriaDialog globales={globales} />}
        />

        {materias.length === 0 ? (
          <div className="bg-card rounded-lg border border-border py-12 text-center">
            <p className="text-sm text-muted-foreground mb-1">Sin materias registradas.</p>
            <p className="text-xs text-muted-foreground">Tocá "+ Nueva materia" para empezar.</p>
          </div>
        ) : (
          <MateriasFiltradas materias={materias} globales={globales} />
        )}
      </main>
    </>
  )
}
