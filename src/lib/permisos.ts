import { NAV } from "@/lib/nav"
import type { AppRole } from "@/types/database"

export type PermisoMap = Record<string, { ver: boolean; editar: boolean }>

// Roles con acceso total: NO se limitan por la matriz (para no quedar afuera por error).
export const SUPERROLES: AppRole[] = ["directora", "jefe_area", "director_provincial", "inspector"]

// Roles cuya carga de notas se limita a SUS cursos/materias asignados.
// El resto (dirección, jefe de área, etc.) ve todos los cursos.
export const ROLES_SCOPED_DOCENTE: AppRole[] = ["docente"]

// Roles que pueden cargar/corregir notas SIEMPRE, aunque la ventana de carga
// esté cerrada (dirección y administración), y gestionar las ventanas.
export const ROLES_CARGA_SIN_RESTRICCION: AppRole[] = [
  "directora", "jefe_area", "administrativo", "director_provincial", "inspector",
]

export function cargaSinRestriccion(rol: AppRole): boolean {
  return ROLES_CARGA_SIN_RESTRICCION.includes(rol)
}

// Quiénes cargan notas cuando la matriz de Permisos no dice nada para su rol.
export const EDITAN_NOTAS_POR_DEFECTO: AppRole[] = ["directora", "docente", "jefe_area", "maestro_seccion", "director_provincial", "inspector"]

// Roles que se configuran en la matriz de permisos.
// (jefe de área no: tiene los mismos permisos que dirección)
export const ROLES_CONFIGURABLES: AppRole[] = [
  "maestro_seccion", "docente", "preceptora",
  "equipo_orientacion", "administrativo", "auxiliar_campo", "presidente_cooperadora", "panolero", "auxiliar",
]

export const moduloDeHref = (href: string) => href.replace(/^\//, "")
// Un atajo del menú (ej. /asistencia/lista) puede compartir el permiso de otro módulo.
export const moduloDeItem = (it: { href: string; modulo?: string }) => it.modulo ?? moduloDeHref(it.href)

// Default histórico: ¿el rol veía el módulo según los arrays del nav?
function defaultVer(modulo: string, rol: AppRole): boolean {
  for (const sec of NAV) {
    for (const it of sec.items) {
      if (moduloDeItem(it) === modulo) {
        return it.roles.length === 0 || it.roles.includes(rol)
      }
    }
  }
  return false
}

// Módulos que comparten permiso con otro de la matriz: la planilla de
// Calificaciones se rige por "Notas" (antes eran dos tildes distintos y confundía).
const ALIAS_MODULO: Record<string, string> = { calificaciones: "notas-avance" }
const real = (m: string) => ALIAS_MODULO[m] ?? m

export function puedeVer(modulo: string, rol: AppRole, permisos: PermisoMap): boolean {
  if (SUPERROLES.includes(rol)) return true
  modulo = real(modulo)
  const p = permisos[modulo]
  return p ? p.ver : defaultVer(modulo, rol)
}

export function puedeEditar(modulo: string, rol: AppRole, permisos: PermisoMap): boolean {
  if (SUPERROLES.includes(rol)) return true
  modulo = real(modulo)
  const p = permisos[modulo]
  return p ? p.editar : defaultVer(modulo, rol) // por default, ver = editar
}

/**
 * ¿Puede editar el módulo? Manda la matriz de Permisos (rol_permisos). Si el rol
 * no tiene fila configurada para ese módulo, vale `porDefecto` (la lista de roles
 * que históricamente editaban esa pantalla). Superroles: siempre.
 */
export function editarModulo(modulo: string, rol: AppRole, permisos: PermisoMap, porDefecto: readonly string[]): boolean {
  if (SUPERROLES.includes(rol)) return true
  modulo = real(modulo)
  const p = permisos[modulo]
  return p ? p.editar : porDefecto.includes(rol)
}

// Valor efectivo a mostrar en la matriz (default si no hay fila guardada).
export function efectivoPermiso(modulo: string, rol: AppRole, permisos: PermisoMap): { ver: boolean; editar: boolean } {
  const p = permisos[modulo]
  if (p) return { ver: p.ver, editar: p.editar }
  const d = defaultVer(modulo, rol)
  return { ver: d, editar: d }
}
