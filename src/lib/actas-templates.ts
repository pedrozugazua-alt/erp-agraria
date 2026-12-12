import { Users, FileText, AlertTriangle, ShieldAlert, BookOpen, MessageCircle, ClipboardList, Star, type LucideIcon } from "lucide-react"

export interface ActaTipoConfig {
  id: string
  label: string
  icon: LucideIcon
  color: string
  bg: string
  border: string
  plantilla: (vars: TemplateVars) => string
}

export interface TemplateVars {
  fecha: string       // dd/mm/aaaa
  hora: string        // HH:MM
  escuela?: string
  alumnos?: string
  docentes?: string
  curso?: string
  materia?: string
  entorno?: string
  lugar?: string
}

function lineaInicial(vars: TemplateVars, descripcion: string): string {
  const lugar = vars.lugar ?? "[lugar]"
  const escuela = vars.escuela ?? "esta institución"
  return `En ${lugar}, ${escuela}, siendo las ${vars.hora || "[hh:mm]"} horas del día ${vars.fecha}, se procede a labrar la presente acta ${descripcion}.`
}

export const ACTAS_TIPOS: ActaTipoConfig[] = [
  {
    id: "reunion_familia",
    label: "Reunión con familia",
    icon: Users,
    color: "text-[#0369a1]",
    bg: "bg-[#dbeafe]",
    border: "border-[#93c5fd]",
    plantilla: (v) =>
`${lineaInicial(v, "de reunión con la familia")}

Participantes:
${v.docentes ? `· Docentes/equipo institucional: ${v.docentes}` : "· Docentes/equipo institucional: [completar]"}
${v.alumnos ? `· Alumno/a: ${v.alumnos}` : "· Alumno/a: [completar]"}
· Familia/tutor presente: [completar nombre y vínculo]

Motivo de la reunión:
[Indicar motivo de la convocatoria — situación pedagógica, conductual, de asistencia, salud, etc.]

Temas tratados:
1.
2.
3.

Acuerdos / compromisos:
· Por parte de la familia:
· Por parte del alumno/a:
· Por parte de la institución:

Próximos pasos / próxima reunión:
[fecha tentativa o acción de seguimiento]

No siendo para más, se da por finalizada la reunión y se firma de conformidad.`
  },
  {
    id: "accidente",
    label: "Accidente",
    icon: AlertTriangle,
    color: "text-[#dc2626]",
    bg: "bg-[#fee2e2]",
    border: "border-[#fca5a5]",
    plantilla: (v) =>
`${lineaInicial(v, "para dejar constancia de un accidente escolar")}

Datos del accidente:
· Alumno/a involucrado/a: ${v.alumnos ?? "[completar]"}
· Curso: ${v.curso ?? "[completar]"}
· Lugar exacto del hecho: ${v.lugar ?? "[completar]"}
· Hora aproximada: ${v.hora || "[hh:mm]"}
${v.entorno ? `· Entorno formativo: ${v.entorno}` : ""}

Descripción del hecho:
[Detallar qué estaba haciendo el alumno/a, cómo sucedió, presentes y testigos]

Lesiones / consecuencias observadas:
[Describir golpes, heridas, dolores referidos por el alumno/a]

Acciones tomadas:
· Asistencia inmediata: [primeros auxilios, llamado a 911, traslado, etc.]
· Comunicación con familia: [hora, persona contactada]
· Otros responsables avisados: [equipo directivo, ART, etc.]

Estado al momento de cierre del acta:
[ej: derivado a centro asistencial, recuperado en enfermería, retirado por familiar]

Adjuntos:
[informes médicos, fotografías de lugar, formulario ART, etc.]`
  },
  {
    id: "convivencia",
    label: "Convivencia",
    icon: ShieldAlert,
    color: "text-[#92400e]",
    bg: "bg-[#fef3c7]",
    border: "border-[#fde68a]",
    plantilla: (v) =>
`${lineaInicial(v, "del Acuerdo Institucional de Convivencia")}

Alumno/s involucrado/s: ${v.alumnos ?? "[completar]"}
${v.curso ? `Curso: ${v.curso}` : "Curso: [completar]"}
${v.docentes ? `Docente/preceptor presente: ${v.docentes}` : "Docente/preceptor presente: [completar]"}

Descripción del hecho:
[Relatar de forma objetiva la situación, fecha y hora del incidente original si fue previo]

Versiones de los involucrados:
· [Alumno/a 1]:
· [Alumno/a 2]:

Marco normativo aplicado:
[Citar artículo del AIC u otra normativa pertinente]

Medida pedagógica adoptada:
[Reparación, trabajo reflexivo, suspensión preventiva, etc.]

Notificación a la familia:
[Persona notificada, vía, fecha]

Acuerdos posteriores:
[Compromisos de las partes y seguimiento]`
  },
  {
    id: "seguimiento_pedagogico",
    label: "Seguimiento pedagógico",
    icon: BookOpen,
    color: "text-[#15803d]",
    bg: "bg-[#dcfce7]",
    border: "border-[#86efac]",
    plantilla: (v) =>
`${lineaInicial(v, "de seguimiento pedagógico")}

Alumno/a: ${v.alumnos ?? "[completar]"}
${v.curso ? `Curso: ${v.curso}` : "Curso: [completar]"}
${v.materia ? `Materia/Área: ${v.materia}` : "Materia/Área: [completar]"}
${v.docentes ? `Docente/s: ${v.docentes}` : "Docente/s: [completar]"}

Situación académica observada:
[Notas, asistencia, participación, dificultades específicas]

Antecedentes pedagógicos relevantes:
[Materias pendientes, recursadas, intervenciones previas]

Estrategias pedagógicas propuestas:
1.
2.
3.

Plazo de evaluación:
[Cuando se va a revisar el avance]

Compromiso del alumno/a:
[Acuerdos puntuales]

Notificación a la familia:
[Sí/No, fecha, persona contactada]`
  },
  {
    id: "reunion_docente",
    label: "Reunión docente",
    icon: ClipboardList,
    color: "text-[#16803c]",
    bg: "bg-[#dcfce7]",
    border: "border-[#86efac]",
    plantilla: (v) =>
`${lineaInicial(v, "de reunión docente")}

Convocatoria: [equipo directivo / departamento / docentes de curso]
Participantes: ${v.docentes ?? "[completar listado]"}
${v.curso ? `Curso/Año tratado: ${v.curso}` : ""}

Orden del día:
1.
2.
3.

Desarrollo de la reunión:
[Resumen de los temas y posicionamientos]

Acuerdos / decisiones:
·
·
·

Tareas pendientes y responsables:
| Tarea | Responsable | Fecha |
|-------|-------------|-------|

Próxima reunión:
[fecha tentativa]`
  },
  {
    id: "observacion_institucional",
    label: "Observación institucional",
    icon: MessageCircle,
    color: "text-[#0369a1]",
    bg: "bg-[#dbeafe]",
    border: "border-[#93c5fd]",
    plantilla: (v) =>
`${lineaInicial(v, "de observación institucional")}

Motivo / objeto de la observación:
[Indicar a qué refiere — situación curricular, edilicia, conductual, administrativa]

Personas / instancias observadas:
${v.alumnos ? `· Alumno/s: ${v.alumnos}` : ""}
${v.docentes ? `· Docente/s: ${v.docentes}` : ""}
${v.curso ? `· Curso: ${v.curso}` : ""}

Descripción objetiva:
[Detalle de los hechos observados sin valoración]

Marco institucional/normativo:
[Si aplica algún reglamento o disposición específica]

Sugerencias / recomendaciones:
[Acciones propuestas o derivación a otras áreas]`
  },
  {
    id: "general",
    label: "Acta general",
    icon: FileText,
    color: "text-[#6b7280]",
    bg: "bg-[#f3f4f6]",
    border: "border-[#d1d5db]",
    plantilla: (v) =>
`${lineaInicial(v, "para dejar constancia de lo siguiente")}

Participantes:
${v.docentes ?? "[completar]"}

Tema tratado:
[Detallar]

Desarrollo:
[Cuerpo del acta]

Resoluciones / acuerdos:
·
·

No siendo para más, se firma de conformidad.`
  },
  {
    id: "felicitacion",
    label: "Felicitación",
    icon: Star,
    color: "text-[#a16207]",
    bg: "bg-[#fef9c3]",
    border: "border-[#fde68a]",
    plantilla: (v) =>
`${lineaInicial(v, "para dejar constancia de la felicitación")}

Alumno/a destacado/a: ${v.alumnos ?? "[completar]"}
${v.curso ? `Curso: ${v.curso}` : ""}

Motivo de la felicitación:
[Describir logro académico, actitud destacada, participación en proyecto, etc.]

Antecedentes relevantes:
[Si forma parte de una trayectoria sostenida]

Comunicación a la familia:
[Sí/No, fecha]

Firma de la institución:
[Director/a, preceptor/a, docente responsable]`
  },
]

export function getActaTipoConfig(id: string): ActaTipoConfig {
  return ACTAS_TIPOS.find((t) => t.id === id) ?? ACTAS_TIPOS[ACTAS_TIPOS.length - 2]
}
