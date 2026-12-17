"use client"

import { useActionState, useState } from "react"
import { crearGrupo, toggleAlumnoGrupo, crearRotacion, eliminarRotacion } from "@/lib/actions/alumnos"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { GrupoConAlumnos, RotacionGrupo } from "@/lib/queries/alumnos"
import type { AlumnoConCurso, Curso } from "@/lib/queries/academico"
import { fechaLocal } from "@/lib/utils"
import { AlumnoLink } from "@/components/academico/alumno-link"

interface Props {
  cicloId: string
  cursos: Curso[]
  grupos: GrupoConAlumnos[]
  rotaciones: RotacionGrupo[]
  entornos: { id: string; nombre: string; tipo: string }[]
  alumnosPorCurso: Record<string, AlumnoConCurso[]>
  puedeGestionar: boolean
}

function NuevoGrupoDialog({ cicloId, cursos }: { cicloId: string; cursos: Curso[] }) {
  const [result, action, pending] = useActionState(crearGrupo, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo grupo
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo grupo</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-3 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required placeholder="Ej: Grupo A"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Curso <span className="text-red-500">*</span></label>
            <select name="curso_id" required
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              {cursos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.anio_cursada}° {c.division}{c.turno ? ` — ${c.turno}` : ""}
                </option>
              ))}
            </select>
          </div>
          {result?.error && (
            <p className="text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Creando…" : "Crear grupo"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NuevaRotacionDialog({
  cicloId,
  grupos,
  entornos,
}: {
  cicloId: string
  grupos: GrupoConAlumnos[]
  entornos: { id: string; nombre: string; tipo: string }[]
}) {
  const [result, action, pending] = useActionState(crearRotacion, null)

  return (
    <Dialog>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nueva rotación
        </button>
      } />
      <DialogContent className="sm:max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva rotación</DialogTitle>
        </DialogHeader>
        <form action={action} className="space-y-3 mt-2">
          <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Grupo <span className="text-red-500">*</span></label>
            <select name="grupo_id" required
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>{g.nombre}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Entorno <span className="text-red-500">*</span></label>
            <select name="entorno_id" required
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              {entornos.map((e) => (
                <option key={e.id} value={e.id}>{e.nombre}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha inicio <span className="text-red-500">*</span></label>
              <input name="fecha_inicio" type="date" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Fecha fin <span className="text-red-500">*</span></label>
              <input name="fecha_fin" type="date" required
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Opcional"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && (
            <p className="text-xs text-red-600 bg-red-50 px-2 py-1.5 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Programar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function GrupoCard({
  grupo,
  rotaciones,
  alumnosPorCurso,
  puedeGestionar,
}: {
  grupo: GrupoConAlumnos
  rotaciones: RotacionGrupo[]
  alumnosPorCurso: Record<string, AlumnoConCurso[]>
  puedeGestionar: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const grupoRotaciones = rotaciones.filter((r) => r.grupo_id === grupo.id)
  const alumnosDelCurso = alumnosPorCurso[grupo.curso_id] ?? []
  const alumnosEnGrupo = new Set(grupo.alumnos.map((a) => a.id))
  const alumnosDisponibles = alumnosDelCurso.filter((a) => !alumnosEnGrupo.has(a.id))

  const hoy = new Date().toISOString().split("T")[0]
  const rotacionActual = grupoRotaciones.find(
    (r) => r.fecha_inicio <= hoy && r.fecha_fin >= hoy
  )

  return (
    <div className="bg-card rounded-lg border border-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-background border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{grupo.nombre}</span>
          <span className="text-xs text-muted-foreground">
            {grupo.alumnos.length} alumno{grupo.alumnos.length !== 1 ? "s" : ""}
          </span>
          {rotacionActual && (
            <span className="text-xs px-2 py-0.5 rounded bg-success-muted text-success font-medium">
              En {rotacionActual.entorno_nombre}
            </span>
          )}
        </div>
        <button onClick={() => setExpanded(!expanded)}
          className="text-xs text-muted-foreground hover:text-primary transition-colors">
          {expanded ? "Ocultar" : "Ver detalle"}
        </button>
      </div>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Alumnos del grupo */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Integrantes</p>
            {grupo.alumnos.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Sin alumnos asignados.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {grupo.alumnos.map((a) => (
                  <div key={a.id} className="flex items-center gap-1.5 bg-muted rounded-full pl-2 pr-1 py-0.5">
                    <AlumnoLink id={a.id} apellido={a.apellido} nombre={a.nombre} className="text-xs text-foreground" />
                    {puedeGestionar && (
                      <form action={toggleAlumnoGrupo}>
                        <input type="hidden" name="alumno_id" value={a.id} />
                        <input type="hidden" name="grupo_id" value={grupo.id} />
                        <input type="hidden" name="accion" value="quitar" />
                        <button type="submit" className="text-muted-foreground hover:text-danger text-xs leading-none px-0.5 transition-colors">×</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}

            {puedeGestionar && alumnosDisponibles.length > 0 && (
              <form action={toggleAlumnoGrupo} className="flex items-center gap-2 mt-2">
                <input type="hidden" name="grupo_id" value={grupo.id} />
                <input type="hidden" name="accion" value="agregar" />
                <select name="alumno_id"
                  className="rounded border border-border bg-card px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring/30">
                  <option value="">+ Agregar alumno</option>
                  {alumnosDisponibles.map((a) => (
                    <option key={a.id} value={a.id}>{a.apellido}, {a.nombre}</option>
                  ))}
                </select>
                <button type="submit"
                  className="text-xs px-2 py-1 bg-primary text-white rounded hover:bg-primary transition-colors">
                  Agregar
                </button>
              </form>
            )}
          </div>

          {/* Rotaciones */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              Rotaciones programadas
            </p>
            {grupoRotaciones.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Sin rotaciones programadas.</p>
            ) : (
              <div className="space-y-1.5">
                {grupoRotaciones.map((r) => {
                  const activa = r.fecha_inicio <= hoy && r.fecha_fin >= hoy
                  return (
                    <div key={r.id}
                      className={`flex items-center justify-between rounded px-3 py-2 text-xs ${activa ? "bg-success-muted border border-success/30" : "bg-muted"}`}>
                      <div>
                        <span className="font-medium text-foreground">{r.entorno_nombre}</span>
                        <span className="text-muted-foreground ml-2">
                          {fechaLocal(r.fecha_inicio).toLocaleDateString("es-AR")} →{" "}
                          {fechaLocal(r.fecha_fin).toLocaleDateString("es-AR")}
                        </span>
                        {r.observaciones && (
                          <span className="text-muted-foreground ml-2 italic">{r.observaciones}</span>
                        )}
                      </div>
                      {puedeGestionar && (
                        <form action={eliminarRotacion}>
                          <input type="hidden" name="id" value={r.id} />
                          <button type="submit" className="text-muted-foreground hover:text-danger transition-colors ml-2">×</button>
                        </form>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function GruposSection({
  cicloId,
  cursos,
  grupos,
  rotaciones,
  entornos,
  alumnosPorCurso,
  puedeGestionar,
}: Props) {
  if (grupos.length === 0 && !puedeGestionar) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        Sin grupos configurados para este ciclo.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {puedeGestionar && (
        <div className="flex items-center gap-3 justify-end">
          <NuevoGrupoDialog cicloId={cicloId} cursos={cursos} />
          {grupos.length > 0 && (
            <NuevaRotacionDialog cicloId={cicloId} grupos={grupos} entornos={entornos} />
          )}
        </div>
      )}

      {grupos.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center bg-card rounded-lg border border-border">
          Sin grupos todavía. Creá el primer grupo para empezar a organizar las rotaciones.
        </p>
      ) : (
        <div className="space-y-3">
          {grupos.map((g) => (
            <GrupoCard
              key={g.id}
              grupo={g}
              rotaciones={rotaciones}
              alumnosPorCurso={alumnosPorCurso}
              puedeGestionar={puedeGestionar}
            />
          ))}
        </div>
      )}
    </div>
  )
}
