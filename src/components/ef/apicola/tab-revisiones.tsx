"use client"

import { useState, useTransition, useActionState } from "react"
import { useRouter } from "next/navigation"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { registrarRevision, eliminarRevisionApicola, editarRevisionApicola } from "@/lib/actions/apicola"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ApicolaColmenaFichaSheet } from "@/components/ef/apicola/colmena-ficha-sheet"
import { Pencil, Trash2 } from "lucide-react"
import type { ApicolaRevision, ApicolaColmena, ApicolaCosecha, ApicolaSanidad } from "@/lib/queries/apicola"
import { fechaLocal } from "@/lib/utils"

const REINA_STYLE: Record<string, string> = {
  presente_postura:     "bg-success-muted text-success",
  presente_sin_postura: "bg-warning-muted text-warning",
  ausente:              "bg-danger-muted text-danger",
  desconocido:          "bg-muted text-muted-foreground",
}
const REINA_LABEL: Record<string, string> = {
  presente_postura:     "Presente — en postura",
  presente_sin_postura: "Presente — sin postura",
  ausente:              "Ausente",
  desconocido:          "Desconocido",
}
const VARROA_STYLE: Record<string, string> = {
  bajo:  "bg-success-muted text-success",
  medio: "bg-warning-muted text-warning",
  alto:  "bg-danger-muted text-danger",
}

