"use client"

import { conCarga } from "@/lib/navegacion"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Printer, Trash2, User } from "lucide-react"
import { eliminarActa } from "@/lib/actions/actas"
import { getActaTipoConfig } from "@/lib/actas-templates"
import type { ActaListItem } from "@/lib/queries/actas"

interface Props {
  acta: ActaListItem
  escuelaNombre: string
  alumnosResueltos: { id: string; nombre: string; apellido: string; dni: string | null }[]
  docentesResueltos: { user_id: string; rol: string; nombre: string; apellido: string }[]
  puedeBorrar: boolean
}

const ROL_LABEL: Record<string, string> = {
  directora: "Directora",
  jefe_area: "Jefe de área",
  maestro_seccion: "Maestro de sección",
  docente: "Docente",
  preceptora: "Preceptor/a",
  administrativo: "Secretario/a",
}

export function ActaVistaImprimible({ acta, escuelaNombre, alumnosResueltos, docentesResueltos, puedeBorrar }: Props) {
  const cfg = getActaTipoConfig(acta.tipo)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [delPending, startDel] = useTransition()
  const router = useRouter()

  function handlePrint() {
    window.print()
  }

  function handleDelete() {
    const fd = new FormData()
    fd.set("acta_id", acta.id)
    startDel(async () => {
      await eliminarActa(fd)
      conCarga(router).push("/actas")
    })
  }

  const curso = acta.cursos as { anio_cursada: number; division: string } | null
  const materia = acta.materias as { nombre: string } | null
  const entorno = acta.entornos as { nombre: string } | null

  return (
    <>
      {/* Action toolbar (oculto al imprimir) */}
      <div className="flex items-center justify-between flex-wrap gap-2 print:hidden">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded ${cfg.bg} ${cfg.color}`}>
            {cfg.label}
          </span>
          <span className="text-[10px] font-mono text-[#9ca3af]">
            creada el {new Date(acta.created_at).toLocaleDateString("es-AR")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d4e8d4] text-[#374151] rounded-lg hover:bg-white transition-colors">
            <Printer className="w-3.5 h-3.5" />
            Imprimir / PDF
          </button>
          {puedeBorrar && (
            confirmDelete ? (
              <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                <span className="text-[11px] text-red-700">¿Eliminar?</span>
                <button onClick={handleDelete} disabled={delPending}
                  className="text-[11px] font-semibold text-red-700 hover:text-red-900 disabled:opacity-50 ml-1">
                  {delPending ? "…" : "Sí"}
                </button>
                <button onClick={() => setConfirmDelete(false)} className="text-[11px] text-[#6b7280] hover:text-[#111827] ml-0.5">No</button>
              </span>
            ) : (
              <button onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d4e8d4] text-[#374151] rounded-lg hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
            )
          )}
        </div>
      </div>

      {/* Documento imprimible */}
      <div className="bg-white border border-[#d4e8d4] rounded-xl print:border-0 print:rounded-none">
        <div className="px-6 sm:px-10 py-8 sm:py-12 max-w-4xl mx-auto">
          {/* Encabezado institucional */}
          <div className="border-b-2 border-[#111827] pb-4 mb-6">
            <h1 className="text-base sm:text-lg font-serif font-bold text-[#111827] uppercase tracking-wide text-center">
              {escuelaNombre}
            </h1>
            <p className="text-xs text-[#6b7280] text-center mt-1 uppercase tracking-wider">
              {cfg.label}
            </p>
          </div>

          {/* Metadatos del acta */}
          <table className="w-full text-xs mb-6">
            <tbody>
              <tr>
                {acta.libro && <td className="py-1 pr-3"><span className="text-[#6b7280]">Libro:</span> <span className="font-mono font-semibold">{acta.libro}</span></td>}
                {acta.folio && <td className="py-1 pr-3"><span className="text-[#6b7280]">Folio:</span> <span className="font-mono font-semibold">{acta.folio}</span></td>}
                {acta.foja && <td className="py-1 pr-3"><span className="text-[#6b7280]">Foja:</span> <span className="font-mono font-semibold">{acta.foja}</span></td>}
                {acta.numero && <td className="py-1"><span className="text-[#6b7280]">N°:</span> <span className="font-mono font-semibold">{acta.numero}</span></td>}
              </tr>
              <tr>
                <td colSpan={4} className="py-1">
                  <span className="text-[#6b7280]">Fecha:</span> <span className="font-medium">{new Date(acta.fecha + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</span>
                  {acta.hora_inicio && <> · <span className="text-[#6b7280]">Hora inicio:</span> <span className="font-mono">{acta.hora_inicio.slice(0, 5)}</span></>}
                  {acta.hora_fin && <> · <span className="text-[#6b7280]">Hora fin:</span> <span className="font-mono">{acta.hora_fin.slice(0, 5)}</span></>}
                </td>
              </tr>
              {acta.lugar && (
                <tr>
                  <td colSpan={4} className="py-1"><span className="text-[#6b7280]">Lugar:</span> {acta.lugar}</td>
                </tr>
              )}
              {curso && (
                <tr>
                  <td colSpan={4} className="py-1"><span className="text-[#6b7280]">Curso:</span> {curso.anio_cursada}° año División {curso.division}</td>
                </tr>
              )}
              {materia && (
                <tr>
                  <td colSpan={4} className="py-1"><span className="text-[#6b7280]">Materia:</span> {materia.nombre}</td>
                </tr>
              )}
              {entorno && (
                <tr>
                  <td colSpan={4} className="py-1"><span className="text-[#6b7280]">Entorno formativo:</span> {entorno.nombre}</td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Cuerpo */}
          <div className="prose prose-sm max-w-none">
            <div className="font-serif whitespace-pre-wrap text-sm leading-relaxed text-[#111827]">
              {acta.cuerpo_texto}
            </div>
          </div>

          {/* Docentes / equipo presente */}
          {docentesResueltos.length > 0 && (
            <div className="mt-6 pt-4 border-t border-[#e5e7eb]">
              <p className="text-xs uppercase tracking-wide text-[#6b7280] mb-2">Docentes / equipo presente</p>
              <div className="space-y-1">
                {docentesResueltos.map((d) => (
                  <div key={d.user_id} className="text-sm text-[#374151]">
                    · {d.apellido}, {d.nombre} <span className="text-[#9ca3af] text-xs">({ROL_LABEL[d.rol] ?? d.rol})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Alumnos involucrados */}
          {alumnosResueltos.length > 0 && (
            <div className="mt-6 pt-4 border-t border-[#e5e7eb]">
              <p className="text-xs uppercase tracking-wide text-[#6b7280] mb-2">Alumnos involucrados</p>
              <div className="space-y-1">
                {alumnosResueltos.map((a) => (
                  <Link key={a.id} href={`/alumnos/${a.id}`}
                    className="inline-flex items-center gap-1.5 mr-3 text-xs text-[#16803c] hover:underline print:text-[#111827] print:no-underline">
                    <User className="w-3 h-3 print:hidden" />
                    {a.apellido}, {a.nombre}
                    {a.dni && <span className="font-mono text-[#9ca3af]">· DNI {a.dni}</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Participantes texto */}
          {acta.participantes_texto && (
            <div className="mt-4">
              <p className="text-xs uppercase tracking-wide text-[#6b7280] mb-1">Otros participantes</p>
              <p className="text-sm text-[#374151]">{acta.participantes_texto}</p>
            </div>
          )}

          {/* Firmas */}
          <div className="mt-12 pt-6 border-t-2 border-[#111827]">
            <p className="text-xs uppercase tracking-wide text-[#6b7280] mb-6 text-center">Firmas</p>
            <div className="grid grid-cols-2 gap-12">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="text-center pt-8 border-t border-[#9ca3af]">
                  <p className="text-[10px] text-[#6b7280]">Aclaración · Cargo · DNI</p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <p className="text-[9px] text-[#9ca3af] text-center mt-8 italic">
            Acta generada digitalmente {acta.creador && <>por {(acta.creador as { apellido: string; nombre: string }).apellido}, {(acta.creador as { apellido: string; nombre: string }).nombre}</>} el {new Date(acta.created_at).toLocaleString("es-AR")}.
          </p>
        </div>
      </div>

      <style>{`
        @media print {
          body { background: white !important; }
          aside, header, nav, .print\\:hidden { display: none !important; }
          @page { margin: 1.5cm; }
        }
      `}</style>
    </>
  )
}
