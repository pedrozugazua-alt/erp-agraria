import { Home, Bus, Award, BookOpen, Phone, Mail, MapPin, Calendar } from "lucide-react"
import type { AlumnoDetalle } from "@/lib/queries/alumnos"

const ESTADO_STYLE: Record<string, string> = {
  activo:      "bg-success-muted text-success",
  egresado:    "bg-info-muted text-info",
  libre:       "bg-warning-muted text-warning",
  suspendido:  "bg-danger-muted text-danger",
  pase:        "bg-danger text-white",
  abandono:    "bg-danger-muted text-danger",
  recursante:  "bg-warning-muted text-warning",
}

const TRANSPORTE_LABEL: Record<string, { label: string; icon: typeof Bus }> = {
  colectivo:   { label: "Colectivo",   icon: Bus },
  remise:      { label: "Remise",      icon: Bus },
  particular:  { label: "Particular",  icon: Bus },
  caminando:   { label: "Caminando",   icon: Bus },
  otro:        { label: "Otro",        icon: Bus },
}

interface Props {
  alumno: AlumnoDetalle
  curso: { anio_cursada: number; division: string; turno: string | null } | null
}

function edadEnAnios(fechaNac: string): number {
  const nac = new Date(fechaNac + "T12:00:00Z")
  const hoy = new Date()
  let edad = hoy.getFullYear() - nac.getFullYear()
  const mes = hoy.getMonth() - nac.getMonth()
  if (mes < 0 || (mes === 0 && hoy.getDate() < nac.getDate())) edad--
  return edad
}

export function AlumnoHero({ alumno, curso }: Props) {
  const transporte = alumno.transporte_tipo ? TRANSPORTE_LABEL[alumno.transporte_tipo] : null

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Hero header */}
      <div className={`px-4 sm:px-6 py-5 border-b border-border ${["pase", "abandono"].includes(alumno.estado) ? "bg-danger-muted" : "bg-gradient-to-br from-success-muted to-success-muted"}`}>
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="shrink-0">
            {alumno.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={alumno.foto_url}
                alt={`${alumno.nombre} ${alumno.apellido}`}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-white shadow-md"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-card border-4 border-white shadow-md flex items-center justify-center">
                <span className="text-2xl sm:text-3xl font-bold text-success">
                  {alumno.apellido[0]}{alumno.nombre[0]}
                </span>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-foreground leading-tight">
                {alumno.apellido}, {alumno.nombre}
              </h1>
              <span className={`text-label px-2 py-0.5 rounded-full font-semibold capitalize ${ESTADO_STYLE[alumno.estado] ?? ESTADO_STYLE.activo}`}>
                {alumno.estado}
              </span>
              {alumno.residente && (
                <span className="text-label px-2 py-0.5 rounded-full font-semibold bg-info-muted text-info inline-flex items-center gap-1">
                  <Home className="w-3 h-3" /> Residente
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 mt-1 flex-wrap text-xs text-foreground">
              {curso && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <BookOpen className="w-3.5 h-3.5 text-success" />
                  {curso.anio_cursada}° año — {curso.division}
                  {curso.turno && <span className="text-muted-foreground capitalize font-normal">· {curso.turno}</span>}
                </span>
              )}
              {alumno.dni && <span className="font-mono">DNI {alumno.dni}</span>}
              {alumno.legajo && <span className="font-mono">Leg. {alumno.legajo}</span>}
              {alumno.matricula && <span className="font-mono">Mat. {alumno.matricula}</span>}
              {alumno.libro && <span className="font-mono">Libro {alumno.libro}</span>}
              {alumno.fecha_nacimiento && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-muted-foreground" />
                  {edadEnAnios(alumno.fecha_nacimiento)} años
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Strip de contacto + extras */}
      {(alumno.telefono || alumno.email || alumno.direccion || transporte || alumno.beca_tipo || alumno.condicion_academica) && (
        <div className="px-4 sm:px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {alumno.telefono && (
            <div className="flex items-center gap-1.5 min-w-0">
              <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <a href={`tel:${alumno.telefono}`} className="text-foreground hover:text-primary truncate">{alumno.telefono}</a>
            </div>
          )}
          {alumno.email && (
            <div className="flex items-center gap-1.5 min-w-0">
              <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <a href={`mailto:${alumno.email}`} className="text-foreground hover:text-primary truncate">{alumno.email}</a>
            </div>
          )}
          {alumno.direccion && (
            <div className="flex items-center gap-1.5 min-w-0 col-span-2">
              <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span className="text-foreground truncate">{alumno.direccion}</span>
            </div>
          )}
          {transporte && (
            <div className="flex items-center gap-1.5">
              <transporte.icon className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-foreground">{transporte.label}</span>
            </div>
          )}
          {alumno.beca_tipo && (
            <div className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-600" />
              <span className="text-foreground">Beca: {alumno.beca_tipo}</span>
            </div>
          )}
          {alumno.condicion_academica && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Cond:</span>
              <span className="text-foreground capitalize">{alumno.condicion_academica}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
