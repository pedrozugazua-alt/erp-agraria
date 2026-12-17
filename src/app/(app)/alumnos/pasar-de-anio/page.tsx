import Link from "next/link"
import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { createAdminClient } from "@/lib/supabase/admin"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { Topbar } from "@/components/shell/topbar"
import { Pagina } from "@/components/ui/molde"
import { PasarDeAnio } from "@/components/academico/pasar-de-anio"
import { cn } from "@/lib/utils"

const ROLES = ["directora", "jefe_area", "preceptora", "administrativo", "director_provincial", "inspector"]

export default async function PasarDeAnioPage({ searchParams }: { searchParams: Promise<{ curso?: string }> }) {
  const g = await requireVer("alumnos")
  if (!ROLES.includes(g.rol)) redirect("/alumnos")
  const ciclo = await getCicloActivo(g.escuelaId).catch(() => null)
  if (!ciclo) redirect("/alumnos")
  const cursos = await getCursos(g.escuelaId, ciclo.id).catch(() => [])
  const { curso: cursoParam } = await searchParams
  const curso = cursos.find((c) => c.id === cursoParam) ?? cursos[0]

  const admin = createAdminClient()
  const { data } = curso
    ? await admin.from("inscripciones").select("estado, alumnos(id, nombre, apellido, activo)").eq("curso_id", curso.id)
    : { data: [] }
  const alumnos = ((data ?? []) as unknown as { estado: string | null; alumnos: { id: string; nombre: string; apellido: string; activo: boolean | null } | null }[])
    .filter((r) => r.alumnos && r.alumnos.activo !== false)
    .map((r) => ({ id: r.alumnos!.id, nombre: r.alumnos!.nombre, apellido: r.alumnos!.apellido, marca: r.estado }))
    .sort((a, b) => a.apellido.localeCompare(b.apellido, "es") || a.nombre.localeCompare(b.nombre, "es"))

  return (
    <>
      <Topbar titulo="Pasar de año" subtitulo={`Ciclo ${ciclo.anio} → ${Number(ciclo.anio) + 1}`} rol={g.activeRole.rol} escuelaNombre={g.activeRole.escuelas?.nombre ?? ""} />
      <Pagina>
        <p className="text-sm text-muted-foreground">
          Elegí el curso y marcá qué pasa con cada alumno. Se inscriben en el ciclo {Number(ciclo.anio) + 1} (se crea solo, <b>inactivo</b>:
          lo activás en Configuración → Ciclos cuando arranquen las clases). La matrícula y las notas de {ciclo.anio} no cambian.
        </p>
        <nav aria-label="Curso" className="flex flex-wrap gap-1.5">
          {cursos.map((c) => (
            <Link key={c.id} href={`/alumnos/pasar-de-anio?curso=${c.id}`} aria-current={c.id === curso?.id ? "page" : undefined}
              className={cn("h-9 rounded-full border px-3.5 text-sm font-semibold leading-9", c.id === curso?.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50")}>
              {c.anio_cursada}° {c.division}
            </Link>
          ))}
        </nav>
        {curso && <PasarDeAnio key={curso.id} cursoId={curso.id} anio={curso.anio_cursada} division={curso.division} alumnos={alumnos} />}
      </Pagina>
    </>
  )
}
