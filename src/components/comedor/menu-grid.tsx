"use client"

import { useState, useActionState, useRef, useEffect } from "react"
import { guardarMenuItem, eliminarMenuItem, guardarPlantillaItem, eliminarPlantillaItem, aplicarPlantilla } from "@/lib/actions/comedor"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { MenuComedor, MenuPlantilla } from "@/lib/queries/comedor"
import { Pencil, Trash2, Plus, Copy } from "lucide-react"

export const TIPOS = ["desayuno", "almuerzo", "merienda", "cena"] as const

const TIPO_LABEL: Record<string, string> = {
  desayuno: "Desayuno",
  almuerzo: "Almuerzo",
  merienda: "Merienda",
  cena:     "Cena",
}
const TIPO_STYLE: Record<string, string> = {
  desayuno: "bg-warning-muted text-warning",
  almuerzo: "bg-success-muted text-success",
  merienda: "bg-info-muted text-info",
  cena:     "bg-info-muted text-info",
}

const DIA_LABEL = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"]

type DialogState =
  | { mode: "closed" }
  | { mode: "create"; fecha: string; tipo: string }
  | { mode: "edit"; item: MenuComedor }
  | { mode: "create-plantilla"; diaSemana: number; tipo: string }
  | { mode: "edit-plantilla"; item: MenuPlantilla }

