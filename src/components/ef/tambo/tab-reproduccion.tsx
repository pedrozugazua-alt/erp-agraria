"use client"

import { useState, useActionState, useTransition, useRef } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarTamboReproduccion, eliminarTamboReproduccion, editarTamboReproduccion } from "@/lib/actions/tambo"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { IniciarIATFDialog } from "@/components/tareas/iniciar-iatf-dialog"
import { TamboAnimalFichaSheet } from "@/components/ef/tambo/animal-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { TamboReproduccion, TamboAnimal, TamboSanidad, TamboPesada, TamboPajuela } from "@/lib/queries/tambo"
import type { TareaProgramada } from "@/lib/queries/tareas"
import { fechaLocal } from "@/lib/utils"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}

interface Props {
  reproduccion: TamboReproduccion[]
  animales: TamboAnimal[]
  sanidad: TamboSanidad[]
  pesadas?: TamboPesada[]
  entornoId: string
  cicloId: string
  reproduccionEntorno?: TamboReproduccion[]
  sanidadEntorno?: TamboSanidad[]
  tareasIndividuos?: TareaProgramada[]
  pajuelas?: TamboPajuela[]
}

function NuevoEventoDialog({ entornoId, cicloId, madres, toros, pajuelas }: {
  entornoId: string
  cicloId: string
  madres: TamboAnimal[]
  toros: TamboAnimal[]
  pajuelas: TamboPajuela[]
}) {
  const [result, action, pending] = useActionState(registrarTamboReproduccion, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Reproducción registrada")
  const partoRef = useRef<HTMLInputElement>(null)
  const [tipoServicio, setTipoServicio] = useState("")

  function handleServicioChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (partoRef.current) partoRef.current.value = addDays(e.target.value, 280)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Registrar servicio
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registro de reproducción</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo de servicio</label>
              <select name="tipo_servicio" value={tipoServicio} onChange={(e) => setTipoServicio(e.target.value)}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="natural">Natural</option>
                <option value="inseminacion_artificial">Inseminación artificial (IA)</option>
              </select>
            </div>
          </div>

          {tipoServicio === "inseminacion_artificial" && pajuelas.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Pajuela utilizada</label>
              <select name="pajuela_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {pajuelas.filter((p) => p.activa).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.padre_nombre}{p.raza ? ` (${p.raza})` : ""}{p.sexado ? " — Sexado" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tipoServicio !== "inseminacion_artificial" && toros.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Toro (si aplica)</label>
              <select name="toro_id"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {toros.map((t) => (
                  <option key={t.id} value={t.id}>{t.caravana}{t.nombre ? ` (${t.nombre})` : ""}{t.raza ? ` — ${t.raza}` : ""}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de servicio</label>
              <input type="date" name="fecha_servicio"
                onChange={handleServicioChange}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Parto esperado <span className="text-muted-foreground font-normal">· ~280 días</span></label>
              <input type="date" name="fecha_parto_esperada" ref={partoRef}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha de parto real</label>
              <input type="date" name="fecha_parto_real"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha destete</label>
              <input type="date" name="fecha_destete"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cantidad de terneros</label>
              <input type="number" name="cantidad_terneros" min={0} placeholder="1"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Sexo de la cría</label>
              <select name="sexo_cria"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="macho">Macho (ternero)</option>
                <option value="hembra">Hembra (ternera)</option>
                <option value="mixto">Mixto (mellizos)</option>
              </select>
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

function ReproduccionRow({ r, madres, toros, entornoId, onFicha }: {
  r: TamboReproduccion; madres: TamboAnimal[]; toros: TamboAnimal[]; entornoId: string; onFicha: (r: TamboReproduccion) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarTamboReproduccion, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Reproducción actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("reproduccion_id", r.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarTamboReproduccion(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell>
        <button type="button" onClick={() => onFicha(r)}
          className="text-sm font-mono font-semibold text-primary hover:underline text-left">
          {r.madre_caravana ?? "—"}
        </button>
        {r.toro_caravana && <p className="text-[10px] text-muted-foreground font-normal">× {r.toro_caravana}</p>}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        {r.tipo_servicio === "inseminacion_artificial" ? (
          <span className="text-xs bg-info-muted text-info px-2 py-0.5 rounded font-medium">IA</span>
        ) : r.tipo_servicio === "monta_natural" || r.tipo_servicio === "natural" ? (
          <span className="text-xs bg-warning-muted text-muted-foreground px-2 py-0.5 rounded font-medium">Natural</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="text-xs font-mono text-foreground">
        {r.fecha_servicio ? fechaLocal(r.fecha_servicio).toLocaleDateString("es-AR") : "—"}
      </TableCell>
      <TableCell className="text-xs font-mono hidden md:table-cell">
        {r.fecha_parto_real ? (
          <span className="text-foreground">{fechaLocal(r.fecha_parto_real).toLocaleDateString("es-AR")}</span>
        ) : r.fecha_parto_esperada ? (
          <span className="text-amber-600">{fechaLocal(r.fecha_parto_esperada).toLocaleDateString("es-AR")} (esp.)</span>
        ) : "—"}
      </TableCell>
      <TableCell className="text-center hidden sm:table-cell">
        {r.cantidad_terneros != null ? (
          <span className="text-sm font-mono font-semibold text-foreground">{r.cantidad_terneros}</span>
        ) : "—"}
        {r.sexo_cria && <p className="text-[10px] text-muted-foreground capitalize">{r.sexo_cria}</p>}
      </TableCell>
      <TableCell className="w-16 text-right">
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
            <span className="text-label text-red-700">¿Eliminar?</span>
            <button onClick={handleDelete} disabled={delPending}
              className="text-label font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
              {delPending ? "…" : "Sí"}
            </button>
            <button onClick={() => setConfirmDelete(false)}
              className="text-label text-muted-foreground hover:text-foreground ml-0.5">No</button>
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
                <DialogHeader><DialogTitle className="text-foreground">Editar reproducción</DialogTitle></DialogHeader>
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
                      <label className="text-xs text-muted-foreground">Toro</label>
                      <select name="toro_id" defaultValue={r.toro_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin asignar —</option>
                        {r.toro_id && !toros.some((t) => t.id === r.toro_id) && (
                          <option value={r.toro_id}>{r.toro_caravana ?? "(actual)"}</option>
                        )}
                        {toros.map((t) => <option key={t.id} value={t.id}>{t.caravana}{t.nombre ? ` (${t.nombre})` : ""}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Toro externo (nombre libre)</label>
                    <input name="toro_nombre" defaultValue={r.toro_nombre ?? ""} placeholder="Si no está en el plantel"
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Terneros</label>
                      <input type="number" name="cantidad_terneros" min={0} defaultValue={r.cantidad_terneros ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Sexo cría</label>
                      <select name="sexo_cria" defaultValue={r.sexo_cria ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">—</option>
                        <option value="macho">Macho</option>
                        <option value="hembra">Hembra</option>
                        <option value="mixto">Mixto</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha destete</label>
                      <input type="date" name="fecha_destete" defaultValue={r.fecha_destete ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Observaciones</label>
                    <input name="observaciones" defaultValue={r.observaciones ?? ""}
                      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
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

export function TabTamboReproduccion({ reproduccion, animales, sanidad, pesadas = [], entornoId, cicloId, reproduccionEntorno, sanidadEntorno, tareasIndividuos = [], pajuelas = [] }: Props) {
  const [fichaAnimal, setFichaAnimal] = useState<TamboAnimal | null>(null)
  const madres = animales.filter((a) => a.activo && ["vaca_ordeño", "vaca_seca", "vaquillona"].includes(a.categoria))
  const toros = animales.filter((a) => a.activo && a.categoria === "toro")

  function handleMadreClick(r: TamboReproduccion) {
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
            <p className="text-sm font-medium text-amber-800">Sin hembras registradas</p>
            <p className="text-xs text-amber-700 mt-0.5">Para registrar un servicio, primero cargá las vacas y vaquillonas en la pestaña <strong>Hacienda</strong>.</p>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-muted-foreground">{reproduccion.length} evento{reproduccion.length !== 1 ? "s" : ""}</p>
        <div className="flex items-center gap-2 flex-wrap">
          <IniciarIATFDialog
            entornoId={entornoId}
            cicloId={cicloId}
            hembras={madres.map((m) => ({ id: m.id, caravana: m.caravana, nombre: m.nombre ?? null }))}
            pajuelas={pajuelas}
          />
          <NuevoEventoDialog entornoId={entornoId} cicloId={cicloId} madres={madres} toros={toros} pajuelas={pajuelas} />
        </div>
      </div>

      {reproduccion.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🐮</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin eventos de reproducción</h3>
          <p className="text-xs text-muted-foreground">Registrá servicios (natural o IA), partos y destetes.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Madre</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden sm:table-cell">Tipo</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Servicio</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Parto</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-center hidden sm:table-cell">Crías</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {reproduccion.map((r) => (
                <ReproduccionRow key={r.id} r={r} madres={madres} toros={toros} entornoId={entornoId} onFicha={handleMadreClick} />
              ))}
            </TableBody>
          </Table>
        </div>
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
