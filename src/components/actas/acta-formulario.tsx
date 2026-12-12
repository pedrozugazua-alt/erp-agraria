"use client"

import { conCarga } from "@/lib/navegacion"
import { useState, useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { crearActa } from "@/lib/actions/actas"
import { ACTAS_TIPOS, type TemplateVars } from "@/lib/actas-templates"
import { Wand2 } from "lucide-react"

interface Option { id: string; label: string; sub?: string }

interface Props {
  ciclo: { id: string; anio: string | number } | null
  escuelaNombre: string
  cursos: Option[]
  alumnos: Option[]
  docentes: Option[]
  /** Precarga (ej. al abrir desde el perfil del alumno): numeración sugerida = siguiente a la última acta */
  inicial?: { alumnoId?: string; cursoId?: string; tipo?: string; libro?: string; folio?: string; numero?: string; docenteId?: string }
}

function todayStr() { return new Date().toISOString().split("T")[0] }
function nowTime() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}
function formatFechaArg(s: string): string {
  if (!s) return ""
  const d = new Date(s + "T12:00:00Z")
  return d.toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })
}

export function ActaFormulario({ ciclo, escuelaNombre, cursos, alumnos, docentes, inicial }: Props) {
  const [result, action, pending] = useActionState(crearActa, null)
  const router = useRouter()

  const [tipoSel, setTipoSel] = useState<string>(inicial?.tipo ?? "")
  const [fecha, setFecha] = useState(todayStr())
  const [hora, setHora] = useState(nowTime())
  const [lugar, setLugar] = useState("")
  const [cursoId, setCursoId] = useState(inicial?.cursoId ?? "")
  const [alumnosSel, setAlumnosSel] = useState<string[]>(inicial?.alumnoId ? [inicial.alumnoId] : [])
  const [docentesSel, setDocentesSel] = useState<string[]>(inicial?.docenteId ? [inicial.docenteId] : [])
  const [cuerpo, setCuerpo] = useState("")
  const [libro, setLibro] = useState(inicial?.libro ?? "")
  const [folio, setFolio] = useState(inicial?.folio ?? "")
  const [foja, setFoja] = useState("")
  const [numero, setNumero] = useState(inicial?.numero ?? "")
  const [horaFin, setHoraFin] = useState("")
  const [participantesTexto, setParticipantesTexto] = useState("")

  // Redirigir al detalle cuando crea con éxito
  useEffect(() => {
    if (result && "id" in result && result.id) {
      conCarga(router).push(`/actas/${result.id}`)
    }
  }, [result, router])

  function aplicarPlantilla(tipoId: string) {
    const tipo = ACTAS_TIPOS.find((t) => t.id === tipoId)
    if (!tipo) return
    const cursoLabel = cursos.find((c) => c.id === cursoId)?.label
    const alumnosLabels = alumnos.filter((a) => alumnosSel.includes(a.id)).map((a) => a.label.split(" · ")[0]).join(", ")
    const docentesLabels = docentes.filter((d) => docentesSel.includes(d.id)).map((d) => d.label).join(", ")
    const vars: TemplateVars = {
      fecha: formatFechaArg(fecha),
      hora,
      escuela: escuelaNombre || undefined,
      alumnos: alumnosLabels || undefined,
      docentes: docentesLabels || undefined,
      curso: cursoLabel,
      lugar: lugar || undefined,
    }
    setCuerpo(tipo.plantilla(vars))
  }

  function toggleAlumno(id: string) {
    setAlumnosSel((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  function toggleDocente(id: string) {
    setDocentesSel((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  const tipoConfig = tipoSel ? ACTAS_TIPOS.find((t) => t.id === tipoSel) : null

  return (
    <form action={action} className="space-y-4 max-w-4xl">
      {ciclo && <input type="hidden" name="ciclo_lectivo_id" value={ciclo.id} />}
      <input type="hidden" name="alumnos_ids" value={JSON.stringify(alumnosSel)} />
      <input type="hidden" name="docentes_ids" value={JSON.stringify(docentesSel)} />

      {/* Paso 1: tipo */}
      <div className="bg-card rounded-xl border border-border p-4">
        <p className="text-xs font-semibold text-foreground uppercase tracking-wide mb-3">1. Tipo de acta</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ACTAS_TIPOS.map((t) => {
            const Icon = t.icon
            const isActive = tipoSel === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTipoSel(t.id)}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition-all ${
                  isActive
                    ? `${t.bg} ${t.border} ring-2 ring-ring/30`
                    : "bg-card border-border hover:border-primary/40"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${t.color}`} />
                <span className="text-xs font-medium text-foreground">{t.label}</span>
              </button>
            )
          })}
        </div>
        <input type="hidden" name="tipo" value={tipoSel} />
      </div>

      {tipoSel && (
        <>
          {/* Paso 2: Numeración + fecha + lugar */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">2. Numeración y fecha</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Libro</label>
                <input name="libro" value={libro} onChange={(e) => setLibro(e.target.value)} placeholder="Ej: 12"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Folio</label>
                <input name="folio" value={folio} onChange={(e) => setFolio(e.target.value)} placeholder="Ej: 45"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Foja</label>
                <input name="foja" value={foja} onChange={(e) => setFoja(e.target.value)}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">N° acta</label>
                <input name="numero" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Ej: 102"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Fecha <span className="text-red-500">*</span></label>
                <input type="date" name="fecha" required value={fecha} onChange={(e) => setFecha(e.target.value)}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Hora inicio</label>
                <input type="time" name="hora_inicio" value={hora} onChange={(e) => setHora(e.target.value)}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Hora fin</label>
                <input type="time" name="hora_fin" value={horaFin} onChange={(e) => setHoraFin(e.target.value)}
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Lugar</label>
                <input name="lugar" value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Dirección de la escuela"
                  className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              </div>
            </div>
          </div>

          {/* Paso 3: Contexto académico */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">3. Contexto (opcional)</p>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Curso</label>
              <select name="curso_id" value={cursoId} onChange={(e) => setCursoId(e.target.value)}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin asignar —</option>
                {cursos.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                Docentes / equipo presente ({docentesSel.length} seleccionado{docentesSel.length !== 1 ? "s" : ""})
              </label>
              <div className="max-h-40 overflow-y-auto bg-card rounded border border-border p-2 space-y-1">
                {docentes.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No hay docentes/personal cargados</p>
                ) : (
                  docentes.map((d) => {
                    const checked = docentesSel.includes(d.id)
                    return (
                      <label key={d.id} className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${checked ? "bg-success-muted" : "hover:bg-card"}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleDocente(d.id)}
                          className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-ring/30" />
                        <span className="text-foreground flex-1">{d.label}</span>
                        {d.sub && <span className="text-[10px] text-muted-foreground capitalize">{d.sub.replace(/_/g, " ")}</span>}
                      </label>
                    )
                  })
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                Alumnos involucrados ({alumnosSel.length} seleccionado{alumnosSel.length !== 1 ? "s" : ""})
              </label>
              <div className="max-h-40 overflow-y-auto bg-card rounded border border-border p-2 space-y-1">
                {alumnos.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No hay alumnos cargados</p>
                ) : (
                  alumnos.map((a) => {
                    const checked = alumnosSel.includes(a.id)
                    return (
                      <label key={a.id} className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${checked ? "bg-success-muted" : "hover:bg-card"}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleAlumno(a.id)}
                          className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-ring/30" />
                        <span className="text-foreground">{a.label}</span>
                      </label>
                    )
                  })
                )}
              </div>
              <p className="text-[10px] text-muted-foreground">Los alumnos marcados van a tener este acta en su timeline automáticamente.</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Otros participantes externos (texto libre)</label>
              <input name="participantes_texto" value={participantesTexto} onChange={(e) => setParticipantesTexto(e.target.value)}
                placeholder="Ej: padre del alumno X, representante ART, médico de la clínica..."
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
              <p className="text-[10px] text-muted-foreground">Personas que no están en el sistema (familia, profesionales externos, etc.)</p>
            </div>
          </div>

          {/* Paso 4: Cuerpo */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-semibold text-foreground uppercase tracking-wide">4. Cuerpo del acta</p>
              <button type="button" onClick={() => aplicarPlantilla(tipoSel)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium ${tipoConfig?.bg} ${tipoConfig?.color} border ${tipoConfig?.border} hover:opacity-90`}>
                <Wand2 className="w-3 h-3" />
                Aplicar plantilla de {tipoConfig?.label.toLowerCase()}
              </button>
            </div>

            <textarea
              name="cuerpo_texto"
              required
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
              rows={20}
              placeholder="Apretá 'Aplicar plantilla' para generar el texto base. Editá libremente lo que necesites."
              className="w-full rounded border border-border bg-card px-3 py-2 text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
              style={{ minHeight: 320 }}
            />
            <p className="text-[10px] text-muted-foreground">La plantilla se rellena con los datos que cargaste arriba. Todos los campos son editables.</p>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          {/* Botón submit */}
          <div className="flex justify-end gap-2 sticky bottom-0 bg-muted py-3 -mx-3 px-3 border-t border-border">
            <button type="submit" disabled={pending || !tipoSel || !cuerpo.trim()}
              className="px-5 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Crear acta"}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