function ItemDialog({ state, onClose }: {
  state: Exclude<DialogState, { mode: "closed" }>
  onClose: () => void
}) {
  const isPlantilla = state.mode === "create-plantilla" || state.mode === "edit-plantilla"
  const isEdit = state.mode === "edit" || state.mode === "edit-plantilla"
  const action = isPlantilla ? guardarPlantillaItem : guardarMenuItem
  const [result, formAction, pending] = useActionState(action, null)
  const wasPendingRef = useRef(false)

  useEffect(() => {
    if (wasPendingRef.current && !pending && result === null) onClose()
    wasPendingRef.current = pending
  }, [pending, result, onClose])

  const tipo = state.mode === "edit" ? state.item.tipo
    : state.mode === "edit-plantilla" ? state.item.tipo
    : state.mode === "create" ? state.tipo
    : state.tipo

  const diaSemana = state.mode === "create-plantilla" ? state.diaSemana
    : state.mode === "edit-plantilla" ? state.item.dia_semana
    : undefined

  const fecha = state.mode === "create" ? state.fecha
    : state.mode === "edit" ? state.item.fecha
    : undefined

  const defaultDesc = (state.mode === "edit" || state.mode === "edit-plantilla")
    ? (state.item as MenuComedor & MenuPlantilla).descripcion : ""
  const defaultObs = (state.mode === "edit" || state.mode === "edit-plantilla")
    ? ((state.item as MenuComedor & MenuPlantilla).observaciones ?? "") : ""

  return (
    <DialogContent className="sm:max-w-sm bg-card border-border">
      <DialogHeader>
        <DialogTitle className="text-foreground">
          {isEdit ? "Editar" : "Agregar"} — {TIPO_LABEL[tipo]}
          {diaSemana !== undefined && (
            <span className="text-muted-foreground font-normal ml-1 text-sm">({DIA_LABEL[diaSemana]})</span>
          )}
        </DialogTitle>
      </DialogHeader>
      <form action={formAction} className="space-y-3 mt-2">
        {isEdit && "id" in state.item && <input type="hidden" name="id" value={state.item.id} />}
        {fecha && <input type="hidden" name="fecha" value={fecha} />}
        {diaSemana !== undefined && <input type="hidden" name="dia_semana" value={diaSemana} />}
        <input type="hidden" name="tipo" value={tipo} />

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Menú <span className="text-red-500">*</span></label>
          <input
            name="descripcion"
            required
            autoFocus
            defaultValue={defaultDesc}
            placeholder="Ej: Guiso de lentejas con pan"
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Observaciones</label>
          <input
            name="observaciones"
            defaultValue={defaultObs}
            placeholder="Ej: Sin TACC, vegetariano…"
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>

        {result?.error && (
          <p className="text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded">{result.error}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose}
            className="px-3 py-1.5 text-sm text-muted-foreground border border-border rounded-lg hover:bg-muted transition-colors">
            Cancelar
          </button>
          <button type="submit" disabled={pending}
            className="px-4 py-1.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
            {pending ? "Guardando…" : isEdit ? "Guardar" : "Agregar"}
          </button>
        </div>
      </form>
    </DialogContent>
  )
}

// ── Grilla semanal real ────────────────────────────────────────────────────

interface MenuGridProps {
  diasSemana: { fecha: string; label: string; esHoy: boolean }[]
  items: MenuComedor[]
  puedeGestionar: boolean
  semanaInicio: string
}

export function MenuGrid({ diasSemana, items, puedeGestionar, semanaInicio }: MenuGridProps) {
  const [dialog, setDialog] = useState<DialogState>({ mode: "closed" })
  const [applyResult, applyAction, applyPending] = useActionState(aplicarPlantilla, null)

  const mapa = new Map<string, Map<string, MenuComedor[]>>()
  for (const item of items) {
    if (!mapa.has(item.fecha)) mapa.set(item.fecha, new Map())
    const tm = mapa.get(item.fecha)!
    if (!tm.has(item.tipo)) tm.set(item.tipo, [])
    tm.get(item.tipo)!.push(item)
  }

  return (
    <Dialog open={dialog.mode !== "closed"} onOpenChange={(o) => { if (!o) setDialog({ mode: "closed" }) }}>
      <div className="space-y-3">
        {puedeGestionar && (
          <form action={applyAction} className="flex items-center gap-2 flex-wrap">
            <input type="hidden" name="semana_inicio" value={semanaInicio} />
            <button
              type="submit"
              disabled={applyPending}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-border text-primary hover:bg-success-muted font-medium transition-colors disabled:opacity-50"
            >
              <Copy className="w-3.5 h-3.5" />
              {applyPending ? "Aplicando…" : "Aplicar plantilla a esta semana"}
            </button>
            {applyResult?.error && (
              <span className="text-xs text-red-600">{applyResult.error}</span>
            )}
          </form>
        )}

        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="w-28 px-3 py-2.5 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide bg-background border-b border-border">
                  Turno
                </th>
                {diasSemana.map((d) => (
                  <th key={d.fecha}
                    className={`px-3 py-2.5 text-left border-b border-border border-l border-l-border ${
                      d.esHoy ? "bg-success-muted" : "bg-background"
                    }`}>
                    <span className={`block text-[10px] font-semibold uppercase tracking-wide ${d.esHoy ? "text-success" : "text-muted-foreground"}`}>
                      {d.label.split(" ")[0]}
                    </span>
                    <span className={`text-lg font-bold ${d.esHoy ? "text-primary" : "text-foreground"}`}>
                      {d.label.split(" ")[1]}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TIPOS.map((tipo, ti) => (
                <tr key={tipo} className={ti < TIPOS.length - 1 ? "border-b border-border" : ""}>
                  <td className="px-3 py-3 bg-background align-top">
                    <span className={`text-label font-semibold px-2 py-0.5 rounded-full ${TIPO_STYLE[tipo]}`}>
                      {TIPO_LABEL[tipo]}
                    </span>
                  </td>
                  {diasSemana.map((d) => {
                    const cellItems = mapa.get(d.fecha)?.get(tipo) ?? []
                    return (
                      <td key={d.fecha}
                        className={`px-2.5 py-3 align-top min-w-[120px] border-l border-border ${d.esHoy ? "bg-success-muted/30" : ""}`}>
                        <div className="space-y-1.5">
                          {cellItems.map((item) => (
                            <div key={item.id} className="group relative">
                              <p className="text-xs text-foreground leading-snug pr-10">{item.descripcion}</p>
                              {item.observaciones && (
                                <p className="text-[10px] text-muted-foreground italic">{item.observaciones}</p>
                              )}
                              {puedeGestionar && (
                                <div className="absolute top-0 right-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <DialogTrigger render={
                                    <button onClick={() => setDialog({ mode: "edit", item })}
                                      className="p-0.5 text-muted-foreground hover:text-primary transition-colors">
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  } />
                                  <form action={eliminarMenuItem} className="inline">
                                    <input type="hidden" name="id" value={item.id} />
                                    <button type="submit" className="p-0.5 text-muted-foreground hover:text-danger transition-colors">
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </form>
                                </div>
                              )}
                            </div>
                          ))}
                          {puedeGestionar && (
                            <DialogTrigger render={
                              <button onClick={() => setDialog({ mode: "create", fecha: d.fecha, tipo })}
                                className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-primary transition-colors">
                                <Plus className="w-3 h-3" /> Agregar
                              </button>
                            } />
                          )}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {dialog.mode !== "closed" && (
        <ItemDialog state={dialog} onClose={() => setDialog({ mode: "closed" })} />
      )}
    </Dialog>
  )
}

// ── Grilla de plantilla ────────────────────────────────────────────────────

interface PlantillaGridProps {
  items: MenuPlantilla[]
  puedeGestionar: boolean
}

export function PlantillaGrid({ items, puedeGestionar }: PlantillaGridProps) {
  const [dialog, setDialog] = useState<DialogState>({ mode: "closed" })

  const mapa = new Map<number, Map<string, MenuPlantilla[]>>()
  for (const item of items) {
    if (!mapa.has(item.dia_semana)) mapa.set(item.dia_semana, new Map())
    const tm = mapa.get(item.dia_semana)!
    if (!tm.has(item.tipo)) tm.set(item.tipo, [])
    tm.get(item.tipo)!.push(item)
  }

  return (
    <Dialog open={dialog.mode !== "closed"} onOpenChange={(o) => { if (!o) setDialog({ mode: "closed" }) }}>
      <div className="space-y-3">
        <p className="text-xs text-warning bg-warning-muted border border-warning/30 rounded-lg px-3 py-2">
          Definí el menú base de cada día. Luego usá <strong>Aplicar plantilla</strong> desde la semana para copiarlo automáticamente.
        </p>

        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="w-28 px-3 py-2.5 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide bg-background border-b border-border">
                  Turno
                </th>
                {DIA_LABEL.map((dia) => (
                  <th key={dia} className="px-3 py-2.5 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide bg-background border-b border-border border-l border-l-border">
                    {dia}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TIPOS.map((tipo, ti) => (
                <tr key={tipo} className={ti < TIPOS.length - 1 ? "border-b border-border" : ""}>
                  <td className="px-3 py-3 bg-background align-top">
                    <span className={`text-label font-semibold px-2 py-0.5 rounded-full ${TIPO_STYLE[tipo]}`}>
                      {TIPO_LABEL[tipo]}
                    </span>
                  </td>
                  {[0, 1, 2, 3, 4].map((dia) => {
                    const cellItems = mapa.get(dia)?.get(tipo) ?? []
                    return (
                      <td key={dia} className="px-2.5 py-3 align-top min-w-[120px] border-l border-border">
                        <div className="space-y-1.5">
                          {cellItems.map((item) => (
                            <div key={item.id} className="group relative">
                              <p className="text-xs text-foreground leading-snug pr-10">{item.descripcion}</p>
                              {item.observaciones && (
                                <p className="text-[10px] text-muted-foreground italic">{item.observaciones}</p>
                              )}
                              {puedeGestionar && (
                                <div className="absolute top-0 right-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <DialogTrigger render={
                                    <button onClick={() => setDialog({ mode: "edit-plantilla", item })}
                                      className="p-0.5 text-muted-foreground hover:text-primary transition-colors">
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  } />
                                  <form action={eliminarPlantillaItem} className="inline">
                                    <input type="hidden" name="id" value={item.id} />
                                    <button type="submit" className="p-0.5 text-muted-foreground hover:text-danger transition-colors">
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </form>
                                </div>
                              )}
                            </div>
                          ))}
                          {puedeGestionar && (
                            <DialogTrigger render={
                              <button onClick={() => setDialog({ mode: "create-plantilla", diaSemana: dia, tipo })}
                                className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-primary transition-colors">
                                <Plus className="w-3 h-3" /> Agregar
                              </button>
                            } />
                          )}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {dialog.mode !== "closed" && (
        <ItemDialog state={dialog} onClose={() => setDialog({ mode: "closed" })} />
      )}
    </Dialog>
  )
}
