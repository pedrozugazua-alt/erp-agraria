"use client"

import { useState, useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarTamboAnimal, darBajaTamboAnimal } from "@/lib/actions/tambo"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TamboAnimalFichaSheet } from "@/components/ef/tambo/animal-ficha-sheet"
import { PajuelasDialog } from "@/components/ef/tambo/pajuelas-dialog"
import type { TamboAnimal, TamboReproduccion, TamboSanidad, TamboPesada, TamboPajuela } from "@/lib/queries/tambo"
import type { TareaProgramada } from "@/lib/queries/tareas"
import { fechaLocal } from "@/lib/utils"

const CAT_STYLE: Record<string, string> = {
  vaca_ordeño: "bg-success-muted text-success",
  vaca_seca:   "bg-warning-muted text-muted-foreground",
  vaquillona:  "bg-info-muted text-info",
  ternero:     "bg-warning-muted text-warning",
  ternera:     "bg-warning-muted text-warning",
  toro:        "bg-info-muted text-info",
  recria:      "bg-muted text-muted-foreground",
}

const CAT_LABEL: Record<string, string> = {
  vaca_ordeño: "Vaca en ordeño",
  vaca_seca:   "Vaca seca",
  vaquillona:  "Vaquillona",
  ternero:     "Ternero",
  ternera:     "Ternera",
  toro:        "Toro",
  recria:      "Recría",
}

const CATEGORIAS = ["vaca_ordeño", "vaca_seca", "vaquillona", "ternero", "ternera", "toro", "recria"] as const
const BIOTOPOS = ["lechero", "carne", "doble_proposito"] as const
const BIOTOPO_LABEL: Record<string, string> = { lechero: "Lechero", carne: "Carne", doble_proposito: "Doble propósito" }

function calcularEdad(fechaNacimiento: string | null): string {
  if (!fechaNacimiento) return "—"
  const meses = Math.floor((Date.now() - new Date(fechaNacimiento).getTime()) / (1000 * 60 * 60 * 24 * 30.44))
  if (meses < 24) return `${meses}m`
  return `${Math.floor(meses / 12)}a ${meses % 12}m`
}

function NuevoAnimalDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(registrarTamboAnimal, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Animal registrado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo animal
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar animal</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-3 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Caravana / ID <span className="text-red-500">*</span></label>
              <input name="caravana" required placeholder="Ej: 073"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">ID Oficial (SENASA)</label>
              <input name="id_oficial" placeholder="Ej: YJ231A010-9"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre (opcional)</label>
              <input name="nombre" placeholder="Ej: Manchita"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Sexo <span className="text-red-500">*</span></label>
              <select name="sexo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                <option value="hembra">Hembra</option>
                <option value="macho">Macho</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría <span className="text-red-500">*</span></label>
              <select name="categoria" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {CATEGORIAS.map((c) => (
                  <option key={c} value={c}>{CAT_LABEL[c]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza</label>
              <input name="raza" placeholder="Ej: Holando, Jersey"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Procedencia</label>
              <input name="procedencia" placeholder="Ej: Mar y Sierra"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Biotopo</label>
              <select name="biotopo"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                {BIOTOPOS.map((b) => <option key={b} value={b}>{BIOTOPO_LABEL[b]}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de nacimiento</label>
              <input type="date" name="fecha_nacimiento"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de ingreso</label>
              <input type="date" name="fecha_ingreso"
                defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  animales: TamboAnimal[]
  reproduccion: TamboReproduccion[]
  sanidad: TamboSanidad[]
  pesadas?: TamboPesada[]
  entornoId: string
  cicloId?: string
  reproduccionEntorno?: TamboReproduccion[]
  sanidadEntorno?: TamboSanidad[]
  tareasIndividuos?: TareaProgramada[]
  pajuelas?: TamboPajuela[]
}

export function TabTamboHacienda({ animales, reproduccion, sanidad, pesadas = [], entornoId, cicloId, reproduccionEntorno, sanidadEntorno, tareasIndividuos = [], pajuelas = [] }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<TamboAnimal | null>(null)
  const activos = animales.filter((a) => a.activo)
  const bajas   = animales.filter((a) => !a.activo)

  const conteos = CATEGORIAS.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = activos.filter((a) => a.categoria === cat).length
    return acc
  }, {})

  const vacasOrdeño = conteos["vaca_ordeño"] ?? 0

  return (
    <div className="space-y-6">
      {/* Resumen por categoría */}
      <div className="grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {CATEGORIAS.map((cat) => (
          <div key={cat} className="bg-card rounded-lg border border-border px-3 py-2 text-center">
            <p className="text-2xl font-mono font-semibold text-foreground">{conteos[cat]}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{CAT_LABEL[cat]}</p>
          </div>
        ))}
      </div>

      {vacasOrdeño > 0 && (
        <div className="flex items-center gap-2 bg-success-muted rounded-lg px-4 py-2 text-sm text-success">
          <span className="font-semibold">{vacasOrdeño}</span>
          <span>vaca{vacasOrdeño !== 1 ? "s" : ""} en ordeño actualmente</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">{activos.length} animales activos</p>
        <div className="flex items-center gap-2">
          <PajuelasDialog pajuelas={pajuelas} entornoId={entornoId} />
          <NuevoAnimalDialog entornoId={entornoId} />
        </div>
      </div>

      {activos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐄</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin animales registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá las vacas, vaquillonas y demás animales del rodeo.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Caravana</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Categoría</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Raza</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Edad</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Procedencia</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium w-8"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activos.map((a) => (
                <TableRow
                  key={a.id}
                  className="hover:bg-background cursor-pointer"
                  onClick={() => setFichaAnimal(a)}
                >
                  <TableCell className="text-sm font-mono font-semibold text-primary">
                    {a.caravana}
                    {a.nombre && <span className="text-xs text-muted-foreground font-normal ml-1">({a.nombre})</span>}
                    {a.id_oficial && (
                      <p className="text-[10px] text-muted-foreground font-normal font-mono leading-tight">{a.id_oficial}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${CAT_STYLE[a.categoria] ?? "bg-muted text-muted-foreground"}`}>
                      {CAT_LABEL[a.categoria] ?? a.categoria}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">{a.raza ?? "—"}</TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground hidden md:table-cell">
                    {calcularEdad(a.fecha_nacimiento)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">
                    {a.procedencia ?? "—"}
                    {a.biotopo && <span className="text-[10px] text-muted-foreground ml-1">· {BIOTOPO_LABEL[a.biotopo] ?? a.biotopo}</span>}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <form action={darBajaTamboAnimal} className="inline-flex">
                      <input type="hidden" name="animal_id" value={a.id} />
                      <input type="hidden" name="entorno_id" value={entornoId} />
                      <input type="hidden" name="motivo_baja" value="baja_manual" />
                      <button type="submit" title="Dar de baja"
                        className="text-xs text-muted-foreground hover:text-red-500 transition-colors">✕</button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {bajas.length > 0 && (
        <details className="text-sm">
          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-muted-foreground">
            {bajas.length} animal{bajas.length !== 1 ? "es" : ""} dado{bajas.length !== 1 ? "s" : ""} de baja
          </summary>
          <div className="mt-2 bg-card rounded-lg border border-border overflow-hidden opacity-60">
            <Table>
              <TableBody>
                {bajas.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="text-sm font-mono text-muted-foreground line-through">{a.caravana}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{CAT_LABEL[a.categoria] ?? a.categoria}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.motivo_baja ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {a.fecha_baja ? fechaLocal(a.fecha_baja).toLocaleDateString("es-AR") : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      )}

      {fichaAnimal && (
        <TamboAnimalFichaSheet
          animal={fichaAnimal}
          reproduccion={reproduccionEntorno ?? reproduccion}
          sanidad={sanidadEntorno ?? sanidad}
          pesadas={pesadas}
          todosAnimales={animales}
          entornoId={entornoId}
          cicloId={cicloId}
          tareas={tareasIndividuos.filter((t) => t.individuo_id === fichaAnimal.id)}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
