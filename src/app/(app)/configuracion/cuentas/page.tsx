import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCuentas } from "@/lib/queries/finanzas"
import { Topbar } from "@/components/shell/topbar"
import { Badge } from "@/components/ui/badge"
import { NuevaCuentaDialog } from "@/components/configuracion/nueva-cuenta-dialog"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function CuentasPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const cuentas = await getCuentas(escuelaId).catch(() => [])
  const cuentasIngreso = cuentas.filter((c) => c.tipo === "ingreso")
  const cuentasEgreso = cuentas.filter((c) => c.tipo === "egreso")

  return (
    <>
      <Topbar
        titulo="Cuentas contables"
        subtitulo="Configuración"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Cuentas contables"
          descripcion={`${cuentas.length} cuenta${cuentas.length !== 1 ? "s" : ""} configurada${cuentas.length !== 1 ? "s" : ""}. Categorías que clasifican ingresos y egresos en Finanzas.`}
          actions={<NuevaCuentaDialog />}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {[
            { label: "Ingresos", items: cuentasIngreso, badge: "bg-success-muted text-success" },
            { label: "Egresos",  items: cuentasEgreso,  badge: "bg-danger-muted text-danger" },
          ].map(({ label, items, badge }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</h4>
                <span className="text-[10px] text-muted-foreground">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-lg border border-border">
                  Sin cuentas de {label.toLowerCase()}.
                </p>
              ) : (
                <div className="bg-card rounded-lg border border-border divide-y divide-border">
                  {items.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-4 py-3">
                      <span className="text-sm font-medium text-foreground">{c.nombre}</span>
                      <Badge className={`text-xs font-normal border-0 ${badge}`}>
                        {label.slice(0, -1)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </>
  )
}
