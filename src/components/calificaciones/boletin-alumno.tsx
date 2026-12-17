"use client"

import { conCarga } from "@/lib/navegacion"
import { useRouter } from "next/navigation"
import type { Materia } from "@/lib/queries/academico"
import type { PeriodoEvaluacion, CalificacionBoletinRow } from "@/lib/queries/calificaciones"
import { AlumnoLink } from "@/components/academico/alumno-link"

const NOTA_STYLE = (nota: number | null): string => {
  if (nota == null) return "text-[#c0b8a8]"
  if (nota >= 7) return "text-[#16a34a] font-semibold"
  if (nota >= 5) return "text-[#b45309] font-semibold"
  return "text-[#b91c1c] font-semibold"
}

const NOTA_BG = (nota: number | null): string => {
  if (nota == null) return ""
  if (nota >= 7) return "bg-[#dcfce7]"
  if (nota >= 5) return "bg-[#fef3c7]"
  return "bg-[#fee2e2]"
}

interface Props {
  alumnos: { id: string; nombre: string; apellido: string }[]
  materias: Materia[]
  periodos: PeriodoEvaluacion[]
  calificaciones: CalificacionBoletinRow[]
  alumnoIdActual: string | undefined
  cursoId: string
  semana?: string
}

export function BoletinAlumno({ alumnos, materias, periodos, calificaciones, alumnoIdActual, cursoId }: Props) {
  const router = useRouter()

  const handleAlumnoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams()
    params.set("cursoId", cursoId)
    params.set("tab", "boletin")
    if (e.target.value) params.set("alumnoId", e.target.value)
    conCarga(router).push(`/calificaciones?${params.toString()}`)
  }

  // Build lookup: materiaId__periodoId → nota
  const notaMap = new Map(calificaciones.map((c) => [`${c.materia_id}__${c.periodo_id}`, c.nota]))

  const alumnoActual = alumnos.find((a) => a.id === alumnoIdActual)

  return (
    <div className="space-y-4">
      {/* Student selector */}
      <div className="flex items-center gap-3">
        <label className="text-xs text-[#6b7280] shrink-0">Alumno/a:</label>
        <select
          value={alumnoIdActual ?? ""}
          onChange={handleAlumnoChange}
          className="text-sm rounded-lg border border-[#d4e8d4] bg-white px-3 py-1.5 text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#16803c]/30"
        >
          <option value="">— Seleccionar —</option>
          {alumnos.map((a) => (
            <option key={a.id} value={a.id}>{a.apellido}, {a.nombre}</option>
          ))}
        </select>
      </div>

      {!alumnoActual ? (
        <div className="py-12 text-center bg-white rounded-lg border border-[#d4e8d4]">
          <p className="text-sm text-[#6b7280]">Seleccioná un alumno para ver su boletín.</p>
        </div>
      ) : periodos.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-lg border border-[#d4e8d4]">
          <p className="text-sm text-[#6b7280]">No hay períodos configurados.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-[#dcfce7] flex items-center justify-center text-sm font-semibold text-[#15803d] shrink-0">
              {alumnoActual.nombre[0]}{alumnoActual.apellido[0]}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#111827]"><AlumnoLink id={alumnoActual.id} apellido={alumnoActual.apellido} nombre={alumnoActual.nombre} /></p>
              <p className="text-xs text-[#6b7280]">{materias.length} materia{materias.length !== 1 ? "s" : ""}</p>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#d4e8d4] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f2f7f2]">
                  <th className="text-left text-xs text-[#6b7280] font-medium px-4 py-2.5 border-b border-[#d4e8d4] min-w-[200px]">
                    Materia
                  </th>
                  {periodos.map((p) => (
                    <th key={p.id} className="text-center text-xs text-[#6b7280] font-medium px-3 py-2.5 border-b border-[#d4e8d4] min-w-[80px]">
                      {p.nombre}
                    </th>
                  ))}
                  <th className="text-center text-xs text-[#6b7280] font-medium px-3 py-2.5 border-b border-[#d4e8d4] min-w-[72px]">
                    Promedio
                  </th>
                  <th className="text-center text-xs text-[#6b7280] font-medium px-3 py-2.5 border-b border-[#d4e8d4] min-w-[100px]">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f5f0]">
                {materias.map((m) => {
                  const notas = periodos.map((p) => notaMap.get(`${m.id}__${p.id}`) ?? null)
                  const conNota = notas.filter((n) => n != null) as number[]
                  const promedio = conNota.length > 0
                    ? conNota.reduce((s, n) => s + n, 0) / conNota.length
                    : null
                  const aprobada = promedio != null && promedio >= 7
                  const desaprobada = promedio != null && promedio < 7

                  return (
                    <tr key={m.id} className="hover:bg-[#f2f7f2]">
                      <td className="px-4 py-2.5">
                        <span className="text-xs font-medium text-[#111827]">{m.nombre}</span>
                        {m.codigo && (
                          <span className="text-[10px] font-mono text-[#9ca3af] ml-1.5">{m.codigo}</span>
                        )}
                      </td>
                      {periodos.map((p) => {
                        const nota = notaMap.get(`${m.id}__${p.id}`) ?? null
                        return (
                          <td key={p.id} className="px-3 py-2.5 text-center">
                            {nota != null ? (
                              <span className={`text-sm font-mono px-2 py-0.5 rounded ${NOTA_BG(nota)} ${NOTA_STYLE(nota)}`}>
                                {Number.isInteger(nota) ? nota.toString() : nota.toFixed(2).replace(/\.?0+$/, "")}
                              </span>
                            ) : (
                              <span className="text-xs text-[#c0b8a8]">—</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-3 py-2.5 text-center">
                        {promedio != null ? (
                          <span className={`text-sm font-mono font-semibold px-2 py-0.5 rounded ${NOTA_BG(promedio)} ${NOTA_STYLE(promedio)}`}>
                            {promedio.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#c0b8a8]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {promedio == null ? (
                          <span className="text-xs text-[#9ca3af] italic">Sin notas</span>
                        ) : aprobada ? (
                          <span className="text-[10px] font-semibold bg-[#dcfce7] text-[#16a34a] px-2 py-0.5 rounded">Aprobada</span>
                        ) : desaprobada ? (
                          <span className="text-[10px] font-semibold bg-[#fee2e2] text-[#b91c1c] px-2 py-0.5 rounded">Desaprobada</span>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              {/* Promedio general */}
              {(() => {
                const todasNotas = materias.flatMap((m) =>
                  periodos.map((p) => notaMap.get(`${m.id}__${p.id}`) ?? null).filter((n): n is number => n != null)
                )
                const promGen = todasNotas.length > 0
                  ? todasNotas.reduce((s, n) => s + n, 0) / todasNotas.length
                  : null
                return (
                  <tfoot>
                    <tr className="bg-[#f2f7f2] border-t border-[#d4e8d4]">
                      <td className="px-4 py-2.5 text-xs font-semibold text-[#374151]" colSpan={periodos.length + 1}>
                        Promedio general
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {promGen != null ? (
                          <span className={`text-sm font-mono font-bold px-2 py-0.5 rounded ${NOTA_BG(promGen)} ${NOTA_STYLE(promGen)}`}>
                            {promGen.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#c0b8a8]">—</span>
                        )}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )
              })()}
            </table>
          </div>
        </>
      )}
    </div>
  )
}
