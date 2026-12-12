import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { createClient } from "@/lib/supabase/server"
import { Topbar } from "@/components/shell/topbar"
import { RecursosLista, type Recurso, type EntornoItem } from "@/components/recursos/recursos-lista"

async function getRecursos(escuelaId: string): Promise<Recurso[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("recursos")
    .select("id, nombre, tipo, cantidad, estado, descripcion, entorno_id, entornos(nombre, tipo)")
    .eq("escuela_id", escuelaId)
    .order("tipo", { nullsFirst: false })
    .order("nombre")
  return (data ?? []) as unknown as Recurso[]
}

async function getEntornos(escuelaId: string): Promise<EntornoItem[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("entornos")
    .select("id, nombre, tipo")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("nombre")
  return (data ?? []) as unknown as EntornoItem[]
}

export default async function RecursosPage() {
  const session = (await requireVer("recursos")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]

  const [recursos, entornos] = await Promise.all([
    getRecursos(activeRole.escuela_id).catch(() => []),
    getEntornos(activeRole.escuela_id).catch(() => []),
  ])

  return (
    <>
      <Topbar
        titulo="Recursos"
        subtitulo="Inventario de maquinaria, herramientas e insumos"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      />

      <main className="p-3 sm:p-6">
        <RecursosLista recursos={recursos} entornos={entornos} />
      </main>
    </>
  )
}
