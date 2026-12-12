"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusChip } from "@/components/ui/status-chip"
import { EmptyState } from "@/components/ui/empty-state"
import { createClient } from "@/lib/supabase/client"
import { registrarDocumentoVehiculo, eliminarDocumentoVehiculo } from "@/lib/actions/vehiculos"
import type { VehiculoDocumento } from "@/lib/queries/vehiculos"
import { TIPOS_DOCUMENTO, labelDocumento, estadoVencimiento } from "@/lib/vehiculos-estado"
import { fmtFecha, cn } from "@/lib/utils"
import { FileText, IdCard, Paperclip, ShieldCheck, Trash2, Upload, ExternalLink, Camera } from "lucide-react"
import { toast } from "sonner"

const MAX_MB = 15
const ICONO: Record<string, React.ElementType> = { seguro: ShieldCheck, carnet: IdCard }
const esImagen = (d: VehiculoDocumento) => (d.content_type ?? "").startsWith("image/")

export function VehiculoDocumentos({
  vehiculoId,
  escuelaId,
  documentos,
  puedeEditar,
}: {
  vehiculoId: string
  escuelaId: string
  documentos: VehiculoDocumento[]
  puedeEditar: boolean
}) {
  const [filtro, setFiltro] = useState<string | null>(null)
  const tipos = [...new Set(documentos.map((d) => d.tipo))]
  const visibles = filtro ? documentos.filter((d) => d.tipo === filtro) : documentos

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Paperclip className="size-4" /> Documentación
          {documentos.length > 0 && <span className="font-normal text-muted-foreground">({documentos.length})</span>}
        </h3>
        {puedeEditar && <SubirDocumentoDialog vehiculoId={vehiculoId} escuelaId={escuelaId} />}
      </div>

      {tipos.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {[null, ...tipos].map((t) => (
            <button
              key={t ?? "todos"}
              onClick={() => setFiltro(t)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium",
                filtro === t ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {t ? labelDocumento(t) : "Todo"}
            </button>
          ))}
        </div>
      )}

      {documentos.length === 0 ? (
        <EmptyState
          icon={Paperclip}
          title="Sin documentos adjuntos"
          subtitle="Subí el seguro, la cédula verde, el título o el carnet del chofer (foto o PDF). Si tienen vencimiento, te avisamos antes."
        />
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
          {visibles.map((d) => <DocumentoCard key={d.id} d={d} vehiculoId={vehiculoId} puedeEditar={puedeEditar} />)}
        </div>
      )}
    </section>
  )
}

