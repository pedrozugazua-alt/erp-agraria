"use client"

import { useActionState, useState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { crearPajuela, editarPajuela, eliminarPajuela } from "@/lib/actions/tambo"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { TamboPajuela } from "@/lib/queries/tambo"

function PajuelaForm({
  entornoId,
  pajuela,
  action,
  pending,
  result,
  formKey,
}: {
  entornoId: string
  pajuela?: TamboPajuela
  action: (f: FormData) => void
  pending: boolean
  result: { error: string } | null
  formKey: number
}) {
  const inp = (name: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input name={name} {...extra}
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
  )

  return (
    <form key={formKey} action={action} className="space-y-3 mt-2">
      <input type="hidden" name="entorno_id" value={entornoId} />
      {pajuela && <input type="hidden" name="pajuela_id" value={pajuela.id} />}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Padre (toro donante) <span className="text-red-500">*</span></label>
          {inp("padre_nombre", { required: true, defaultValue: pajuela?.padre_nombre ?? "", placeholder: "Ej: Manolo" })}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Código / RP del padre</label>
          {inp("padre_codigo", { defaultValue: pajuela?.padre_codigo ?? "", placeholder: "Ej: ARG-HF-123" })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Raza</label>
          {inp("raza", { defaultValue: pajuela?.raza ?? "", placeholder: "Ej: Holando, Aberdeen" })}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Tipo de semen</label>
          <select name="sexado" defaultValue={pajuela?.sexado ? "true" : "false"}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
            <option value="false">Convencional</option>
            <option value="true">Sexado</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Laboratorio / Empresa</label>
          {inp("laboratorio", { defaultValue: pajuela?.laboratorio ?? "", placeholder: "Ej: ABS, CRV" })}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Código de pajuela / Partida</label>
          {inp("codigo_pajuela", { defaultValue: pajuela?.codigo_pajuela ?? "", placeholder: "Código interno" })}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Dosis disponibles en stock</label>
        {inp("dosis_stock", { type: "number", min: "0", defaultValue: pajuela?.dosis_stock?.toString() ?? "", placeholder: "0" })}
      </div>

      {pajuela && (
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Estado</label>
          <select name="activa" defaultValue={pajuela.activa ? "true" : "false"}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
            <option value="true">Activa (disponible)</option>
            <option value="false">Inactiva / Sin stock</option>
          </select>
        </div>
      )}

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Observaciones</label>
        {inp("observaciones", { defaultValue: pajuela?.observaciones ?? "", placeholder: "Ej: Congelado en 2023, EPD destacados..." })}
      </div>

      {result?.error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
      )}
      <div className="flex justify-end pt-1">
        <button type="submit" disabled={pending}
          className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
          {pending ? "Guardando…" : pajuela ? "Guardar cambios" : "Agregar pajuela"}
        </button>
      </div>
    </form>
  )
}

function NuevaPajuelaDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearPajuela, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Pajuela registrada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-info text-white text-xs font-medium rounded-lg hover:bg-info transition-colors">
          + Nueva pajuela
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Agregar pajuela</DialogTitle>
        </DialogHeader>
        <PajuelaForm entornoId={entornoId} action={action} pending={pending} result={result} formKey={formKey} />
      </DialogContent>
    </Dialog>
  )
}

function EditarPajuelaDialog({ pajuela, entornoId }: { pajuela: TamboPajuela; entornoId: string }) {
  const [result, action, pending] = useActionState(editarPajuela, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Pajuela actualizada")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-xs text-muted-foreground hover:text-primary underline-offset-2 hover:underline transition-colors">
          Editar
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar pajuela — {pajuela.padre_nombre}</DialogTitle>
        </DialogHeader>
        <PajuelaForm pajuela={pajuela} entornoId={entornoId} action={action} pending={pending} result={result} formKey={formKey} />
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  pajuelas: TamboPajuela[]
  entornoId: string
}

export function PajuelasDialog({ pajuelas, entornoId }: Props) {
  const [open, setOpen] = useState(false)
  const activas = pajuelas.filter((p) => p.activa)
  const inactivas = pajuelas.filter((p) => !p.activa)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-card border border-border text-muted-foreground text-xs font-medium rounded-lg hover:bg-info-muted hover:text-info hover:border-info/30 transition-colors">
          🧬 Pajuelas {pajuelas.length > 0 && `(${activas.length})`}
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-foreground">Inventario de pajuelas</DialogTitle>
            <NuevaPajuelaDialog entornoId={entornoId} />
          </div>
        </DialogHeader>

        {pajuelas.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-2xl mb-2">🧬</p>
            <p className="text-sm text-muted-foreground">Sin pajuelas registradas</p>
            <p className="text-xs text-muted-foreground mt-1">Agregá las pajuelas disponibles para vincularlas a las inseminaciones.</p>
          </div>
        ) : (
          <div className="space-y-2 mt-1">
            {activas.map((p) => (
              <PajuelaCard key={p.id} pajuela={p} entornoId={entornoId} />
            ))}
            {inactivas.length > 0 && (
              <details>
                <summary className="text-xs text-muted-foreground cursor-pointer hover:text-muted-foreground mt-2">
                  {inactivas.length} inactiva{inactivas.length !== 1 ? "s" : ""}
                </summary>
                <div className="mt-1 space-y-1 opacity-60">
                  {inactivas.map((p) => (
                    <PajuelaCard key={p.id} pajuela={p} entornoId={entornoId} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PajuelaCard({ pajuela, entornoId }: { pajuela: TamboPajuela; entornoId: string }) {
  return (
    <div className="bg-[#f9f7ff] border border-[#e9e3ff] rounded-lg px-3 py-2.5 flex items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold text-foreground">{pajuela.padre_nombre}</p>
          {pajuela.sexado && (
            <span className="text-[10px] bg-[#fce7f3] text-danger px-1.5 py-0.5 rounded font-medium">Sexado</span>
          )}
          {!pajuela.activa && (
            <span className="text-[10px] bg-[#f1f5f9] text-muted-foreground px-1.5 py-0.5 rounded">Inactiva</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          {pajuela.raza && <span className="text-xs text-muted-foreground">{pajuela.raza}</span>}
          {pajuela.laboratorio && <span className="text-xs text-muted-foreground">· {pajuela.laboratorio}</span>}
          {pajuela.padre_codigo && <span className="text-xs font-mono text-muted-foreground">· {pajuela.padre_codigo}</span>}
        </div>
        {pajuela.dosis_stock != null && (
          <p className="text-xs text-info mt-0.5">
            <span className="font-semibold">{pajuela.dosis_stock}</span> dosis en stock
          </p>
        )}
        {pajuela.observaciones && (
          <p className="text-xs text-muted-foreground italic mt-0.5 line-clamp-1">{pajuela.observaciones}</p>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <EditarPajuelaDialog pajuela={pajuela} entornoId={entornoId} />
        <DeleteEntityButton action={eliminarPajuela} fields={{ pajuela_id: pajuela.id, entorno_id: entornoId }} label="" />
      </div>
    </div>
  )
}