function NuevaRevisionDialog({ entornoId, cicloId, colmenas }: {
  entornoId: string
  cicloId: string
  colmenas: ApicolaColmena[]
}) {
  const [result, action, pending] = useActionState(registrarRevision, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Revisión registrada")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nueva revisión
        </button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Registrar revisión</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="entorno_id" value={entornoId} />
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Colmena <span className="text-red-500">*</span></label>
              <select name="colmena_id" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Seleccioná —</option>
                {colmenas.filter((c) => c.activa).map((c) => (
                  <option key={c.id} value={c.id}>{c.codigo}{c.ubicacion ? ` — ${c.ubicacion}` : ""}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha</label>
              <input type="date" name="fecha" defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Estado de la reina</label>
              <select name="estado_reina"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin registrar —</option>
                <option value="presente_postura">Presente — en postura</option>
                <option value="presente_sin_postura">Presente — sin postura</option>
                <option value="ausente">Ausente</option>
                <option value="desconocido">Desconocido</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Comportamiento</label>
              <select name="comportamiento"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin registrar —</option>
                <option value="tranquila">Tranquila</option>
                <option value="normal">Normal</option>
                <option value="agresiva">Agresiva</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cuadros cría</label>
              <input type="number" name="cuadros_cria" min={0} max={20} step={1} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Cuadros miel</label>
              <input type="number" name="cuadros_miel" min={0} max={20} step={1} placeholder="0"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nivel varroa</label>
              <select name="nivel_varroa"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">—</option>
                <option value="bajo">Bajo</option>
                <option value="medio">Medio</option>
                <option value="alto">Alto</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Ej: Presencia de celdas reales, buena reserva de alimento"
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
  revisiones: ApicolaRevision[]
  colmenas: ApicolaColmena[]
  cosechas: ApicolaCosecha[]
  sanidad: ApicolaSanidad[]
  entornoId: string
  cicloId: string
}

function RevisionApicolaRow({ r, colmenas, entornoId, onFicha }: {
  r: ApicolaRevision; colmenas: ApicolaColmena[]; entornoId: string; onFicha: (r: ApicolaRevision) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()
  const [editResult, editAction, editPending] = useActionState(editarRevisionApicola, null)
  const { open: editOpen, setOpen: setEditOpen, formKey: editKey } = useFormDialog(editResult, editPending, "Revisión actualizada")

  function handleDelete() {
    const fd = new FormData()
    fd.set("revision_id", r.id)
    fd.set("entorno_id", entornoId)
    startDel(async () => { await eliminarRevisionApicola(fd); router.refresh() })
  }

  return (
    <TableRow className="hover:bg-background">
      <TableCell className="text-xs font-mono text-foreground">
        {fechaLocal(r.fecha).toLocaleDateString("es-AR")}
      </TableCell>
      <TableCell>
        <button type="button" onClick={() => onFicha(r)}
          className="text-sm font-semibold text-primary hover:underline cursor-pointer">
          {r.colmena_codigo}
        </button>
      </TableCell>
      <TableCell>
        {r.estado_reina ? (
          <span className={`text-label px-2 py-0.5 rounded font-medium ${REINA_STYLE[r.estado_reina] ?? "bg-muted text-muted-foreground"}`}>
            {r.estado_reina === "presente_postura" ? "Postura ✓"
              : r.estado_reina === "presente_sin_postura" ? "Sin postura"
              : r.estado_reina === "ausente" ? "Ausente"
              : "Desc."}
          </span>
        ) : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-xs text-center text-foreground hidden sm:table-cell">
        {r.cuadros_cria != null || r.cuadros_miel != null
          ? <span className="font-mono">{r.cuadros_cria ?? "—"} / {r.cuadros_miel ?? "—"}</span>
          : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {r.nivel_varroa ? (
          <span className={`text-label px-2 py-0.5 rounded font-medium capitalize ${VARROA_STYLE[r.nivel_varroa] ?? "bg-muted text-muted-foreground"}`}>
            {r.nivel_varroa.charAt(0).toUpperCase() + r.nivel_varroa.slice(1)}
          </span>
        ) : <span className="text-xs text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground hidden lg:table-cell max-w-[200px] truncate">
        {r.observaciones ?? "—"}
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
                <DialogHeader><DialogTitle className="text-foreground">Editar revisión</DialogTitle></DialogHeader>
                <form key={editKey} action={editAction} className="space-y-4 mt-2">
                  <input type="hidden" name="revision_id" value={r.id} />
                  <input type="hidden" name="entorno_id" value={entornoId} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Colmena <span className="text-red-500">*</span></label>
                      <select name="colmena_id" required defaultValue={r.colmena_id ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        {r.colmena_id && !colmenas.some((c) => c.id === r.colmena_id) && (
                          <option value={r.colmena_id}>{r.colmena_codigo ?? "(actual)"}</option>
                        )}
                        {colmenas.map((c) => <option key={c.id} value={c.id}>{c.codigo}{c.ubicacion ? ` — ${c.ubicacion}` : ""}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Fecha</label>
                      <input type="date" name="fecha" defaultValue={r.fecha}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Estado de la reina</label>
                      <select name="estado_reina" defaultValue={r.estado_reina ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin registrar —</option>
                        <option value="presente_postura">Presente — en postura</option>
                        <option value="presente_sin_postura">Presente — sin postura</option>
                        <option value="ausente">Ausente</option>
                        <option value="desconocido">Desconocido</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Comportamiento</label>
                      <select name="comportamiento" defaultValue={r.comportamiento ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">— Sin registrar —</option>
                        <option value="tranquila">Tranquila</option>
                        <option value="normal">Normal</option>
                        <option value="agresiva">Agresiva</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cuadros cría</label>
                      <input type="number" name="cuadros_cria" min={0} max={20} step={1} defaultValue={r.cuadros_cria ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Cuadros miel</label>
                      <input type="number" name="cuadros_miel" min={0} max={20} step={1} defaultValue={r.cuadros_miel ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Nivel varroa</label>
                      <select name="nivel_varroa" defaultValue={r.nivel_varroa ?? ""}
                        className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                        <option value="">—</option>
                        <option value="bajo">Bajo</option>
                        <option value="medio">Medio</option>
                        <option value="alto">Alto</option>
                      </select>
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

export function TabApicolaRevisiones({ revisiones, colmenas, cosechas, sanidad, entornoId, cicloId }: Props) {
  const [fichaColmena, setFichaColmena] = useState<ApicolaColmena | null>(null)

  function handleColmenaClick(r: ApicolaRevision) {
    const col = colmenas.find((c) => c.id === r.colmena_id) ?? null
    setFichaColmena(col)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{revisiones.length} revisión{revisiones.length !== 1 ? "es" : ""}</p>
        <NuevaRevisionDialog entornoId={entornoId} cicloId={cicloId} colmenas={colmenas} />
      </div>

      {revisiones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-4xl mb-3">🔍</div>
          <h3 className="text-sm font-semibold text-foreground mb-1">Sin revisiones registradas</h3>
          <p className="text-xs text-muted-foreground">Registrá las inspecciones periódicas de cada colmena.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-background hover:bg-background">
                <TableHead className="text-xs text-muted-foreground font-medium">Fecha</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Colmena</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium">Reina</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium text-center hidden sm:table-cell">Cría / Miel</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden md:table-cell">Varroa</TableHead>
                <TableHead className="text-xs text-muted-foreground font-medium hidden lg:table-cell">Observaciones</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {revisiones.map((r) => (
                <RevisionApicolaRow key={r.id} r={r} colmenas={colmenas} entornoId={entornoId} onFicha={handleColmenaClick} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {fichaColmena && (
        <ApicolaColmenaFichaSheet
          colmena={fichaColmena}
          revisiones={revisiones}
          cosechas={cosechas}
          sanidad={sanidad}
          open={fichaColmena !== null}
          onClose={() => setFichaColmena(null)}
        />
      )}
    </div>
  )
}
