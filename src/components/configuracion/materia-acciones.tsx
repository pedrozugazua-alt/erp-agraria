"use client"

import { useState, useEffect, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pencil, Trash2, AlertTriangle } from "lucide-react"
import { editarMateria, eliminarMateria, eliminarMateriaForzado, getMateriaDependencias } from "@/lib/actions/configuracion"
import type { Materia } from "@/lib/queries/academico"
import { MateriaGlobalFields, type GlobalOpcion } from "@/components/configuracion/materia-global-fields"
import { toast } from "sonner"

interface Dependencias {
  asignaciones: number; notas_avance: number; calificaciones: number
  estados: number; intensificaciones: number; reeb: number; grupos: number
  integraciones: number; actas: number; total: number
  alumnos: string[]; alumnosTotal: number
}

type DepKey = "asignaciones" | "notas_avance" | "calificaciones" | "estados" | "intensificaciones" | "reeb" | "grupos" | "integraciones" | "actas"
const DEP_LABELS: { key: DepKey; label: string; desvincula?: boolean }[] = [
  { key: "asignaciones", label: "Asignaciones de docente" },
  { key: "notas_avance", label: "Notas de avance" },
  { key: "calificaciones", label: "Calificaciones (cuatrimestrales)" },
  { key: "estados", label: "Estados de materia (aprobada/previa…)" },
  { key: "intensificaciones", label: "Intensificaciones" },
  { key: "reeb", label: "Casos REEB" },
  { key: "grupos", label: "Grupos" },
  { key: "integraciones", label: "Integraciones curriculares" },
  { key: "actas", label: "Actas (se les quita la materia, no se borran)", desvincula: true },
]

function BorrarMateriaDialog({ materia }: { materia: Materia }) {
  const [open, setOpen] = useState(false)
  const [deps, setDeps] = useState<Dependencias | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, startDelete] = useTransition()

  useEffect(() => {
    if (!open) { setDeps(null); return }
    setLoading(true)
    getMateriaDependencias(materia.id).then((d) => setDeps(d)).finally(() => setLoading(false))
  }, [open, materia.id])

  const borrar = () => {
    startDelete(async () => {
      const conDatos = (deps?.total ?? 0) > 0
      const r = conDatos ? await eliminarMateriaForzado(materia.id) : await eliminarMateria(materia.id)
      if (r?.error) { toast.error(r.error); return }
      setOpen(false)
      toast.success(conDatos ? "Materia y sus datos eliminados" : "Materia eliminada")
    })
  }

  const items = deps ? DEP_LABELS.filter((d) => deps[d.key] > 0) : []

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="p-1.5 rounded text-muted-foreground hover:bg-red-50 hover:text-red-600" title="Eliminar">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Borrar «{materia.nombre}»</DialogTitle>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-muted-foreground py-4">Revisando datos asociados…</p>
        ) : deps && deps.total === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-foreground">Esta materia no tiene datos asociados. Se puede borrar sin problema.</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
              <Button type="button" onClick={borrar} disabled={deleting} className="bg-red-600 hover:bg-red-700 text-white">
                {deleting ? "Borrando…" : "Borrar materia"}
              </Button>
            </div>
          </div>
        ) : deps ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-800">
                Esta materia tiene <b>{deps.total}</b> registro{deps.total !== 1 ? "s" : ""} asociado{deps.total !== 1 ? "s" : ""}.
                Si la borrás, se eliminan también <b>todos estos datos</b>. No se puede deshacer.
              </p>
            </div>
            <div className="bg-card border border-border rounded-lg divide-y divide-border">
              {items.map((d) => (
                <div key={d.key} className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm text-foreground">{d.label}</span>
                  <span className={`text-sm font-mono font-semibold ${d.desvincula ? "text-muted-foreground" : "text-warning"}`}>{deps[d.key]}</span>
                </div>
              ))}
            </div>

            {deps.alumnosTotal > 0 && (
              <div>
                <p className="text-xs font-medium text-foreground mb-1.5">
                  Alumnos con datos en esta materia ({deps.alumnosTotal})
                </p>
                <div className="max-h-32 overflow-y-auto bg-card border border-border rounded-lg px-3 py-2 text-xs text-muted-foreground leading-relaxed">
                  {deps.alumnos.slice(0, 40).join(" · ")}
                  {deps.alumnos.length > 40 && ` · … y ${deps.alumnos.length - 40} más`}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
              <Button type="button" onClick={borrar} disabled={deleting} className="bg-red-600 hover:bg-red-700 text-white">
                {deleting ? "Borrando…" : "Borrar materia y sus datos"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-4">No se pudieron cargar los datos.</p>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function MateriaAcciones({ materia, globales = [] }: { materia: Materia; globales?: GlobalOpcion[] }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const guardar = (formData: FormData) => {
    startTransition(async () => {
      const r = await editarMateria(null, formData)
      if (r?.error) { setError(r.error); return }
      setError(null)
      setOpen(false)
      toast.success("Materia actualizada")
    })
  }

  return (
    <div className="flex items-center gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={
          <button className="p-1.5 rounded text-muted-foreground hover:bg-muted hover:text-primary" title="Editar">
            <Pencil className="w-3.5 h-3.5" />
          </button>
        } />
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Editar materia</DialogTitle>
          </DialogHeader>
          <form action={guardar} className="space-y-4 mt-2">
            <input type="hidden" name="materia_id" value={materia.id} />
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Nombre</Label>
              <Input name="nombre" required defaultValue={materia.nombre} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Código (opt.)</Label>
              <Input name="codigo" defaultValue={materia.codigo ?? ""} placeholder="MAT" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Años en que se dicta</Label>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <label key={n} className="flex items-center gap-1 text-sm border border-border rounded px-2 py-1 cursor-pointer hover:bg-muted">
                    <input type="checkbox" name="anios" value={n} defaultChecked={materia.anios.includes(n)} className="accent-primary" />
                    {n}°
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Campo de formación (opt.)</Label>
              <select name="campo" defaultValue={materia.campo ?? ""}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin clasificar —</option>
                <option value="fct">FCT — Formación Científico-Tecnológica</option>
                <option value="fte">FTE — Formación Técnico-Específica</option>
                <option value="pp">PP — Prácticas Profesionalizantes</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Diseño curricular</Label>
              <select name="diseno" defaultValue={materia.diseno ?? ""}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin especificar —</option>
                <option value="vigente">Vigente (nuevo · 1° y 2°)</option>
                <option value="anterior">Anterior (3° a 7°)</option>
                <option value="comun">Común a ambos</option>
              </select>
            </div>
            <MateriaGlobalFields globales={globales} selfId={materia.id}
              defaultEsGlobal={materia.es_global} defaultPadreId={materia.materia_padre_id} />
            {error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">
                Cancelar
              </Button>
              <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
                {pending ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <BorrarMateriaDialog materia={materia} />
    </div>
  )
}
