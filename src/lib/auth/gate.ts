import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getPermisosRol } from "@/lib/queries/permisos"
import { puedeVer as calcVer, puedeEditar as calcEditar, SUPERROLES, editarModulo, ROLES_SCOPED_DOCENTE, EDITAN_NOTAS_POR_DEFECTO } from "@/lib/permisos"
import { getScopeDocente } from "@/lib/queries/academico"
import { getEntornosDeUsuario } from "@/lib/queries/asignaciones-entornos"
import type { AppRole } from "@/types/database"

// Carga sesión + permisos del rol activo y resuelve ver/editar para un módulo.
export async function gate(modulo: string) {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const activeRole = session.roles[0]
  const rol = activeRole.rol as AppRole
  const escuelaId = activeRole.escuela_id
  const permisos = await getPermisosRol(escuelaId, rol).catch(() => ({}))
  return {
    session,
    activeRole,
    escuelaId,
    rol,
    permisos,
    puedeVer: calcVer(modulo, rol, permisos),
    puedeEditar: calcEditar(modulo, rol, permisos),
  }
}

// Gatea el ACCESO a la página: si no puede ver el módulo, lo manda al dashboard.
export async function requireVer(modulo: string) {
  const g = await gate(modulo)
  if (!g.puedeVer) redirect("/dashboard")
  return g
}

// Capa 3 (ownership): ¿puede editar ESTE entorno?
// Sí si: edita el módulo entornos Y (es responsable del entorno O es jefe/dirección).
const ROLES_EDITAN_TODOS: AppRole[] = [...SUPERROLES, "jefe_area", "administrativo"]
export async function puedeEditarEntorno(
  g: { rol: AppRole; puedeEditar: boolean; session: { user: { id: string } } },
  entornoId: string
): Promise<boolean> {
  if (!g.puedeEditar) return false
  if (ROLES_EDITAN_TODOS.includes(g.rol)) return true
  const mios = await getEntornosDeUsuario(g.session.user.id).catch(() => [] as string[])
  return mios.includes(entornoId)
}

/**
 * Validación de servidor para guardar una nota (avance o cuatrimestral): el rol
 * tiene que poder editar el módulo según la matriz de Permisos y, si es docente,
 * el curso y la materia tienen que estar entre sus asignaciones.
 */
export async function permisoCargarNota(modulo: "notas-avance" | "calificaciones", a: { cicloId: string; cursoId: string; materiaId: string }) {
  const session = await getSession()
  const activo = session?.roles[0]
  if (!session || !activo) return { error: "No autorizado" } as const
  const rol = activo.rol as AppRole
  const permisos = await getPermisosRol(activo.escuela_id, rol).catch(() => ({}))
  if (!editarModulo(modulo, rol, permisos, EDITAN_NOTAS_POR_DEFECTO)) {
    return { error: "Tu rol no tiene permiso para cargar estas notas. Pedile a dirección que lo habilite en Configuración → Permisos." } as const
  }
  if (ROLES_SCOPED_DOCENTE.includes(rol)) {
    const scope = await getScopeDocente(activo.escuela_id, a.cicloId, session.user.id).catch(() => null)
    if (!scope?.materiasPorCurso.get(a.cursoId)?.has(a.materiaId)) return { error: "Esa materia no está entre tus asignaciones." } as const
  }
  return { session, rol, escuelaId: activo.escuela_id } as const
}
