"use client"

import { useActionState } from "react"
import { crearPlanificacion } from "@/lib/actions/ef-compartido"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { PlanificacionRow } from "@/lib/queries/ef-compartido"
import { fechaLocal } from "@/lib/utils"

function NuevaSemanaDialog({ entornoId, cicloId }: { entornoId: string; cicloId: string }) {
  const [result, action, pending] = useActionState(crearPlanificacion, null)

  return (
    <Dialog>
      <DialogTrigger
        render={
          <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
            + Agregar semana
          </button>
        }
      />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva semana de planificación</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Semana n°</label>
              <input
                type="number"
                name="semana_numero"
                min={1}
                max={52}
                placeholder="1"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha inicio</label>
              <input
                type="date"
                name="fecha_inicio"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha fin</label>
              <input
                type="date"
                name="fecha_fin"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">
              Tema / contenido <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="tema"
              required
              placeholder="Ej: Manejo sanitario — vacunaciones"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Actividades prácticas</label>
            <textarea
              name="actividades"
              rows={3}
              placeholder="Describí las actividades a realizar con los alumnos."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Alumnos previstos</label>
              <input
                type="number"
                name="alumnos_previstos"
                min={0}
                placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Observaciones</label>
              <input
                type="text"
                name="observaciones"
                placeholder="Opcional"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">
              {result.error}
            </p>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50"
            >
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  registros: PlanificacionRow[]
  entornoId: string
  cicloId: string
}

export function TabPlanificacion({ registros, entornoId, cicloId }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {registros.length} semana{registros.length !== 1 ? "s" : ""} planificada{registros.length !== 1 ? "s" : ""}
        </p>
        <NuevaSemanaDialog entornoId={entornoId} cicloId={cicloId} />
      </div>

      {registros.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">📋</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin semanas planificadas</h3>
          <p className="text-xs text-muted-foreground">
            Planificá las actividades pedagógicas semanales del entorno.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium w-16">Sem.</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell w-28">Fechas</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Tema</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Actividades</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right w-20 hidden sm:table-cell">Alumnos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registros.map((r) => (
                <TableRow key={r.id} className="hover:bg-background align-top">
                  <TableCell className="text-sm font-mono font-semibold text-primary">
                    {r.semana_numero ? `S${r.semana_numero}` : "—"}
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground hidden sm:table-cell">
                    {r.fecha_inicio
                      ? fechaLocal(r.fecha_inicio).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })
                      : "—"}
                    {r.fecha_fin
                      ? ` – ${fechaLocal(r.fecha_fin).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })}`
                      : ""}
                  </TableCell>
                  <TableCell className="text-sm text-foreground font-medium py-3">
                    {r.tema}
                    {r.observaciones && (
                      <p className="text-xs text-muted-foreground font-normal mt-0.5">{r.observaciones}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden md:table-cell py-3 max-w-xs">
                    {r.actividades ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm font-mono text-right text-foreground hidden sm:table-cell">
                    {r.alumnos_previstos ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
