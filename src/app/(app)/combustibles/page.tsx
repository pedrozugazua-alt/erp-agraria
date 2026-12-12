import { requireVer } from "@/lib/auth/gate"
import { getCargasCombustible } from "@/lib/queries/combustibles"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { Pagina } from "@/components/ui/molde"
import { CombustiblesView } from "@/components/combustibles/combustibles-view"

const ISO = /^\d{4}-\d{2}-\d{2}$/

export default async function CombustiblesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>
}) {
  const g = await requireVer("combustibles")
  const { activeRole, escuelaId } = g
  const sp = await searchParams

  // Período por defecto: el año en curso.
  const hoy = new Date().toLocaleDateString("en-CA")
  const desde = sp.desde && ISO.test(sp.desde) ? sp.desde : `${hoy.slice(0, 4)}-01-01`
  const hasta = sp.hasta && ISO.test(sp.hasta) ? sp.hasta : hoy

  const cargas = await getCargasCombustible(escuelaId, desde, hasta).catch(() => [])

  return (
    <>
      <Topbar
        titulo="Combustibles"
        subtitulo="Cargas de nafta y gasoil"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <SubNav grupo="flota" activo="/combustibles" />
      <Pagina>
        <CombustiblesView
          cargas={cargas}
          desde={desde}
          hasta={hasta}
          puedeEditar={g.puedeEditar}
        />
      </Pagina>
    </>
  )
}
