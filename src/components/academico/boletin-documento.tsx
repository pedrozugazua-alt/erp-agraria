import { VALORACIONES, INSTANCIAS_AVANCE, valoracionConfig } from "@/lib/notas-avance-config"
import type { BoletinData } from "@/lib/queries/boletin"

const CAMPO_LABEL: Record<string, string> = { fct: "FCT", fte: "FTE", pp: "PP" }
const ESTADO_LABEL: Record<string, string> = {
  recursada: "Recursa", previa: "Previa", pendiente: "Adeuda",
  desaprobada: "Desaprobada", libre: "Libre", equivalencia: "Equivalencia",
}
const RESULTADO_LABEL: Record<string, string> = {
  aprobada: "Aprobada", aprobado: "Aprobada", pendiente: "Pendiente",
  desaprobada: "Desaprobada", no_aprobada: "No aprobada", en_proceso: "En proceso",
}

interface Props {
  boletin: BoletinData
  escuelaNombre: string
  hoy: string
}

/** Documento imprimible de un boletín. Presentacional (sin hooks), reutilizado
 *  por el boletín individual y por la impresión por curso (bulk). */
export function BoletinDocumento({ boletin, escuelaNombre, hoy }: Props) {
  return (
    <div className="max-w-[800px] mx-auto bg-white border border-[#e8e4dc] print:border-0 rounded-xl print:rounded-none overflow-hidden">
      {/* Cabecera */}
      <div className="flex items-start justify-between px-8 pt-8 pb-5 border-b-2 border-[#16803c]">
        <div>
          <h1 className="text-xl font-bold text-[#111827]">{escuelaNombre}</h1>
          <p className="text-xs text-[#6b7280] mt-0.5">Informe de Trayectoria Educativa · Notas de Avance</p>
        </div>
        <div className="text-right">
          {boletin.ciclo_anio && <p className="text-lg font-bold text-[#16803c]">Ciclo {boletin.ciclo_anio}</p>}
          <p className="text-xs text-[#6b7280] mt-1">Emitido: {hoy}</p>
        </div>
      </div>

      {/* Datos del alumno */}
      <div className="grid grid-cols-2 gap-6 px-8 py-5 text-sm">
        <div>
          <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1">Estudiante</p>
          <p className="text-[#111827] font-medium text-base">{boletin.alumno.apellido}, {boletin.alumno.nombre}</p>
          {boletin.alumno.dni && <p className="text-xs text-[#6b7280]">DNI {boletin.alumno.dni}</p>}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1">Curso</p>
          <p className="text-[#111827] font-medium">{boletin.curso_label}</p>
          {boletin.alumno.legajo && <p className="text-xs text-[#6b7280]">Legajo {boletin.alumno.legajo}</p>}
        </div>
      </div>

      {/* Materias */}
      <div className="px-8">
        {boletin.materias.length === 0 ? (
          <p className="text-sm text-[#6b7280] py-8 text-center">No hay notas de avance cargadas para este alumno.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e8e4dc] text-[10px] text-[#9ca3af] uppercase tracking-wide">
                <th className="text-left font-semibold py-2">Materia</th>
                {INSTANCIAS_AVANCE.map((ins) => (
                  <th key={ins.id} className="text-center font-semibold py-2 w-28">{ins.label}</th>
                ))}
                <th className="text-left font-semibold py-2 w-24">Estado</th>
              </tr>
            </thead>
            <tbody>
              {boletin.materias.map((m) => (
                <tr key={m.materia_id} className="border-b border-[#f3f0ea] align-top">
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-1.5">
                      {m.campo && CAMPO_LABEL[m.campo] && (
                        <span className="text-[9px] px-1 py-0.5 rounded bg-[#f0f5f0] text-[#6b7280] font-semibold shrink-0">
                          {CAMPO_LABEL[m.campo]}
                        </span>
                      )}
                      <span className="text-[#111827] font-medium">{m.nombre}</span>
                    </div>
                    {m.observaciones && (
                      <p className="text-[11px] text-[#9ca3af] mt-0.5 leading-snug">{m.observaciones}</p>
                    )}
                  </td>
                  {INSTANCIAS_AVANCE.map((ins) => {
                    const cfg = valoracionConfig(m.avances[ins.id] ?? null)
                    return (
                      <td key={ins.id} className="py-2.5 text-center">
                        {cfg ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#374151]">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cfg.dot }} />
                            {cfg.short}
                          </span>
                        ) : (
                          <span className="text-[#d1d5db]">—</span>
                        )}
                      </td>
                    )
                  })}
                  <td className="py-2.5">
                    {m.estado && ESTADO_LABEL[m.estado] ? (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#fef2f2] text-[#b91c1c] font-medium">
                        {ESTADO_LABEL[m.estado]}
                      </span>
                    ) : (
                      <span className="text-[#d1d5db] text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Intensificaciones */}
      {boletin.intensificaciones.length > 0 && (
        <div className="px-8 py-5">
          <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-2">Intensificación</p>
          <table className="w-full text-sm">
            <tbody>
              {boletin.intensificaciones.map((i, idx) => (
                <tr key={idx} className="border-b border-[#f3f0ea]">
                  <td className="py-1.5 text-[#111827]">{i.materia_nombre}</td>
                  <td className="py-1.5 text-[#6b7280] text-xs">{i.instancia}</td>
                  <td className="py-1.5 text-right text-[#374151]">
                    {RESULTADO_LABEL[i.resultado] ?? i.resultado}
                    {i.nota != null && <span className="font-medium"> · {i.nota}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Referencias */}
      <div className="px-8 py-4 border-t border-[#f0ece4]">
        <p className="text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wide mb-1.5">Referencias</p>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {VALORACIONES.map((v) => (
            <span key={v.id} className="inline-flex items-center gap-1.5 text-[11px] text-[#6b7280]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: v.dot }} />
              {v.label}
            </span>
          ))}
        </div>
      </div>

      {/* Firmas */}
      <div className="grid grid-cols-2 gap-12 px-8 pt-12 pb-8 print:pt-16">
        <div className="text-center">
          <div className="border-t border-[#9ca3af] pt-1.5 text-xs text-[#6b7280]">Firma del responsable</div>
        </div>
        <div className="text-center">
          <div className="border-t border-[#9ca3af] pt-1.5 text-xs text-[#6b7280]">Firma y sello dirección</div>
        </div>
      </div>
    </div>
  )
}
