"use client"

import { useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { guardarDiagnostico } from "@/lib/actions/ef-compartido"
import { crearRecurso } from "@/lib/actions/recursos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { DiagnosticoEF } from "@/lib/queries/ef-compartido"
import type { RecursoEntorno } from "@/lib/queries/recursos"

const TIPO_LABEL: Record<string, string> = {
  Maquinaria:      "Maquinaria",
  Herramienta:     "Herramienta",
  Infraestructura: "Infraestructura",
  Insumo:          "Insumo",
  Vehículo:        "Vehículo",
  Equipamiento:    "Equipamiento",
  Tecnología:      "Tecnología",
  Otro:            "Otro",
}

const ESTADO_BADGE: Record<string, string> = {
  bueno:             "bg-success-muted text-success",
  operativo:         "bg-success-muted text-success",
  regular:           "bg-amber-50 text-amber-700",
  deteriorado:       "bg-red-50 text-red-700",
  fuera_de_servicio: "bg-muted text-muted-foreground",
}

const ESTADO_LABEL: Record<string, string> = {
  bueno:             "Bueno",
  operativo:         "Operativo",
  regular:           "Regular",
  deteriorado:       "Deteriorado",
  fuera_de_servicio: "Fuera de servicio",
}

const TIPOS_SUGERIDOS = [
  "Maquinaria", "Herramienta", "Vehículo",
  "Equipamiento", "Insumo", "Infraestructura", "Otro",
]

function NuevoRecursoDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(crearRecurso, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Recurso agregado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Agregar recurso
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo recurso</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required placeholder="Ej: Tractor John Deere 5075E"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo / Categoría</label>
              <input name="tipo" list="tipos-recurso-diag" placeholder="Herramienta, Maquinaria…"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              <datalist id="tipos-recurso-diag">
                {TIPOS_SUGERIDOS.map((t) => <option key={t} value={t} />)}
              </datalist>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad</label>
              <input type="number" name="cantidad" min={0} defaultValue={1}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Estado</label>
            <select name="estado" defaultValue="bueno"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="bueno">Bueno</option>
              <option value="regular">Regular</option>
              <option value="deteriorado">Deteriorado</option>
              <option value="fuera_de_servicio">Fuera de servicio</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Descripción / Marca / Modelo</label>
            <input name="descripcion" placeholder="Ej: Año 2019 — Motor 75 HP"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Agregar recurso"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  diagnostico: DiagnosticoEF | null
  entornoId: string
  cicloId: string
  recursos: RecursoEntorno[]
}

export function TabDiagnostico({ diagnostico, entornoId, cicloId, recursos }: Props) {
  const [result, action, pending] = useActionState(guardarDiagnostico, null)

  return (
    <div className="space-y-6">
      {/* Panel de recursos del entorno */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-background border-b border-border">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Recursos del entorno
            {recursos.length > 0 && (
              <span className="ml-2 text-primary font-semibold normal-case">{recursos.length}</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <NuevoRecursoDialog entornoId={entornoId} />
            <a href="?seccion=recursos" className="text-xs text-muted-foreground hover:text-primary hover:underline">
              Ver todos →
            </a>
          </div>
        </div>
        {recursos.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <p className="text-sm text-muted-foreground">Sin recursos asignados a este entorno.</p>
            <p className="text-xs text-muted-foreground mt-1">Usá el botón para agregar maquinaria, herramientas, insumos, etc.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recursos.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                {r.tipo && (
                  <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium shrink-0">
                    {TIPO_LABEL[r.tipo] ?? r.tipo}
                  </span>
                )}
                <span className="text-sm text-foreground font-medium flex-1 min-w-0 truncate">
                  {r.nombre}
                </span>
                {r.descripcion && (
                  <span className="text-xs text-muted-foreground hidden sm:block truncate max-w-[180px]">{r.descripcion}</span>
                )}
                <span className="text-xs text-muted-foreground font-mono shrink-0">
                  ×{r.cantidad}
                </span>
                {r.estado && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${ESTADO_BADGE[r.estado] ?? "bg-muted text-muted-foreground"}`}>
                    {ESTADO_LABEL[r.estado] ?? r.estado}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form action={action} className="space-y-4">
        <input type="hidden" name="entorno_id" value={entornoId} />
        <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Situación actual
            </label>
            <textarea
              name="situacion_actual"
              defaultValue={diagnostico?.situacion_actual ?? ""}
              rows={8}
              placeholder="Describí el estado actual del entorno: infraestructura, equipamiento, hacienda, plantaciones, etc."
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Objetivos del ciclo
            </label>
            <textarea
              name="objetivos"
              defaultValue={diagnostico?.objetivos ?? ""}
              rows={8}
              placeholder="Describí los objetivos pedagógicos y productivos para este ciclo lectivo."
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Recursos disponibles (notas adicionales)
          </label>
          <textarea
            name="recursos_disponibles"
            defaultValue={diagnostico?.recursos_disponibles ?? ""}
            rows={3}
            placeholder="Recursos humanos, económicos u otros que no estén en el inventario."
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Observaciones generales
          </label>
          <textarea
            name="observaciones"
            defaultValue={diagnostico?.observaciones ?? ""}
            rows={3}
            placeholder="Cualquier observación adicional relevante para el diagnóstico."
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50 transition-colors"
          >
            {pending ? "Guardando…" : "Guardar diagnóstico"}
          </button>
          {result?.error && (
            <p className="text-sm text-red-600">{result.error}</p>
          )}
          {diagnostico?.updated_at && !result?.error && (
            <p className="text-xs text-muted-foreground">
              Última actualización: {new Date(diagnostico.updated_at).toLocaleDateString("es-AR")}
            </p>
          )}
        </div>
      </form>
    </div>
  )
}