function DocumentoCard({ d, vehiculoId, puedeEditar }: { d: VehiculoDocumento; vehiculoId: string; puedeEditar: boolean }) {
  const [pending, start] = useTransition()
  const Icon = ICONO[d.tipo] ?? FileText
  const venc = d.vencimiento ? estadoVencimiento(d.vencimiento) : null

  return (
    <div className={cn("group flex flex-col overflow-hidden rounded-xl border border-border bg-card", pending && "opacity-50")}>
      <a
        href={d.signed_url ?? "#"}
        target="_blank"
        rel="noreferrer"
        className="relative flex h-28 items-center justify-center overflow-hidden bg-muted"
        title="Ver / descargar"
      >
        {esImagen(d) && d.signed_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada de Supabase, no pasa por next/image
          <img src={d.signed_url} alt={d.nombre_archivo} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
        ) : (
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <Icon className="size-8" />
            <span className="text-[10px] uppercase tracking-wide">{(d.nombre_archivo.split(".").pop() ?? "").slice(0, 4)}</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-card/90 px-2 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
          {labelDocumento(d.tipo)}
        </span>
      </a>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {d.titular && <p className="truncate text-sm font-semibold text-foreground">{d.titular}</p>}
        <p className="truncate text-xs text-muted-foreground" title={d.nombre_archivo}>{d.nombre_archivo}</p>
        {venc && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-muted-foreground">vence {fmtFecha(d.vencimiento!)}</span>
            <StatusChip tono={venc.tono} size="sm" dot>{venc.label}</StatusChip>
          </div>
        )}
        <div className="mt-auto flex items-center justify-between pt-1">
          <a href={d.signed_url ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <ExternalLink className="size-3" /> Ver
          </a>
          {puedeEditar && (
            <button
              title="Eliminar"
              disabled={pending}
              onClick={() => {
                if (!confirm(`¿Borrar "${d.nombre_archivo}"?`)) return
                start(async () => {
                  const r = await eliminarDocumentoVehiculo(d.id, vehiculoId)
                  if (r?.error) toast.error(r.error)
                  else toast.success("Documento eliminado")
                })
              }}
              className="rounded p-1 text-muted-foreground hover:bg-danger-muted hover:text-danger"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function SubirDocumentoDialog({ vehiculoId, escuelaId }: { vehiculoId: string; escuelaId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [tipo, setTipo] = useState<string>("seguro")
  const [titular, setTitular] = useState("")
  const [vencimiento, setVencimiento] = useState("")
  const [archivos, setArchivos] = useState<File[]>([])
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const conf = TIPOS_DOCUMENTO.find((t) => t.value === tipo)

  const reset = () => { setTitular(""); setVencimiento(""); setArchivos([]); setError(null) }

  const subir = async () => {
    setError(null)
    if (!archivos.length) return setError("Elegí al menos un archivo o sacá una foto")
    if (tipo === "carnet" && !titular.trim()) return setError("Poné el nombre del chofer")
    const grande = archivos.find((f) => f.size > MAX_MB * 1024 * 1024)
    if (grande) return setError(`"${grande.name}" supera los ${MAX_MB} MB`)

    setSubiendo(true)
    const sb = createClient()
    const subidos: { nombre: string; path: string; contentType: string | null; tamano: number }[] = []
    try {
      for (const f of archivos) {
        const limpio = f.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_")
        const path = `${escuelaId}/${vehiculoId}/${Date.now()}-${limpio}`
        const { error: e } = await sb.storage.from("vehiculos").upload(path, f, { contentType: f.type || undefined })
        if (e) throw new Error(e.message.includes("Bucket not found") ? "Falta crear el espacio de archivos: corré el SQL 20261009_vehiculo_documentos.sql" : e.message)
        subidos.push({ nombre: f.name, path, contentType: f.type || null, tamano: f.size })
      }
      const r = await registrarDocumentoVehiculo({ vehiculoId, tipo, titular: titular || null, vencimiento: vencimiento || null, archivos: subidos })
      if (r?.error) throw new Error(r.error)
      toast.success(subidos.length > 1 ? `${subidos.length} archivos subidos` : "Documento subido")
      reset()
      setOpen(false)
      router.refresh()
    } catch (e) {
      if (subidos.length) await sb.storage.from("vehiculos").remove(subidos.map((s) => s.path))
      setError(e instanceof Error ? e.message : "No se pudo subir")
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger render={
        <Button className="gap-1.5 bg-primary text-white hover:bg-primary"><Upload className="size-4" /> Adjuntar documento</Button>
      } />
      <DialogContent className="max-h-[88vh] sm:max-w-md overflow-auto border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">Adjuntar documento</DialogTitle>
        </DialogHeader>
        <div className="mt-2 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {TIPOS_DOCUMENTO.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTipo(t.value)}
                className={cn(
                  "rounded-md border px-2 py-2 text-xs font-semibold leading-tight",
                  tipo === t.value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(tipo === "carnet" || tipo === "cedula_azul") && (
            <div className="space-y-1">
              <Label className="text-xs font-medium">{tipo === "carnet" ? "Chofer" : "Autorizado a manejar"}</Label>
              <Input value={titular} onChange={(e) => setTitular(e.target.value)} placeholder="Apellido, Nombre" className="border-border" />
            </div>
          )}

          {conf?.vence && (
            <div className="space-y-1">
              <Label className="text-xs font-medium">Vence (opcional, para avisarte)</Label>
              <Input type="date" value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} className="border-border" />
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-xs font-medium">Archivos</Label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground hover:border-primary/50 hover:bg-muted/50">
                <Upload className="size-5" />
                Elegir PDF o fotos
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setArchivos((prev) => [...prev, ...Array.from(e.target.files ?? [])])}
                />
              </label>
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground hover:border-primary/50 hover:bg-muted/50">
                <Camera className="size-5" />
                Sacar foto
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => setArchivos((prev) => [...prev, ...Array.from(e.target.files ?? [])])}
                />
              </label>
            </div>
            {archivos.length > 0 && (
              <ul className="space-y-1">
                {archivos.map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded bg-muted px-2 py-1 text-xs">
                    <span className="truncate">{f.name}</span>
                    <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
                      {(f.size / 1024 / 1024).toFixed(1)} MB
                      <button type="button" onClick={() => setArchivos((p) => p.filter((_, j) => j !== i))} className="hover:text-danger">✕</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[10px] text-muted-foreground">Frente y dorso pueden ir juntos. Hasta {MAX_MB} MB cada archivo.</p>
          </div>

          {error && <p className="rounded border border-danger/20 bg-danger-muted px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
            <Button type="button" onClick={subir} disabled={subiendo} className="bg-primary text-white hover:bg-primary">
              {subiendo ? "Subiendo…" : "Subir"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
