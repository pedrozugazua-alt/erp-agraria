import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Convierte una fecha "YYYY-MM-DD" de la base a un Date del día correcto.
 *
 * `new Date("2026-08-31")` se interpreta como medianoche **UTC**, así que en
 * Argentina (UTC−3) cae el 30/8 a las 21:00 y toda fecha se muestra un día
 * antes. Fijando el mediodía se evita el corrimiento en cualquier huso.
 */
export function fechaLocal(fecha: string | Date): Date {
  if (fecha instanceof Date) return fecha
  // Sólo las fechas sin hora tienen el problema; un timestamp completo ya viene resuelto.
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? new Date(`${fecha}T12:00:00`) : new Date(fecha)
}

/** Fecha lista para mostrar (es-AR), sin el corrimiento de huso horario. */
export function fmtFecha(fecha: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  return fechaLocal(fecha).toLocaleDateString("es-AR", opts)
}

/**
 * Hoy en Argentina como "YYYY-MM-DD". En el servidor (Vercel, UTC) después de
 * las 21 h `toISOString()` ya da el día siguiente; esto no.
 */
export function hoyISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
}
