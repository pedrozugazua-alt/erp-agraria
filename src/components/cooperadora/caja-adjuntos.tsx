"use client"

import { useActionState, useRef, useEffect } from "react"
import { subirCajaAdjunto, eliminarCajaAdjunto } from "@/lib/actions/caja-adjuntos"
import type { CajaAdjunto } from "@/lib/queries/caja"
import { FileText, ExternalLink, Trash2, Paperclip } from "lucide-react"

interface Props {
  movimientoId: string
  adjuntos: CajaAdjunto[]
  /** Mostrar el formulario de subida (solo gasto/compra). */
  permitirSubir: boolean
}

export function CajaAdjuntos({ movimientoId, adjuntos, permitirSubir }: Props) {
  const [result, action, pending] = useActionState(subirCajaAdjunto, null)
  const formRef = useRef<HTMLFormElement>(null)
  const wasPending = useRef(false)

  useEffect(() => {
    if (wasPending.current && !pending && result === null) formRef.current?.reset()
    wasPending.current = pending
  }, [pending, result])

  if (!permitirSubir && adjuntos.length === 0) return null

  return (
    <div className="print:hidden max-w-[800px] mx-auto mt-4 bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <Paperclip className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">Facturas / comprobantes adjuntos</h3>
        {adjuntos.length > 0 && <span className="text-xs text-muted-foreground">({adjuntos.length})</span>}
      </div>

      {adjuntos.length === 0 ? (
        <p className="text-xs text-muted-foreground mb-3">Sin archivos adjuntos todavía.</p>
      ) : (
        <div className="divide-y divide-border border border-border rounded-lg mb-3">
          {adjuntos.map((a) => (
            <div key={a.id} className="flex items-center justify-between px-3 py-2 hover:bg-card">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm text-foreground truncate">{a.nombre_archivo}</p>
                  <p className="text-label text-muted-foreground">{new Date(a.created_at).toLocaleDateString("es-AR")}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-3">
                {a.signed_url && (
                  <a href={a.signed_url} target="_blank" rel="noreferrer"
                    className="text-muted-foreground hover:text-primary transition-colors" title="Ver / descargar">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <form action={eliminarCajaAdjunto}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="storage_path" value={a.storage_path} />
                  <input type="hidden" name="movimiento_id" value={movimientoId} />
                  <button type="submit" className="text-muted-foreground hover:text-danger transition-colors" title="Eliminar">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      {permitirSubir && (
        <form ref={formRef} action={action} encType="multipart/form-data"
          className="flex flex-col sm:flex-row sm:items-center gap-2 bg-background rounded-lg border border-border p-3">
          <input type="hidden" name="movimiento_id" value={movimientoId} />
          <input name="archivos" type="file" multiple required
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="flex-1 text-sm text-foreground file:mr-3 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:font-medium file:bg-success-muted file:text-success hover:file:bg-success-muted" />
          <button type="submit" disabled={pending}
            className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary disabled:opacity-50 shrink-0">
            {pending ? "Subiendo…" : "Adjuntar"}
          </button>
        </form>
      )}
      {result?.error && (
        <p className="text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded border border-red-200 mt-2">{result.error}</p>
      )}
      <p className="text-[10px] text-muted-foreground mt-2">PDF o imagen, hasta 8 MB cada uno.</p>
    </div>
  )
}
