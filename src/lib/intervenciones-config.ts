// Config compartida (cliente + servidor) de las intervenciones institucionales.

export const MOTIVOS_INTERVENCION = [
  { id: "inasistencias", label: "Inasistencias críticas" },
  { id: "rendimiento", label: "Rendimiento / materias desaprobadas" },
  { id: "convivencia", label: "Convivencia / conducta" },
  { id: "salud", label: "Salud" },
  { id: "familiar", label: "Situación familiar / social" },
  { id: "residencia", label: "Residencia" },
  { id: "otro", label: "Otro" },
] as const

export const motivoLabel = (id: string) => MOTIVOS_INTERVENCION.find((m) => m.id === id)?.label ?? id

export interface ParticipanteIntervencion {
  user_id: string
  nombre: string
  rol: string
}

// Quién puede registrar intervenciones (todo el equipo institucional que trabaja con alumnos).
export const ROLES_INTERVIENEN = [
  "directora", "director_provincial", "inspector", "equipo_orientacion", "preceptora",
  "docente", "jefe_area", "maestro_seccion", "administrativo",
]
