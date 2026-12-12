"use client"

import { useActionState, useRef, useEffect } from "react"
import { subirDocumento, eliminarDocumento } from "@/lib/actions/alumnos"
import type { DocumentoAlumno } from "@/lib/queries/alumnos"
import { FileText, Download, Trash2 } from "lucide-react"

const TIPO_LABEL: Record<string, string> = {
  dni:                "DNI",
  certificado_medico: "Certificado médico",
  ficha_medica:       "Ficha médica",
  partida_nacimiento: "Partida de nacimiento",
  foto:               "Foto",
  otro:               "Otro",
}

const TIPO_STYLE: Record<string, string> = {
  dni:                "bg-info-muted text-info",
  certificado_medico: "bg-success-muted text-success",
  ficha_medica:       "bg-success-muted text-[#1a6050]",
  partida_nacimiento: "bg-warning-muted text-warning",
  foto:               "bg-info-muted text-info",
  otro:               "bg-muted text-muted-foreground",
}

interface Props {
  alumnoId: string
  documentos: DocumentoAlumno[]
}

function SubirDocumentoForm({ alumnoId }: { alumnoId: string }) {
  const [result, action, pending] = useActionState(subirDocumento, null)
  const formRef = useRef<HTMLFormElement>(null)
  const wasPendingRef = useRef(false)

  useEffect(() => {
    if (wasPendingRef.current && !pending && result === null) {
      formRef.current?.reset()
    }
    wasPendingRef.current = pending
  }, [pending, result])

  return (
    <form ref={formRef} action={action} encType="multipart/form-data"
      className="bg-background rounded-lg border border-border p-4 space-y-3">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Subir documento</h4>
      <input type="hidden" name="alumno_id" value={alumnoId} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Tipo</label>
          <select name="tipo" defaultValue="otro"
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
            {Object.entries(TIPO_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Archivo (máx. 5 MB)</label>
          <input name="archivo" type="file" required
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
            className="w-full text-sm text-foreground file:mr-3 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:font-medium file:bg-success-muted file:text-success hover:file:bg-success-muted" />
        </div>
      </div>

      {result?.error && (
        <p className="text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded border border-red-200">{result.error}</p>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={pending}
          className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary disabled:opacity-50">
          {pending ? "Subiendo…" : "Subir"}
        </button>
      </div>
    </form>
  )
}

export function DocumentosAlumnoSection({ alumnoId, documentos }: Props) {
  return (
    <div className="space-y-4">
      <SubirDocumentoForm alumnoId={alumnoId} />

      {documentos.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-lg border border-border">
          Sin documentos cargados.
        </p>
      ) : (
        <div className="bg-card rounded-lg border border-border divide-y divide-border">
          {documentos.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between px-4 py-3 hover:bg-background">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{doc.nombre_archivo}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(doc.created_at).toLocaleDateString("es-AR")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-3">
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${TIPO_STYLE[doc.tipo] ?? TIPO_STYLE.otro}`}>
                  {TIPO_LABEL[doc.tipo] ?? doc.tipo}
                </span>
                {doc.signed_url && (
                  <a href={doc.signed_url} target="_blank" rel="noreferrer"
                    className="text-muted-foreground hover:text-primary transition-colors">
                    <Download className="w-4 h-4" />
                  </a>
                )}
                <form action={eliminarDocumento}>
                  <input type="hidden" name="id" value={doc.id} />
                  <input type="hidden" name="storage_path" value={doc.storage_path} />
                  <input type="hidden" name="alumno_id" value={alumnoId} />
                  <button type="submit" className="text-muted-foreground hover:text-danger transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
