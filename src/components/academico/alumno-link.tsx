import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * Nombre de un alumno que lleva a su ficha. Usarlo en TODA lista donde
 * aparezca un alumno. No dispara el click de la fila (planillas, tomar lista).
 */
export function AlumnoLink({ id, apellido, nombre, className, negrita = false, children }: {
  id: string; apellido?: string; nombre?: string; className?: string
  /** Apellido en negrita (estilo nómina / tomar lista). */
  negrita?: boolean
  children?: React.ReactNode
}) {
  return (
    <Link href={`/alumnos/${id}`} onClick={(e) => e.stopPropagation()} title="Abrir la ficha del alumno"
      className={cn("hover:text-primary hover:underline underline-offset-2 print:no-underline", className)}>
      {children ?? (negrita ? <><b className="font-semibold">{apellido}</b>, {nombre}</> : `${apellido}, ${nombre}`)}
    </Link>
  )
}
