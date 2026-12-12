"use client"

import { useState, useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarAnimal, registrarPesada, darBajaAnimal } from "@/lib/actions/porcinos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PorcinoAnimalFichaSheet } from "@/components/ef/porcinos/animal-ficha-sheet"
import type { PorcinoAnimal, PorcinoPiquete, PorcinoReproduccion, PorcinoSanidad, PorcinoPesada } from "@/lib/queries/porcinos"
import { fechaLocal } from "@/lib/utils"

const CATEGORIA_STYLE: Record<string, string> = {
  madre:      "bg-info-muted text-info",
  padre:      "bg-info-muted text-info",
  lechon:     "bg-warning-muted text-warning",
  recria:     "bg-success-muted text-success",
  engorde:    "bg-success-muted text-success",
  "capón":    "bg-muted text-muted-foreground",
  reposicion: "bg-info-muted text-info",
}

const CATEGORIAS = ["madre", "padre", "lechon", "recria", "engorde", "capón", "reposicion"] as const

function NuevoAnimalDialog({ entornoId, piquetes }: { entornoId: string; piquetes: PorcinoPiquete[] }) {
  const [result, action, pending] = useActionState(registrarAnimal, null)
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
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Caravana / ID <span className="text-red-500">*</span></label>
              <input name="caravana" required placeholder="Ej: P-001"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre (opcional)</label>
              <input name="nombre" placeholder="Ej: Negrita"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Sexo <span className="text-red-500">*</span></label>
              <select name="sexo" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                <option value="hembra">Hembra</option>
                <option value="macho">Macho</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría <span className="text-red-500">*</span></label>
              <select name="categoria" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {CATEGORIAS.map((c) => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza</label>
              <input name="raza" placeholder="Ej: Duroc, Yorkshire"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Piquete</label>
              <select name="piquete_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {piquetes.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

function PesadaDialog({ animal, entornoId }: { animal: PorcinoAnimal; entornoId: string }) {
  const [result, action, pending] = useActionState(registrarPesada, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Pesada registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-xs text-primary underline hover:no-underline">
          {animal.ultimo_peso != null ? `${animal.ultimo_peso} kg` : "+ pesada"}
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Pesada — caravana {animal.caravana}
          </DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="animal_id" value={animal.id} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Peso (kg) <span className="text-red-500">*</span></label>
              <input type="number" name="peso_kg" step="0.1" min={0} required placeholder="0.0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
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
              {pending ? "Guardando…" : "Registrar pesada"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  animales: PorcinoAnimal[]
  piquetes: PorcinoPiquete[]
  reproduccion: PorcinoReproduccion[]
  sanidad: PorcinoSanidad[]
  entornoId: string
  cicloId?: string
  pesadas: PorcinoPesada[]
  reproduccionEntorno: PorcinoReproduccion[]
  sanidadEntorno: PorcinoSanidad[]
}

export function TabHacienda({ animales, piquetes, reproduccion, sanidad, entornoId, cicloId, pesadas, reproduccionEntorno, sanidadEntorno }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PorcinoAnimal | null>(null)
  const activos = animales.filter((a) => a.activo)
  const bajas = animales.filter((a) => !a.activo)

  const conteos = CATEGORIAS.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = activos.filter((a) => a.categoria === cat).length
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Resumen por categoría */}
      <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
        {CATEGORIAS.map((cat) => (
          <div key={cat} className="bg-card rounded-lg border border-border px-3 py-2 text-center">
            <p className="text-2xl font-mono font-semibold text-foreground">{conteos[cat]}</p>
            <p className="text-[10px] text-muted-foreground capitalize mt-0.5">{cat}</p>
          </div>
        ))}
      </div>

      {/* Header tabla */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{activos.length} animales activos</p>
        <NuevoAnimalDialog entornoId={entornoId} piquetes={piquetes} />
      </div>

      {activos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐷</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin animales registrados</h3>
          <p className="text-xs text-muted-foreground">Registrá los animales con su número de caravana.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Caravana</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Categoría</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Sexo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Raza</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Piquete</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Último peso</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium w-16"></TableHead>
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
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize ${CATEGORIA_STYLE[a.categoria] ?? "bg-muted text-muted-foreground"}`}>
                      {a.categoria}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground capitalize hidden sm:table-cell">{a.sexo}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden md:table-cell">{a.raza ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden md:table-cell">{a.piquete_nombre ?? "—"}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <PesadaDialog animal={a} entornoId={entornoId} />
                    {a.fecha_ultimo_peso && (
                      <p className="text-[10px] text-muted-foreground">
                        {fechaLocal(a.fecha_ultimo_peso).toLocaleDateString("es-AR")}
                      </p>
                    )}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <form action={darBajaAnimal} className="inline-flex">
                      <input type="hidden" name="animal_id" value={a.id} />
                      <input type="hidden" name="entorno_id" value={entornoId} />
                      <input type="hidden" name="motivo_baja" value="baja_manual" />
                      <button type="submit" title="Dar de baja"
                        className="text-xs text-muted-foreground hover:text-red-500 transition-colors">
                        ✕
                      </button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Bajas colapsadas */}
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
                    <TableCell className="text-xs text-muted-foreground capitalize">{a.categoria}</TableCell>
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
        <PorcinoAnimalFichaSheet
          animal={fichaAnimal}
          reproduccion={reproduccionEntorno}
          sanidad={sanidadEntorno}
          pesadas={pesadas.filter((p) => p.animal_id === fichaAnimal.id)}
          piquetes={piquetes}
          todosAnimales={animales}
          entornoId={entornoId}
          cicloId={cicloId}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
          onSelectAnimal={(a) => setFichaAnimal(a)}
        />
      )}
    </div>
  )
}
