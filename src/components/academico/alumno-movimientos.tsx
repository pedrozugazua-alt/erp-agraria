"use client"

import { conCarga } from "@/lib/navegacion"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { LogOut, UserCheck, Trash2, ArrowRightLeft } from "lucide-react"
import { darDeBajaAlumno, reactivarAlumno, eliminarAlumno, cambiarCursoAlumno } from "@/lib/actions/alumno-movimientos"

const MOTIVOS = [
  { id: "pase", label: "Pase a otra escuela" },
  { id: "cambio_escuela", label: "Cambio de escuela" },
  { id: "abandono", label: "Abandono" },
  { id: "egreso", label: "Egreso" },
]

const INPUT = "w-full text-sm rounded-lg border border-border bg-card px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"

export function AlumnoMovimientos({
  alumnoId,
  estado,
  puedeEliminar,
  cursos = [],
  cursoActualId = null,
}: {
  alumnoId: string
  estado: string
  puedeEliminar: boolean
  /** Cursos del ciclo activo, para cambiarlo de división / curso. */
  cursos?: { id: string; label: string }[]
  cursoActualId?: string | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [modo, setModo] = useState<"none" | "baja" | "alta" | "curso">("none")
  const [cursoDestino, setCursoDestino] = useState("")
  const esActivo = estado === "activo"

  // baja form state
  const [motivo, setMotivo] = useState("pase")
  const [escuela, setEscuela] = useState("")
  const [fecha, setFecha] = useState("")
  const [obs, setObs] = useState("")

  function run(fn: () => Promise<{ error?: string } | null>, ok: string, after?: () => void) {
    startTransition(async () => {
      const res = await fn()
      if (res?.error) { toast.error(res.error); return }
      toast.success(ok)
      setModo("none"); setEscuela(""); setFecha(""); setObs("")
      if (after) after(); else router.refresh()
    })
  }

  return (
    <div className="bg-card rounded-lg border border-border p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground inline-flex items-center gap-1.5">
          <ArrowRightLeft className="w-4 h-4 text-primary" /> Estado y movimientos
        </h3>
        <span className={`text-label px-2 py-0.5 rounded-full font-semibold capitalize ${esActivo ? "bg-success-muted text-success" : "bg-danger-muted text-danger"}`}>
          {estado}
        </span>
      </div>

      {/* Botonera */}
      {modo === "none" && (
        <div className="flex flex-wrap gap-2">
          {esActivo ? (
            <button onClick={() => setModo("baja")} className="inline-flex items-center gap-1.5 text-sm font-medium border border-danger/30 text-danger hover:bg-danger-muted px-3 py-1.5 rounded-lg">
              <LogOut className="w-4 h-4" /> Dar de baja / Pase
            </button>
          ) : (
            <button onClick={() => setModo("alta")} className="inline-flex items-center gap-1.5 text-sm font-medium bg-primary hover:bg-primary text-white px-3 py-1.5 rounded-lg">
              <UserCheck className="w-4 h-4" /> Reactivar / Alta
            </button>
          )}
          {esActivo && cursos.length > 0 && (
            <button onClick={() => setModo("curso")} className="inline-flex items-center gap-1.5 text-sm font-medium border border-border text-foreground hover:bg-muted px-3 py-1.5 rounded-lg">
              <ArrowRightLeft className="w-4 h-4" /> Cambiar de curso / división
            </button>
          )}
          {puedeEliminar && (
            <button
              onClick={() => {
                if (confirm("¿ELIMINAR definitivamente al alumno y todos sus datos (notas, asistencia, eventos, inscripción)?\n\nEs para cargas de prueba o duplicados. Si el alumno se fue, usá «Dar de baja / Pase».\n\nNo se puede deshacer.")) {
                  run(() => eliminarAlumno(alumnoId), "Alumno eliminado", () => conCarga(router).push("/alumnos"))
                }
              }}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-red-600 px-3 py-1.5 rounded-lg ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> Eliminar
            </button>
          )}
        </div>
      )}

      {/* Cambio de curso / división */}
      {modo === "curso" && (
        <div className="space-y-2 border-t border-border pt-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Pasa a</span>
            <select value={cursoDestino} onChange={(e) => setCursoDestino(e.target.value)} className={INPUT}>
              <option value="">Elegí el curso…</option>
              {cursos.filter((c) => c.id !== cursoActualId).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <p className="text-xs text-muted-foreground">Si es otra división del mismo año, se lleva sus notas, valoraciones, intensificaciones y asistencia. Queda anotado en la trayectoria.</p>
          <div className="flex gap-2">
            <button disabled={!cursoDestino || isPending} onClick={() => run(() => cambiarCursoAlumno({ alumnoId, cursoDestinoId: cursoDestino }), "Cambiado de curso", () => { setCursoDestino(""); router.refresh() })}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">Cambiar</button>
            <button onClick={() => setModo("none")} className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted">Cancelar</button>
          </div>
        </div>
      )}

      {/* Form baja */}
      {modo === "baja" && (
        <div className="space-y-2 border-t border-border pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Motivo</span>
              <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={INPUT}>
                {MOTIVOS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Fecha</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={INPUT} />
            </label>
            {(motivo === "pase" || motivo === "cambio_escuela") && (
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">Institución destino</span>
                <input value={escuela} onChange={(e) => setEscuela(e.target.value)} placeholder="Nombre de la escuela…" className={INPUT} />
              </label>
            )}
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted-foreground">Observaciones</span>
              <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional…" className={INPUT} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModo("none")} className="text-sm px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted">Cancelar</button>
            <button
              disabled={isPending}
              onClick={() => run(() => darDeBajaAlumno({ alumnoId, motivo, escuelaDestino: escuela || null, fecha: fecha || null, observaciones: obs || null }), "Alumno dado de baja")}
              className="text-sm font-medium bg-[#b91c1c] hover:bg-[#991b1b] text-white px-4 py-1.5 rounded-lg disabled:opacity-50"
            >
              {isPending ? "Guardando…" : "Confirmar baja"}
            </button>
          </div>
        </div>
      )}

      {/* Form alta */}
      {modo === "alta" && (
        <div className="space-y-2 border-t border-border pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Fecha de ingreso</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={INPUT} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Escuela de origen</span>
              <input value={escuela} onChange={(e) => setEscuela(e.target.value)} placeholder="Opcional…" className={INPUT} />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted-foreground">Observaciones (equivalencias, materias pendientes…)</span>
              <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional…" className={INPUT} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModo("none")} className="text-sm px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted">Cancelar</button>
            <button
              disabled={isPending}
              onClick={() => run(() => reactivarAlumno({ alumnoId, fecha: fecha || null, escuelaOrigen: escuela || null, observaciones: obs || null }), "Alumno reactivado")}
              className="text-sm font-medium bg-primary hover:bg-primary text-white px-4 py-1.5 rounded-lg disabled:opacity-50"
            >
              {isPending ? "Guardando…" : "Confirmar alta"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
