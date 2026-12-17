import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { getCicloActivo } from "@/lib/queries/academico"
import { getPeriodos } from "@/lib/queries/calificaciones"
import { getVentanasCarga, ventanaKey } from "@/lib/queries/ventanas-carga"
import { INSTANCIAS_AVANCE } from "@/lib/notas-avance-config"
import { Topbar } from "@/components/shell/topbar"
import { SubpaginaHeader } from "@/components/configuracion/subpagina-header"
import { CicloSinDatos } from "@/components/academico/ciclo-sin-datos"
import { VentanasCargaPanel, type VentanaItem } from "@/components/configuracion/ventanas-carga-panel"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

export default async function VentanasCargaPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id
  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")

  const ciclo = await getCicloActivo(escuelaId).catch(() => null)

  return (
    <>
      <Topbar titulo="Ventanas de carga" subtitulo="Configuración" rol={activeRole.rol} escuelaNombre={activeRole.escuelas?.nombre ?? ""} />
      <main className="p-3 sm:p-6">
        <SubpaginaHeader
          titulo="Ventanas de carga de notas"
          descripcion="Abrí o cerrá qué instancia pueden cargar los docentes. Lo cerrado queda en solo lectura para ellos; dirección y administración cargan siempre."
        />

        {!ciclo ? (
          <CicloSinDatos />
        ) : (
          await renderPanel()
        )}
      </main>
    </>
  )

  async function renderPanel() {
    const [periodos, ventanas] = await Promise.all([
      getPeriodos(escuelaId, ciclo!.id).catch(() => []),
      getVentanasCarga(escuelaId, ciclo!.id).catch(() => ({} as Record<string, boolean>)),
    ])

    // Instancias en orden de calendario: 1er Av. · 1°C · 2do Av. · 2°C
    const items: VentanaItem[] = []
    const max = Math.max(INSTANCIAS_AVANCE.length, periodos.length)
    for (let i = 0; i < max; i++) {
      const inst = INSTANCIAS_AVANCE[i]
      if (inst) items.push({ tipo: "avance", clave: inst.id, label: inst.label, abierta: ventanas[ventanaKey("avance", inst.id)] ?? false })
      const p = periodos[i]
      if (p) items.push({ tipo: "cuatrimestre", clave: p.id, label: p.nombre, abierta: ventanas[ventanaKey("cuatrimestre", p.id)] ?? false })
    }

    if (!items.length) {
      return <p className="text-sm text-muted-foreground bg-card rounded-lg border border-border px-4 py-8 text-center">Configurá los períodos de evaluación en Calificaciones para poder abrir/cerrar la carga.</p>
    }

    return (
      <div className="space-y-3">
        <VentanasCargaPanel cicloId={ciclo!.id} items={items} />
        <p className="text-xs text-muted-foreground">Ciclo {ciclo!.anio}. Los cambios se aplican al instante.</p>
      </div>
    )
  }
}
