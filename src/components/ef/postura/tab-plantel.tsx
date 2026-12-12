"use client"

import { useState, useActionState } from "react"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarPosturaAnimal, darBajaPosturaAnimal, editarPosturaAnimal, eliminarPosturaAnimal } from "@/lib/actions/postura"
import { DeleteEntityButton } from "@/components/ef/delete-entity-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PosturaAnimalFichaSheet } from "@/components/ef/postura/animal-ficha-sheet"
import { ingresarLotePostura } from "@/lib/actions/postura"
import { Pencil } from "lucide-react"
import type { PosturaAnimal, PosturaSanidad } from "@/lib/queries/postura"
import { fechaLocal } from "@/lib/utils"

const CAT_STYLE: Record<string, string> = {
  pollita:    "bg-warning-muted text-warning",
  en_postura: "bg-success-muted text-success",
  en_muda:    "bg-info-muted text-info",
}
const CAT_LABEL: Record<string, string> = {
  pollita:    "Pollita (< 18 sem.)",
  en_postura: "En postura",
  en_muda:    "En muda",
}
const CATEGORIAS = ["pollita", "en_postura", "en_muda"] as const

function calcularEdad(fechaNacimiento: string | null): string {
  if (!fechaNacimiento) return "—"
  const sem = Math.floor((Date.now() - new Date(fechaNacimiento).getTime()) / (1000 * 60 * 60 * 24 * 7))
  if (sem < 52) return `${sem} sem.`
  return `${Math.floor(sem / 52)}a ${sem % 52}sem.`
}

function IngresoLoteDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(ingresarLotePostura, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Lote ingresado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-card text-primary text-xs font-medium rounded-lg border border-border hover:bg-muted transition-colors">
          + Ingreso de lote
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Ingreso de lote de aves</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">Registrá múltiples aves a la vez. Las caravanas se generan automáticamente con el prefijo elegido.</p>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad de aves <span className="text-red-500">*</span></label>
              <input type="number" name="cantidad" required min={1} max={2000} placeholder="250"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Prefijo de caravana <span className="text-red-500">*</span></label>
              <input name="prefijo" required placeholder="Ej: G, ISA, L1" defaultValue="G"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              <p className="text-[10px] text-muted-foreground">Ej: prefijo G → G-001, G-002…</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría <span className="text-red-500">*</span></label>
              <select name="categoria" required defaultValue="en_postura"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="pollita">Pollita ({"<"} 18 sem.)</option>
                <option value="en_postura">En postura</option>
                <option value="en_muda">En muda</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza / Línea</label>
              <input name="raza" placeholder="Ej: Isa Brown, Rhode Island"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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
              <input type="date" name="fecha_ingreso" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Ej: Lote de reposición, proveedor AviSur"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Ingresar lote"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NuevoAnimalDialog({ entornoId }: { entornoId: string }) {
  const [result, action, pending] = useActionState(registrarPosturaAnimal, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Ave registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nueva ave
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar ave</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Caravana / ID <span className="text-red-500">*</span></label>
              <input name="caravana" required placeholder="Ej: G-001"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre (opcional)</label>
              <input name="nombre" placeholder="Opcional"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría <span className="text-red-500">*</span></label>
              <select name="categoria" required defaultValue="en_postura"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {CATEGORIAS.map((c) => (
                  <option key={c} value={c}>{CAT_LABEL[c]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza / Línea</label>
              <input name="raza" placeholder="Ej: Isa Brown, Rhode Island"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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
              <input type="date" name="fecha_ingreso" defaultValue={new Date().toISOString().split("T")[0]}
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

function EditarAnimalDialog({ animal, entornoId }: { animal: PosturaAnimal; entornoId: string }) {
  const [result, action, pending] = useActionState(editarPosturaAnimal, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Ave actualizada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button type="button" className="text-muted-foreground hover:text-primary transition-colors" title="Editar">
          <Pencil className="w-3.5 h-3.5" />
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader><DialogTitle className="text-foreground">Editar ave</DialogTitle></DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="animal_id" value={animal.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Caravana / ID <span className="text-red-500">*</span></label>
              <input name="caravana" required defaultValue={animal.caravana}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre</label>
              <input name="nombre" defaultValue={animal.nombre ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Categoría</label>
              <select name="categoria" defaultValue={animal.categoria}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                {CATEGORIAS.map((c) => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Raza / Línea</label>
              <input name="raza" defaultValue={animal.raza ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de nacimiento</label>
              <input type="date" name="fecha_nacimiento" defaultValue={animal.fecha_nacimiento ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de ingreso</label>
              <input type="date" name="fecha_ingreso" defaultValue={animal.fecha_ingreso ?? ""}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={animal.observaciones ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  animales: PosturaAnimal[]
  sanidad: PosturaSanidad[]
  entornoId: string
}

export function TabPosturaPlantel({ animales, sanidad, entornoId }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PosturaAnimal | null>(null)
  const activos = animales.filter((a) => a.activo)
  const bajas   = animales.filter((a) => !a.activo)

  const conteos = CATEGORIAS.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = activos.filter((a) => a.categoria === cat).length
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Resumen por categoría */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {CATEGORIAS.map((cat) => (
          <div key={cat} className="bg-card rounded-lg border border-border px-3 py-3 text-center">
            <p className="text-2xl font-mono font-semibold text-foreground">{conteos[cat]}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{CAT_LABEL[cat]}</p>
          </div>
        ))}
      </div>

      {conteos["en_postura"] > 0 && (
        <div className="flex items-center gap-2 bg-success-muted rounded-lg px-4 py-2 text-sm text-success">
          <span className="font-semibold">{conteos["en_postura"]}</span>
          <span>gallina{conteos["en_postura"] !== 1 ? "s" : ""} en postura actualmente</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-muted-foreground">{activos.length} aves activas</p>
        <div className="flex items-center gap-2">
          <IngresoLoteDialog entornoId={entornoId} />
          <NuevoAnimalDialog entornoId={entornoId} />
        </div>
      </div>

      {activos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐔</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin aves registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las gallinas y pollitas del plantel.</p>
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
                <TableHead className="text-xs text-muted-foreground font-medium w-8"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activos.map((a) => (
                <TableRow key={a.id} className="hover:bg-background">
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setFichaAnimal(a)}
                      className="text-sm font-mono font-semibold text-primary hover:underline text-left"
                    >
                      {a.caravana}
                    </button>
                    {a.nombre && <span className="text-xs text-muted-foreground font-normal ml-1">({a.nombre})</span>}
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
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <EditarAnimalDialog animal={a} entornoId={entornoId} />
                      <form action={darBajaPosturaAnimal} className="inline-flex">
                        <input type="hidden" name="animal_id" value={a.id} />
                        <input type="hidden" name="entorno_id" value={entornoId} />
                        <input type="hidden" name="motivo_baja" value="baja_manual" />
                        <button type="submit" title="Dar de baja"
                          className="text-xs text-muted-foreground hover:text-red-500 transition-colors">✕</button>
                      </form>
                    </div>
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
            {bajas.length} ave{bajas.length !== 1 ? "s" : ""} dada{bajas.length !== 1 ? "s" : ""} de baja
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
                    <TableCell className="text-right">
                      <DeleteEntityButton action={eliminarPosturaAnimal} fields={{ animal_id: a.id, entorno_id: entornoId }} label="" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      )}

      {fichaAnimal && (
        <PosturaAnimalFichaSheet
          animal={fichaAnimal}
          sanidad={sanidad}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
