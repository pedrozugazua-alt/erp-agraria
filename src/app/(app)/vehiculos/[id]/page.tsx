import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { requireVer } from "@/lib/auth/gate"
import { getVehiculoDetalle, getDocumentosVehiculo } from "@/lib/queries/vehiculos"
import { Topbar } from "@/components/shell/topbar"
import { Pagina } from "@/components/ui/molde"
import { VehiculoDetalle } from "@/components/vehiculos/vehiculo-detalle"

export default async function VehiculoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const g = await requireVer("vehiculos")
  const { activeRole, escuelaId } = g
  const [detalle, documentos] = await Promise.all([
    getVehiculoDetalle(escuelaId, id).catch(() => null),
    getDocumentosVehiculo(id).catch(() => []),
  ])
  if (!detalle) notFound()

  return (
    <>
      <Topbar
        titulo={detalle.vehiculo.nombre}
        subtitulo="Vehículos"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />
      <Pagina>
        <Link href="/vehiculos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Vehículos
        </Link>
        <VehiculoDetalle {...detalle} documentos={documentos} escuelaId={escuelaId} puedeEditar={g.puedeEditar} />
      </Pagina>
    </>
  )
}
