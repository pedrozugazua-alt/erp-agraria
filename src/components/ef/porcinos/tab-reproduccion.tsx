"use client"

import { useState, useTransition, useActionState, useRef } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarReproduccion, eliminarReproduccionPorcino, editarReproduccionPorcino } from "@/lib/actions/porcinos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PorcinoAnimalFichaSheet } from "@/components/ef/porcinos/animal-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { PorcinoReproduccion, PorcinoAnimal, PorcinoSanidad } from "@/lib/queries/porcinos"
import { fechaLocal } from "@/lib/utils"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

interface Props {
  reproduccion: PorcinoReproduccion[]
  animales: PorcinoAnimal[]
  sanidad: PorcinoSanidad[]
  entornoId: string
  cicloId: string
  reproduccionEntorno?: PorcinoReproduccion[]
  sanidadEntorno?: PorcinoSanidad[]
  pesadas?: import("@/lib/queries/porcinos").PorcinoPesada[]
  piquetes?: import("@/lib/queries/porcinos").PorcinoPiquete[]
}

function NuevoEventoDialog({
  entornoId, cicloId, madres, padres,
}: {
  entornoId: string
  cicloId: string
  madres: PorcinoAnimal[]
  padres: PorcinoAnimal[]
}) {
  const [result, action, pending] = useActionState(registrarReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Evento registrado")
  const partoRef = useRef<HTMLInputElement>(null)
  const [modo, setModo] = useState<"servicio" | "parto">("servicio")
  const [agregarLechones, setAgregarLechones] = useState(false)

  function handleServicioChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (partoRef.current) partoRef.current.value = addDays(e.target.value, 114)
  }

  function handleOpenChange(v: boolean) {
    setOpen(v)
    if (!v) { setModo("servicio"); setAgregarLechones(false) }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo evento
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro reproductivo</DialogTitle>
        </DialogHeader>

        {/* Selector de modo */}
        <div className="flex rounded-lg border border-border overflow-hidden text-sm">
          <button type="button" onClick={() => setModo("servicio")}
            className={`flex-1 py-2 font-medium transition-colors ${modo === "servicio" ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}>
            Servicio
          </button>
          <button type="button" onClick={() => setModo("parto")}
            className={`flex-1 py-2 font-medium transition-colors ${modo === "parto" ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}>
            Parto directo
          </button>
        </div>

        <form key={`${formKey}-${modo}`} action={action} className="space-y-4">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          {agregarLechones && <input type="hidden" name="agregar_lechones" value="true" />}

          {/* Madre siempre visible */}
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Madre <span className="text-red-500">*</span></label>
            <select name="madre_id" required
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— Seleccioná —</option>
              {madres.map((m) => (
                <option key={m.id} value={m.id}>{m.caravana}{m.nombre ? ` (${m.nombre})` : ""}</option>
              ))}
            </select>
          </div>

          {/* Campos de SERVICIO */}
          {modo === "servicio" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Padre</label>
                  <select name="padre_id"
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                    <option value="">— Sin asignar —</option>
                    {padres.map((p) => (
                      <option key={p.id} value={p.id}>{p.caravana}{p.nombre ? ` (${p.nombre})` : ""}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Tipo</label>
                  <select name="tipo_servicio" defaultValue="natural"
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                    <option value="natural">Monta natural</option>
                    <option value="inseminacion_artificial">Inseminación artificial</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Fecha de servicio</label>
                  <input type="date" name="fecha_servicio" onChange={handleServicioChange}
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Parto esperado <span className="text-muted-foreground text-[10px]">~114 días</span></label>
                  <input type="date" name="fecha_parto_esperada" ref={partoRef}
                    className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                </div>
              </div>
            </>
          )}

          {/* Campos de PARTO (ambos modos) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de parto real {modo === "parto" && <span className="text-red-500">*</span>}</label>
              <input type="date" name="fecha_parto_real" required={modo === "parto"}
                defaultValue={modo === "parto" ? new Date().toISOString().split("T")[0] : undefined}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha destete</label>
              <input type="date" name="fecha_destete"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nacidos</label>
              <input type="number" name="cantidad_nacidos" min={0} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nacidos vivos</label>
              <input type="number" name="cantidad_nacidos_vivos" min={0} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Destetados</label>
              <input type="number" name="cantidad_destetados" min={0} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          {/* Agregar lechones al plantel */}
          <label className="flex items-start gap-2.5 bg-muted border border-border rounded-lg px-3 py-2.5 cursor-pointer">
            <input type="checkbox" checked={agregarLechones} onChange={(e) => setAgregarLechones(e.target.checked)}
              className="accent-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-medium text-foreground">Agregar lechones al plantel</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Se crean animales con caravana provisional (L-fecha-01, L-fecha-02, …). Podés editarlas después.
              </p>
            </div>
          </label>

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

function ReproduccionPorcinoRow({ r, animales, madres, padres, entornoId, onFicha }: {
  r: PorcinoReproduccion; animales: PorcinoAnimal[]; madres: PorcinoAnimal[]; padres: PorcinoAnimal[]
  entornoId: string; onFicha: (r: PorcinoReproduccion) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarReproduccionPorcino, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Evento actualizado")

  function handleDelete() {
    const fd = new FormData()
    fd.set("reproduccion_id", r.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarReproduccionPorcino(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell>
        <button type="button" onClick={() => onFicha(r)}
          className="text-sm font-mono font-semibold text-primary hover:underline">
          {r.madre_caravana ?? "—"}
        </button>
      </TableCell>
      <TableCell className="text-sm font-mono text-muted-foreground hidden sm:table-cell">
        {r.padre_caravana ?? "—"}
      </TableCell>
      <TableCell className="text-xs font-mono text-foreground">
        {r.fecha_servicio ? fechaLocal(r.fecha_servicio).toLocaleDateString("es-AR") : "—"}
      </TableCell>
      <TableCell className="text-xs font-mono text-foreground hidden md:table-cell">
        {r.fecha_parto_real
          ? fechaLocal(r.fecha_parto_real).toLocaleDateString("es-AR")
          : r.fecha_parto_esperada
          ? <span className="text-amber-600">{fechaLocal(r.fecha_parto_esperada).toLocaleDateString("es-AR")} (esp.)</span>
          : "—"}
      </TableCell>
      <TableCell className="text-right">
        {r.cantidad_nacidos != null ? (
          <span className="text-sm font-mono font-semibold text-foreground">{r.cantidad_nacidos}</span>
        ) : "—"}
        {r.cantidad_nacidos_vivos != null && r.cantidad_nacidos != null && r.cantidad_nacidos_vivos < r.cantidad_nacidos && (
          <span className="text-xs text-red-500 ml-1">({r.cantidad_nacidos_vivos} vivos)</span>
        )}
      </TableCell>
      <TableCell className="text-sm font-mono text-right text-foreground hidden sm:table-cell">
        {r.cantidad_destetados ?? "—"}
      </TableCell>
      <TableCell className="w-16 text-right">
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
            <span className="text-label text-red-700">¿Eliminar?</span>
            <button onClick={handleDelete} disabled={delPending}
              className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
              {delPending ? "…" : "Sí"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-label text-muted-foreground hover:text-foreground ml-0.5">No</button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-0.5">
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger render={
                <button type="button" className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-success-muted transition-colors" title="Editar">
                  <Pencil className="w-3 h-3" />
                </button>
              } />
              <DialogContent className="sm:max-w-lg bg-card border-border">
                <DialogHeader><DialogTitle className="text-foreground">Editar evento reproductivo</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="reproduccion_id" value={r.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Madre <span className="text-red-500">*</span></label>
                      <select name="madre_id" required defaultValue={r.madre_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        {r.madre_id && !madres.some((m) => m.id === r.madre_id) && (
                          <option value={r.madre_id}>{r.madre_caravana ?? "(actual)"}</option>
                        )}
                        {madres.map((m) => <option key={m.id} value={m.id}>{m.caravana}{m.nombre ? ` (${m.nombre})` : ""}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Padre</label>
                      <select name="padre_id" defaultValue={r.padre_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin asignar —</option>
                        {r.padre_id && !padres.some((p) => p.id === r.padre_id) && (
                          <option value={r.padre_id}>{r.padre_caravana ?? "(actual)"}</option>
                        )}
                        {padres.map((p) => <option key={p.id} value={p.id}>{p.caravana}{p.nombre ? ` (${p.nombre})` : ""}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha servicio</label>
                      <input type="date" name="fecha_servicio" defaultValue={r.fecha_servicio ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Parto esperado</label>
                      <input type="date" name="fecha_parto_esperada" defaultValue={r.fecha_parto_esperada ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Parto real</label>
                      <input type="date" name="fecha_parto_real" defaultValue={r.fecha_parto_real ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Nacidos</label>
                      <input type="number" name="cantidad_nacidos" min={0} defaultValue={r.cantidad_nacidos ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Nacidos vivos</label>
                      <input type="number" name="cantidad_nacidos_vivos" min={0} defaultValue={r.cantidad_nacidos_vivos ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Destetados</label>
                      <input type="number" name="cantidad_destetados" min={0} defaultValue={r.cantidad_destetados ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha destete</label>
                      <input type="date" name="fecha_destete" defaultValue={r.fecha_destete ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Observaciones</label>
                      <input name="observaciones" defaultValue={r.observaciones ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  {editResult?.error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{editResult.error}</p>}
                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={editPending}
                      className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
                      {editPending ? "Guardando…" : "Guardar cambios"}
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            <button type="button" onClick={() => setConfirmDelete(true)}
              className="p-1 rounded text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors" title="Eliminar">
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}

export function TabReproduccion({ reproduccion, animales, sanidad, entornoId, cicloId,
  reproduccionEntorno, sanidadEntorno, pesadas = [], piquetes = [] }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<PorcinoAnimal | null>(null)
  const madres = animales.filter((a) => a.activo && a.categoria === "madre")
  const padres = animales.filter((a) => a.activo && a.categoria === "padre")

  function handleMadreClick(r: PorcinoReproduccion) {
    if (!r.madre_id) return
    const animal = animales.find((a) => a.id === r.madre_id) ?? null
    setFichaAnimal(animal)
  }

  return (
    <div className="space-y-4">
      {madres.length === 0 && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <span className="text-amber-500 text-lg shrink-0">⚠️</span>
          <div>
            <p className="text-sm font-medium text-amber-800">Sin madres registradas</p>
            <p className="text-xs text-amber-700 mt-0.5">Para registrar un servicio, primero cargá las hembras en la pestaña <strong>Hacienda</strong> con categoría "Madre".</p>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{reproduccion.length} evento{reproduccion.length !== 1 ? "s" : ""} registrado{reproduccion.length !== 1 ? "s" : ""}</p>
        <NuevoEventoDialog entornoId={entornoId} cicloId={cicloId} madres={madres} padres={padres} />
      </div>

      {reproduccion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐽</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin eventos de reproducción</h3>
          <p className="text-xs text-muted-foreground">Registrá los servicios, partos y destetes.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Madre</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Padre</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Servicio</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Parto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right">Nacidos</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-right hidden sm:table-cell">Destetados</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {reproduccion.map((r) => (
                <ReproduccionPorcinoRow key={r.id} r={r} animales={animales} madres={madres} padres={padres} entornoId={entornoId} onFicha={handleMadreClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaAnimal && (
        <PorcinoAnimalFichaSheet
          animal={fichaAnimal}
          reproduccion={reproduccionEntorno ?? reproduccion}
          sanidad={sanidadEntorno ?? sanidad}
          pesadas={pesadas.filter((p) => p.animal_id === fichaAnimal.id)}
          piquetes={piquetes}
          todosAnimales={animales}
          entornoId={entornoId}
          cicloId={cicloId}
          open={fichaAnimal !== null}
          onClose={() => setFichaAnimal(null)}
        />
      )}
    </div>
  )
}
