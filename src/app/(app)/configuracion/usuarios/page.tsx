import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getUsuariosEscuela, type UsuarioConRol } from "@/lib/queries/configuracion"
import { getEntornos } from "@/lib/queries/entornos"
import { getAsignacionesEntornos } from "@/lib/queries/asignaciones-entornos"
import { reactivarRol } from "@/lib/actions/configuracion"
import { RevocarRolButton } from "@/components/configuracion/revocar-rol-button"
import { Topbar } from "@/components/shell/topbar"
import { Badge } from "@/components/ui/badge"
import { NuevoUsuarioDialog } from "@/components/configuracion/nuevo-usuario-dialog"
import { CargaDocentesDialog } from "@/components/configuracion/carga-docentes-dialog"
import { AgregarUsuario } from "@/components/configuracion/agregar-usuario"
import { EditarUsuarioDialog } from "@/components/configuracion/editar-usuario-dialog"
import { ResetPasswordDialog } from "@/components/configuracion/reset-password-dialog"
import { AsignarEntornosDialog } from "@/components/configuracion/asignar-entornos-dialog"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"
import { ROL_LABELS } from "@/lib/nav"
import type { AppRole } from "@/types/database"

const PUEDE_CONFIGURAR = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]
// Roles que se pueden scopear a entornos específicos
const ROLES_CON_ENTORNO: AppRole[] = ["maestro_seccion", "jefe_area", "auxiliar_campo"]

const ROL_COLORS: Record<AppRole, string> = {
  director_provincial:    "bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300",
  inspector:              "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  directora:              "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  jefe_area:              "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  maestro_seccion:        "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300",
  docente:                "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  preceptora:             "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",
  equipo_orientacion:     "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  administrativo:         "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  presidente_cooperadora: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  auxiliar_campo:         "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  auxiliar:               "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300",
  operador_plagas:        "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  panolero:               "bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200",
}

export default async function UsuariosPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  // Jefe de área: solo da de alta docentes (individual o por planilla) y ve la lista de docentes.
  const soloDocentes = !PUEDE_CONFIGURAR.includes(activeRole.rol) && activeRole.rol === "jefe_area"
  if (!PUEDE_CONFIGURAR.includes(activeRole.rol) && !soloDocentes) redirect("/dashboard")

  const [usuarios, revocados, entornos, asignaciones] = await Promise.all([
    getUsuariosEscuela(escuelaId).catch(() => []),
    getUsuariosEscuela(escuelaId, false).catch(() => []),
    getEntornos(escuelaId).catch(() => []),
    getAsignacionesEntornos(escuelaId).catch(() => []),
  ])
  const entornosLite = entornos.map((e) => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }))
  const asignadosPorUsuario = asignaciones.reduce<Record<string, string[]>>((acc, a) => {
    (acc[a.user_id] ??= []).push(a.entorno_id)
    return acc
  }, {})

  const usuariosPorRol = (soloDocentes ? usuarios.filter((u) => u.rol === "docente") : usuarios).reduce<Record<string, UsuarioConRol[]>>((acc, u) => {
    if (!acc[u.rol]) acc[u.rol] = []
    acc[u.rol].push(u)
    return acc
  }, {})

  const rolesOrden: AppRole[] = [
    "director_provincial", "inspector", "directora", "jefe_area",
    "maestro_seccion", "auxiliar_campo", "docente", "preceptora", "equipo_orientacion",
    "administrativo", "presidente_cooperadora", "panolero", "operador_plagas", "auxiliar",
  ]

  return (
    <>
      <Topbar
        titulo={soloDocentes ? "Docentes" : "Usuarios y roles"}
        subtitulo={soloDocentes ? "Alta de docentes" : "Configuración"}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo={soloDocentes ? "Docentes" : "Usuarios y roles"}
          descripcion={soloDocentes ? "Dá de alta docentes de a uno o con la planilla (mail abc = usuario, DNI = contraseña)." : `${usuarios.length} usuario${usuarios.length !== 1 ? "s" : ""} activo${usuarios.length !== 1 ? "s" : ""} en esta escuela.`}
          actions={
            <>
              {soloDocentes ? <><CargaDocentesDialog /><NuevoUsuarioDialog soloDocente /></> : <AgregarUsuario />}
            </>
          }
        />

        {usuarios.length === 0 ? (
          <div className="bg-card rounded-lg border border-border py-12 text-center">
            <p className="text-sm text-muted-foreground mb-1">Sin usuarios asignados.</p>
            <p className="text-xs text-muted-foreground">Creá uno con «Crear usuario» o asigná un rol a una cuenta existente.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {rolesOrden.map((rol) => {
              const items = usuariosPorRol[rol]
              if (!items || items.length === 0) return null
              return (
                <div key={rol}>
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      {ROL_LABELS[rol]}
                    </h4>
                    <span className="text-[10px] text-muted-foreground">
                      {items.length}
                    </span>
                  </div>
                  <div className="bg-card rounded-lg border border-border divide-y divide-border">
                    {items.map((u) => (
                      <div key={u.user_rol_id} className="flex items-center justify-between px-4 py-3 hover:bg-background">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-success-muted flex items-center justify-center text-sm font-semibold text-success shrink-0">
                            {u.nombre[0]}{u.apellido[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{u.apellido}, {u.nombre}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                              {u.email && <span className="truncate">{u.email}</span>}
                              {u.dni && <span className="text-muted-foreground">· DNI {u.dni}</span>}
                            </div>
                          </div>
                        </div>
                        {!soloDocentes && <div className="flex items-center gap-3 shrink-0">
                          <Badge className={`text-xs font-normal border-0 ${ROL_COLORS[u.rol]} hidden sm:inline-flex`}>
                            {ROL_LABELS[u.rol]}
                          </Badge>
                          {ROLES_CON_ENTORNO.includes(u.rol) && (
                            <AsignarEntornosDialog
                              usuario={{ id: u.id, nombre: u.nombre, apellido: u.apellido }}
                              entornos={entornosLite}
                              asignados={asignadosPorUsuario[u.id] ?? []}
                            />
                          )}
                          <EditarUsuarioDialog usuario={u} />
                          <ResetPasswordDialog usuario={u} />
                          <RevocarRolButton userRolId={u.user_rol_id} nombre={`${u.nombre} ${u.apellido}`} />
                        </div>}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Revocados: antes desaparecían de la lista y no había forma de deshacerlo */}
        {!soloDocentes && revocados.length > 0 && (
          <details className="mt-6 rounded-lg border border-border bg-card">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-foreground">
              Sin acceso <span className="font-normal text-muted-foreground">({revocados.length} con el rol revocado — no pueden entrar)</span>
            </summary>
            <div className="divide-y divide-border border-t border-border">
              {revocados.map((u) => (
                <div key={u.user_rol_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-foreground">{u.apellido}, {u.nombre}</p>
                    <p className="truncate text-xs text-muted-foreground">{ROL_LABELS[u.rol]}{u.email ? ` · ${u.email}` : ""}</p>
                    <p className="truncate text-[11px] text-muted-foreground/80">
                      {u.actualizado_at
                        ? `Revocado el ${new Date(u.actualizado_at).toLocaleString("es-AR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}${u.actualizado_por_nombre ? ` por ${u.actualizado_por_nombre}` : ""}`
                        : "Revocado antes de que se registrara quién"}
                    </p>
                  </div>
                  <form action={reactivarRol}>
                    <input type="hidden" name="user_rol_id" value={u.user_rol_id} />
                    <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-muted">
                      Reactivar
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </details>
        )}
      </main>
    </>
  )
}
