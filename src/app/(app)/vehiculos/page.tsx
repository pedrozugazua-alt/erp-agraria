import { requireVer } from "@/lib/auth/gate"
import { getVehiculosResumen, getVencimientosDocumentos } from "@/lib/queries/vehiculos"
import { Topbar } from "@/components/shell/topbar"
import { SubNav } from "@/components/shell/sub-nav"
import { Pagina } from "@/components/ui/molde"
import { VehiculosView } from "@/components/vehiculos/vehiculos-view"

export default async function VehiculosPage() {
  const g = await requireVer("vehiculos")
  const { activeRole, escuelaId } = g
  const [vehiculos, docs] = await Promise.all([
    getVehiculosResumen(escuelaId).catch(() => []),
    getVencimientosDocumentos(escuelaId).catch(() => []),
  ])

  return (
    <>
      <Topbar
        titulo="Vehículos"
        subtitulo="VTV, seguros y mantenimientos"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <SubNav grupo="flota" activo="/vehiculos" />
      <Pagina>
        <VehiculosView vehiculos={vehiculos} documentos={docs} puedeEditar={g.puedeEditar} />
      </Pagina>
    </>
  )
}
