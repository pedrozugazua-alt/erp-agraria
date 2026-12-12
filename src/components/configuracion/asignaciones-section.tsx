"use client"

import { AsignacionCeldaEditor } from "@/components/configuracion/asignacion-celda-editor"
import type { Materia, Curso, AsignacionDocenteDetalle, Grupo, AlumnoRoster } from "@/lib/queries/academico"
import type { UsuarioConRol } from "@/lib/queries/configuracion"

const CAMPO_LABEL: Record<string, string> = { fct: "FCT", fte: "FTE", pp: "PP" }
const CAMPO_STYLE: Record<string, string> = {
  fct: "bg-info-muted text-info",
  fte: "bg-success-muted text-success",
  pp:  "bg-warning-muted text-warning",
}

interface Props {
  materias: Materia[]
  cursos: Curso[]
  asignaciones: AsignacionDocenteDetalle[]
  grupos: Grupo[]
  roster: Record<string, AlumnoRoster[]>
  docentes: UsuarioConRol[]
  cicloId: string
}

export function AsignacionesSection({ materias, cursos, asignaciones, grupos, roster, docentes, cicloId }: Props) {
  // Varias asignaciones por celda (curso+materia): una por grupo + la del curso completo
  const asignacionMap = new Map<string, AsignacionDocenteDetalle[]>()
  for (const a of asignaciones) {
    const key = `${a.curso_id}__${a.materia_id}`
    const arr = asignacionMap.get(key) ?? []
    arr.push(a)
    asignacionMap.set(key, arr)
  }

  // Grupos por celda (curso+materia)
  const gruposPorCelda = new Map<string, Grupo[]>()
  for (const g of grupos) {
    if (!g.materia_id) continue
    const key = `${g.curso_id}__${g.materia_id}`
    const arr = gruposPorCelda.get(key) ?? []
    arr.push(g)
    gruposPorCelda.set(key, arr)
  }

  const docentesOpt = docentes.map((d) => ({ id: d.id, nombre: d.nombre, apellido: d.apellido }))

  const cursosPorAnio = cursos.reduce<Record<number, Curso[]>>((acc, c) => {
    if (!acc[c.anio_cursada]) acc[c.anio_cursada] = []
    acc[c.anio_cursada].push(c)
    return acc
  }, {})

  // Una materia aparece en cada uno de sus años (puede estar en 1° y 2°)
  const materiasPorAnio: Record<string, Materia[]> = {}
  for (const m of materias) {
    const keys = m.anios.length ? m.anios.map(String) : ["sin-anio"]
    for (const key of keys) {
      if (!materiasPorAnio[key]) materiasPorAnio[key] = []
      materiasPorAnio[key].push(m)
    }
  }

  const anios = Object.keys(materiasPorAnio).sort((a, b) => {
    if (a === "sin-anio") return 1
    if (b === "sin-anio") return -1
    return Number(a) - Number(b)
  })

  if (docentes.length === 0) {
    return (
      <div className="py-10 text-center bg-card rounded-lg border border-border">
        <p className="text-sm text-muted-foreground">No hay docentes registrados.</p>
        <p className="text-xs text-muted-foreground mt-1">
          Asigná el rol "Docente" a usuarios en la pestaña Usuarios y roles.
        </p>
      </div>
    )
  }

  if (materias.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-10 text-center bg-card rounded-lg border border-border">
        No hay materias registradas.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        Tocá una celda para asignar el docente, dividir en grupos y cargar días y horarios.
      </p>
      {anios.map((anio) => {
        const mats = materiasPorAnio[anio]
        const cursosDeAnio = anio === "sin-anio" ? [] : (cursosPorAnio[Number(anio)] ?? [])

        return (
          <div key={anio}>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              {anio === "sin-anio" ? "Sin año asignado" : `${anio}° año`}
            </h4>
            {cursosDeAnio.length === 0 ? (
              <p className="text-xs text-muted-foreground italic px-1">Sin cursos en este año para el ciclo activo</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-background">
                      <th className="text-left text-xs text-muted-foreground font-medium px-4 py-2 border-b border-border">
                        Materia
                      </th>
                      {cursosDeAnio.map((c) => (
                        <th key={c.id} className="text-center text-xs text-muted-foreground font-medium px-3 py-2 border-b border-border min-w-[150px]">
                          {c.anio_cursada}° {c.division}
                          {c.turno && (
                            <span className="text-muted-foreground font-normal ml-1 capitalize">({c.turno})</span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mats.map((m) => (
                      <tr key={m.id} className="hover:bg-background">
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            {m.campo && CAMPO_LABEL[m.campo] && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${CAMPO_STYLE[m.campo] ?? "bg-muted text-muted-foreground"}`}>
                                {CAMPO_LABEL[m.campo]}
                              </span>
                            )}
                            <span className="text-xs font-medium text-foreground">{m.nombre}</span>
                          </div>
                          {m.codigo && (
                            <span className="text-[10px] font-mono text-muted-foreground ml-0">{m.codigo}</span>
                          )}
                        </td>
                        {cursosDeAnio.map((c) => (
                          <td key={c.id} className="px-3 py-2 align-top">
                            <AsignacionCeldaEditor
                              cicloId={cicloId}
                              curso={c}
                              materia={m}
                              asignaciones={asignacionMap.get(`${c.id}__${m.id}`) ?? []}
                              grupos={gruposPorCelda.get(`${c.id}__${m.id}`) ?? []}
                              roster={roster[c.id] ?? []}
                              docentes={docentesOpt}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
