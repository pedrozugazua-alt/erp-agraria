import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { headers } from "next/headers"
import QRCode from "qrcode"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/auth/actions"
import { getTrampa } from "@/lib/queries/plagas"
import { eliminarInspeccion } from "@/lib/actions/plagas"
import { RegistrarInspeccionDialog } from "@/components/plagas/inspeccion-dialog"
import { ConfirmDeleteButton } from "@/components/plagas/confirm-delete"
import { PrintButton } from "@/components/export/print-button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const COMIO_STYLE: Record<string, string> = {
  si:      "bg-danger-muted text-danger",
  parcial: "bg-warning-muted text-warning",
  no:      "bg-muted text-muted-foreground",
}
const COMIO_LABEL: Record<string, string> = { si: "Sí comieron", parcial: "Parcial", no: "No comieron" }

export default async function TrampaFichaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const trampa = await getTrampa(id).catch(() => null)
  if (!trampa) notFound()

  // URL absoluta de esta ficha → es lo que codifica el QR (al escanear, abre acá).
  const h = await headers()
  const host = h.get("host")
  const proto = h.get("x-forwarded-proto") ?? "https"
  const url = `${proto}://${host}/plagas/trampa/${id}`
  const qrDataUrl = await QRCode.toDataURL(url, { width: 260, margin: 1 })

  const totalConsumido = trampa.inspecciones.reduce((s, i) => s + i.cantidad_consumida, 0)

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 space-y-6">
      {/* Volver (oculto al imprimir) */}
      <Link href="/plagas" className="print:hidden inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Volver al módulo
      </Link>

      {/* Encabezado: datos + QR */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-card rounded-xl border border-border p-5">
        <div className="sm:col-span-2 space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-semibold text-foreground">Trampa {trampa.codigo}</h1>
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${trampa.estado === "activa" ? "bg-success-muted text-success" : "bg-muted text-muted-foreground"}`}>
              {trampa.estado}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            <Dato label="Lugar" valor={trampa.descripcion_lugar ?? "—"} />
            <Dato label="Colocación" valor={new Date(trampa.fecha_colocacion + "T12:00:00Z").toLocaleDateString("es-AR")} />
            <Dato label="Tipo de veneno" valor={trampa.tipo_veneno ?? "—"} />
            <Dato label="Cantidad inicial" valor={`${trampa.cantidad_inicial} g/dosis`} />
            <Dato label="Inspecciones" valor={String(trampa.inspecciones.length)} />
            <Dato label="Consumo acumulado" valor={`${totalConsumido.toLocaleString("es-AR", { maximumFractionDigits: 1 })} g/dosis`} />
            {trampa.lat != null && trampa.lng != null && (
              <Dato label="Ubicación" valor={`${trampa.lat.toFixed(5)}, ${trampa.lng.toFixed(5)}`} />
            )}
          </dl>
        </div>

        {/* QR imprimible */}
        <div className="flex flex-col items-center justify-center gap-2 border-l border-border sm:pl-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt={`QR trampa ${trampa.codigo}`} className="w-40 h-40" />
          <p className="text-xs font-mono text-muted-foreground">{trampa.codigo}</p>
          <div className="print:hidden">
            <PrintButton label="Imprimir QR" />
          </div>
        </div>
      </div>

      {/* Historial de inspecciones */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Historial de inspecciones</h2>
          <div className="print:hidden"><RegistrarInspeccionDialog trampaId={trampa.id} /></div>
        </div>

        {trampa.inspecciones.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-10 bg-card rounded-lg border border-border">
            Sin inspecciones todavía. Registrá la primera visita a esta trampa.
          </p>
        ) : (
          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-background hover:bg-background">
                  <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium">Consumo</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right">Consumido</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Repuesto</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Veneno repuesto</TableHead>
                  <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Observaciones</TableHead>
                  <TableHead className="w-12 print:hidden" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {trampa.inspecciones.map((i) => (
                  <TableRow key={i.id} className="hover:bg-background">
                    <TableCell className="text-xs font-mono text-foreground">{new Date(i.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</TableCell>
                    <TableCell><span className={`text-label px-2 py-0.5 rounded font-medium ${COMIO_STYLE[i.comio_veneno]}`}>{COMIO_LABEL[i.comio_veneno]}</span></TableCell>
                    <TableCell className="text-sm font-mono text-right text-foreground">{i.cantidad_consumida.toLocaleString("es-AR", { maximumFractionDigits: 1 })}</TableCell>
                    <TableCell className="text-sm font-mono text-right text-muted-foreground hidden sm:table-cell">{i.cantidad_repuesta.toLocaleString("es-AR", { maximumFractionDigits: 1 })}</TableCell>
                    <TableCell className="text-sm text-muted-foreground hidden md:table-cell">{i.tipo_veneno_repuesto ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground hidden md:table-cell">{i.observaciones ?? "—"}</TableCell>
                    <TableCell className="text-right print:hidden">
                      <ConfirmDeleteButton action={eliminarInspeccion} fields={{ inspeccion_id: i.id, trampa_id: trampa.id }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="text-foreground font-medium">{valor}</dd>
    </div>
  )
}
