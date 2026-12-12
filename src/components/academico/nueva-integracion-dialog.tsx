"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Plus, ChevronRight, ChevronLeft, X } from "lucide-react"
import { crearIntegracion, editarIntegracion } from "@/lib/actions/academico"
import { AlumnoSelector } from "./alumno-selector"
import type { AlumnoConCurso, Materia, IntegracionCurricular } from "@/lib/queries/academico"

interface Props {
  cicloId?: string
  entornos: { id: string; nombre: string }[]
  materias: Materia[]
  alumnos: AlumnoConCurso[]
  integracion?: IntegracionCurricular
  trigger?: React.ReactElement
}

type Step = 1 | 2 | 3

export function NuevaIntegracionDialog({ cicloId, entornos, materias, alumnos, integracion, trigger }: Props) {
  const isEdit = !!integracion
  const router = useRouter()

  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>(1)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Campos controlados — sin <form> para evitar conflictos con Radix Dialog
  const [titulo, setTitulo] = useState(integracion?.titulo ?? "")
  const [descripcion, setDescripcion] = useState(integracion?.descripcion ?? "")
  const [entornoId, setEntornoId] = useState(integracion?.entorno_id ?? "")
  const [fechaInicio, setFechaInicio] = useState(integracion?.fecha_inicio ?? "")
  const [fechaFin, setFechaFin] = useState(integracion?.fecha_fin ?? "")
  const [selectedMaterias, setSelectedMaterias] = useState<string[]>(
    () => (integracion?.integracion_materias ?? []).map((m) => m.materias?.id).filter(Boolean) as string[]
  )
  const [selectedAlumnos, setSelectedAlumnos] = useState<string[]>(
    () => (integracion?.integracion_alumnos ?? []).map((a) => a.alumno_id)
  )

  function reset() {
    setStep(1)
    setError(null)
    if (!isEdit) {
      setTitulo(""); setDescripcion(""); setEntornoId("")
      setFechaInicio(""); setFechaFin("")
      setSelectedMaterias([]); setSelectedAlumnos([])
    }
  }

  function handleClose(v: boolean) {
    setOpen(v)
    if (!v) reset()
  }

  function avanzar() {
    if (step === 1 && !titulo.trim()) { setError("El título es obligatorio"); return }
    setError(null)
    setStep((s) => (s + 1) as Step)
  }

  function handleSubmit() {
    const fd = new FormData()
    if (isEdit) fd.set("integracion_id", integracion!.id)
    if (cicloId) fd.set("ciclo_lectivo_id", cicloId)
    fd.set("titulo", titulo.trim())
    fd.set("descripcion", descripcion)
    fd.set("entorno_id", entornoId)
    fd.set("fecha_inicio", fechaInicio)
    fd.set("fecha_fin", fechaFin)
    fd.set("materia_ids", JSON.stringify(selectedMaterias))
    fd.set("alumno_ids", JSON.stringify(selectedAlumnos))

    startTransition(async () => {
      const result = isEdit
        ? await editarIntegracion(null, fd)
        : await crearIntegracion(null, fd)
      if (result?.error) {
        setError(result.error)
      } else {
        setOpen(false)
        reset()
        router.refresh()
      }
    })
  }

  const materiasSeleccionadas = materias.filter((m) => selectedMaterias.includes(m.id))

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger render={
        trigger ?? <Button className="bg-primary hover:bg-primary text-white gap-2"><Plus className="w-4 h-4" /> Nueva integración</Button>
      } />
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {isEdit ? "Editar integración" : "Integración curricular"}
            <span className="text-xs text-muted-foreground font-normal ml-2">Paso {step} de 3</span>
          </DialogTitle>
        </DialogHeader>

        {/* Progreso */}
        <div className="flex gap-1 mb-2">
          {([1, 2, 3] as Step[]).map((s) => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? "bg-primary" : "bg-border"}`} />
          ))}
        </div>

        {/* ── Paso 1: datos básicos ── */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Describí la integración curricular.</p>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Título *</Label>
              <Input value={titulo} onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Matemática aplicada a Ganadería de Carne" className="border-border" />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Descripción</Label>
              <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)}
                rows={3} className="border-border resize-none"
                placeholder="Objetivos, metodología, articulación curricular..." />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Entorno formativo</Label>
              <select value={entornoId} onChange={(e) => setEntornoId(e.target.value)}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
                <option value="">— Sin entorno específico —</option>
                {entornos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Fecha inicio</Label>
                <Input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="border-border" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Fecha fin</Label>
                <Input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="border-border" />
              </div>
            </div>
          </div>
        )}

        {/* ── Paso 2: materias ── */}
        {step === 2 && (
          <div className="space-y-4">
            {titulo && <p className="text-xs font-medium text-primary bg-success-muted border border-border rounded px-3 py-1.5 truncate">{titulo}</p>}
            <p className="text-sm text-muted-foreground">Seleccioná los espacios curriculares que participan.</p>

            {materiasSeleccionadas.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {materiasSeleccionadas.map((m) => (
                  <Badge key={m.id} className="bg-success-muted text-success border-0 text-xs gap-1 pr-1">
                    {m.nombre}
                    <button type="button" onClick={() => setSelectedMaterias((p) => p.filter((x) => x !== m.id))}>
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {materias.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No hay materias cargadas.</p>
            ) : (
              <div className="border border-border rounded-lg overflow-y-auto bg-card" style={{ maxHeight: "300px" }}>
                {Array.from(new Set(materias.map((m) => m.anio ?? 0))).sort().map((anio) => {
                  const grupo = materias.filter((m) => (m.anio ?? 0) === anio)
                  return (
                    <div key={anio}>
                      <div className="px-3 py-1.5 bg-background border-b border-border">
                        <span className="text-xs font-semibold text-primary">
                          {anio === 0 ? "Sin año" : `${anio}° año`}
                        </span>
                      </div>
                      {grupo.map((m) => (
                        <button key={m.id} type="button"
                          onClick={() => setSelectedMaterias((p) => p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id])}
                          className={`w-full flex items-center gap-2 px-4 py-2.5 text-left border-b border-border last:border-0 transition-colors ${selectedMaterias.includes(m.id) ? "bg-success-muted" : "hover:bg-background"}`}
                        >
                          <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${selectedMaterias.includes(m.id) ? "bg-primary border-primary" : "border-[#c0b8ac]"}`}>
                            {selectedMaterias.includes(m.id) && (
                              <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                                <path d="M1 4L3 6L7 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm text-foreground">{m.nombre}</span>
                          {m.codigo && <span className="text-label text-muted-foreground font-mono ml-auto">{m.codigo}</span>}
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">{selectedMaterias.length} materia{selectedMaterias.length !== 1 ? "s" : ""} seleccionada{selectedMaterias.length !== 1 ? "s" : ""}</p>
          </div>
        )}

        {/* ── Paso 3: alumnos ── */}
        {step === 3 && (
          <div className="space-y-4">
            {titulo && <p className="text-xs font-medium text-primary bg-success-muted border border-border rounded px-3 py-1.5 truncate">{titulo}</p>}
            <p className="text-sm text-muted-foreground">
              Seleccioná por curso completo, división o alumnos individuales.
            </p>
            <AlumnoSelector alumnos={alumnos} selected={selectedAlumnos} onChange={setSelectedAlumnos} maxHeight="320px" />
            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error}</p>}
          </div>
        )}

        {/* Navegación */}
        <div className="flex justify-between mt-6 pt-4 border-t border-border">
          <Button type="button" variant="outline" className="border-border gap-1"
            onClick={() => step === 1 ? setOpen(false) : setStep((s) => (s - 1) as Step)}>
            {step === 1 ? "Cancelar" : <><ChevronLeft className="w-4 h-4" /> Atrás</>}
          </Button>

          {step < 3 ? (
            <Button type="button" onClick={avanzar} className="bg-primary hover:bg-primary text-white gap-1">
              Siguiente <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button type="button" disabled={isPending} onClick={handleSubmit}
              className="bg-primary hover:bg-primary text-white">
              {isPending ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear integración"}
            </Button>
          )}
        </div>

        {step === 1 && error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200 mt-2">{error}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}
