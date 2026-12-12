import Link from "next/link"
import { Clock, ArrowRight, Plus } from "lucide-react"
import type { EntornoTipo } from "@/types/database"
import { entornoVisual, entornoAcento } from "@/lib/entorno-visual"
import { QuickProduccionDialog } from "./quick-produccion-dialog"
import { CARGAS, tipoPorEntorno } from "@/lib/carga-diaria-config"
import { AsignarResponsableDialog } from "./asignar-responsable-dialog"

interface Responsable {
  id: string
  rol: string
  profiles: { nombre: string; apellido: string } | null
}

interface EntornoCardProps {
  id: string
  nombre: string
  tipo: EntornoTipo
  descripcion: string | null
  hectareas: number | null
  responsables: Responsable[]
  movimientosMes?: number
  ultimaActividad?: string | null
  semanas?: number[]
  usuarios?: { id: string; nombre: string; apellido: string }[]
  puedeAsignar?: boolean
}

function diasDesde(fechaStr: string): string {
  const fecha = new Date(fechaStr + "T12:00:00Z")
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const diff = Math.floor((hoy.getTime() - fecha.getTime()) / 86_400_000)
  if (diff <= 0) return "hoy"
  if (diff === 1) return "ayer"
  if (diff < 7) return `hace ${diff} días`
  if (diff < 30) return `hace ${Math.floor(diff / 7)} sem.`
  return `hace ${Math.floor(diff / 30)} mes${Math.floor(diff / 30) === 1 ? "" : "es"}`
}


const ROL_CORTO: Record<string, string> = {
  jefe_area:       "Jefe de Área",
  maestro_seccion: "Mº de Sección",
}

function iniciales(nombre: string, apellido: string) {
  return `${apellido[0] ?? ""}${nombre[0] ?? ""}`.toUpperCase()
}

export function EntornoCard({
  id, nombre, tipo, hectareas, responsables, movimientosMes = 0, ultimaActividad, semanas = [],
  usuarios = [], puedeAsignar = false,
}: EntornoCardProps) {
  const color = entornoAcento(tipo)
  const vis = entornoVisual(tipo)
  const Icon = vis.icon
  const responsable = responsables.find((r) => r.rol === "jefe_area" && r.profiles)
    ?? responsables.find((r) => r.profiles)
  const hasQuickAction = tipo !== "avicola"

  const maxSemana = Math.max(1, ...semanas)

  return (
    <div className="group bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col">
      {/* Banda superior */}
      <Link href={`/entornos/${id}`} className="block">
        <div
          className="relative flex items-center gap-3 px-4 py-3.5"
          style={{
            background: `${color}17`,
            backgroundImage: `radial-gradient(120px 60px at 100% 0%, ${color}1f, transparent 70%)`,
          }}
        >
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `${color}26`, color, boxShadow: `inset 0 0 0 1px ${color}33` }}
          >
            <Icon className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif text-[18px] font-semibold leading-tight text-foreground truncate group-hover:opacity-80 transition-opacity">
              {nombre}
            </h3>
            <div className="flex items-center gap-1.5 mt-0.5 text-label">
              <span className="font-medium" style={{ color }}>{vis.label}</span>
              {hectareas != null && (
                <>
                  <span className="text-muted-foreground/60">·</span>
                  <span className="font-mono text-muted-foreground">📍 {hectareas} ha</span>
                </>
              )}
            </div>
          </div>
        </div>
      </Link>

      {/* Cuerpo */}
      <div className="px-4 pt-3 pb-2 flex-1">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Movs. este mes</p>
            {movimientosMes > 0 ? (
              <div className="flex items-end gap-2">
                <span className="font-serif text-[20px] font-bold leading-none text-foreground tabular">{movimientosMes}</span>
                {/* Movimientos por semana del mes. La barra sin datos queda
                    apenas visible para que se lea el ritmo de carga. */}
                <div className="flex h-5 items-end gap-[2px] pb-0.5" aria-hidden>
                  {semanas.map((v, i) => (
                    <span
                      key={i}
                      className={`w-[3px] rounded-sm ${v > 0 ? "" : "bg-border"}`}
                      style={{
                        height: `${Math.max(2, (v / maxSemana) * 18)}px`,
                        ...(v > 0 ? { background: color } : {}),
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-label text-muted-foreground bg-muted border border-border rounded-full px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                Sin movs.
              </span>
            )}
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Última actividad</p>
            {ultimaActividad ? (
              <span className="inline-flex items-center gap-1 text-dense text-foreground">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                {diasDesde(ultimaActividad)}
              </span>
            ) : (
              <span className="text-dense text-muted-foreground/60">nunca</span>
            )}
          </div>
        </div>

        {/* Responsable */}
        <div className="mt-3 pt-3 border-t border-border">
          {responsable?.profiles ? (
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold text-white shrink-0"
                style={{ background: color }}
              >
                {iniciales(responsable.profiles.nombre, responsable.profiles.apellido)}
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-foreground truncate leading-tight">
                  {responsable.profiles.apellido}, {responsable.profiles.nombre}
                </p>
                <p className="text-[10px] text-muted-foreground leading-tight">{ROL_CORTO[responsable.rol] ?? "Responsable"}</p>
              </div>
            </div>
          ) : puedeAsignar ? (
            <AsignarResponsableDialog entornoId={id} usuarios={usuarios} />
          ) : (
            <Link
              href="/configuracion/usuarios"
              className="flex items-center gap-2 text-[12px] text-muted-foreground hover:text-foreground rounded-lg border border-dashed border-border hover:border-primary/40 px-2.5 py-1.5 transition-colors"
            >
              <span className="w-[26px] h-[26px] rounded-full border border-dashed border-border flex items-center justify-center shrink-0">
                <Plus className="w-3.5 h-3.5" />
              </span>
              Sin responsable · asignar
            </Link>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-stretch gap-px bg-muted border-t border-border">
        {tipoPorEntorno(tipo) ? (
          <Link
            href={`/cargar/${id}`}
            className="flex flex-1 items-center justify-center gap-2 px-3 py-3 text-sm font-bold text-white"
            style={{ background: color }}
          >
            <Plus className="size-4" strokeWidth={2.6} /> {CARGAS[tipoPorEntorno(tipo)!].verbo}
          </Link>
        ) : hasQuickAction ? (
          <div className="flex-1 bg-card">
            <QuickProduccionDialog tipo={tipo} entornoId={id} variant="card" accent={color} />
          </div>
        ) : (
          <div className="flex-1 bg-card" />
        )}
        <Link
          href={`/entornos/${id}`}
          className="bg-card flex items-center gap-1 px-4 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          detalle <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  )
}
