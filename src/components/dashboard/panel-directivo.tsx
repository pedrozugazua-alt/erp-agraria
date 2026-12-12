import NextLink from "next/link"
import { ClipboardList, AlertTriangle, TrendingDown, Sprout, Link2 } from "lucide-react"
import type { DashboardDirectivo } from "@/lib/queries/dashboard-directivo"
import type { AlertaAlumno } from "@/lib/queries/alertas"

interface Props {
  data: DashboardDirectivo
  riesgo: { alto: number; medio: number; top: AlertaAlumno[] }
  entornosSinRegistrar: { entorno_id: string; nombre: string; ultima_actividad: string | null }[]
}

function diasDesde(fecha: string | null): number | null {
  if (!fecha) return null
  return Math.round((Date.now() - new Date(fecha + "T12:00:00Z").getTime()) / 86_400_000)
}

const NIVEL_STYLE: Record<string, string> = {
  alto: "bg-danger-muted text-danger",
  medio: "bg-warning-muted text-warning",
}

function SectionCard({ title, icon: Icon, count, tone, children, href }: {
  title: string; icon: React.ElementType; count?: number | string; tone?: "alert" | "ok"; children: React.ReactNode; href?: string
}) {
  const head = (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${tone === "alert" ? "bg-danger-muted" : "bg-muted"}`}>
          <Icon className={`w-4 h-4 ${tone === "alert" ? "text-danger" : "text-primary"}`} />
        </div>
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      </div>
      {count != null && (
        <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${tone === "alert" ? "bg-danger-muted text-danger" : "bg-muted text-foreground"}`}>{count}</span>
      )}
    </div>
  )
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      {href ? <NextLink href={href} className="block hover:opacity-80 transition-opacity">{head}</NextLink> : head}
      {children}
    </div>
  )
}

export function PanelDirectivo({ data, riesgo, entornosSinRegistrar }: Props) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
        Panel de dirección
      </h3>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Carga de notas pendiente */}
        <SectionCard title="Carga de notas pendiente" icon={ClipboardList} tone={data.totalCargaPendiente > 0 ? "alert" : "ok"}
          count={data.totalCargaPendiente} href="/configuracion/ventanas-carga">
          {data.sinAsignacion ? (
            <p className="text-xs text-muted-foreground">Cargá las asignaciones docentes para poder medir quién cargó y quién no.</p>
          ) : data.instanciasAbiertas.length === 0 ? (
            <p className="text-xs text-muted-foreground">No hay ninguna instancia abierta para cargar. Abrí una en Ventanas de carga.</p>
          ) : data.cargaPendiente.length === 0 ? (
            <p className="text-xs text-success">Todos cargaron las instancias abiertas ({data.instanciasAbiertas.join(", ")}). ✅</p>
          ) : (
            <>
              <p className="text-label text-muted-foreground mb-2">Abierto: {data.instanciasAbiertas.join(" · ")}</p>
              <div className="space-y-1.5">
                {data.cargaPendiente.slice(0, 6).map((d) => (
                  <div key={d.docente_id} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-foreground truncate">{d.docente}</p>
                      <p className="text-label text-muted-foreground truncate">{d.detalle.slice(0, 2).join(" · ")}{d.detalle.length > 2 ? "…" : ""}</p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-danger shrink-0">{d.count}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </SectionCard>

        {/* Alumnos en riesgo */}
        <SectionCard title="Alumnos en riesgo" icon={AlertTriangle} tone={riesgo.alto > 0 ? "alert" : "ok"}
          count={riesgo.alto + riesgo.medio} href="/alertas">
          {riesgo.top.length === 0 ? (
            <p className="text-xs text-success">Sin alumnos en riesgo. ✅</p>
          ) : (
            <>
              <div className="mb-2 flex gap-1.5 text-xs font-semibold">
                <NextLink href="/alumnos?riesgo=alto" className="rounded-md bg-danger px-2 py-0.5 text-white hover:opacity-90">{riesgo.alto} críticos</NextLink>
                <NextLink href="/alumnos?riesgo=medio" className="rounded-md bg-warning px-2 py-0.5 text-white hover:opacity-90">{riesgo.medio} en observación</NextLink>
              </div>
              <div className="space-y-1">
                {riesgo.top.slice(0, 6).map((a) => (
                  <NextLink key={a.alumno_id} href={`/alumnos/${a.alumno_id}`}
                    className={`flex items-start justify-between gap-2 rounded-md border-l-4 py-1 pl-2 hover:bg-muted ${a.nivel === "alto" ? "border-l-danger" : "border-l-warning"}`}>
                    <div className="min-w-0">
                      <p className="text-sm text-foreground truncate">{a.apellido}, {a.nombre}</p>
                      <p className="text-label text-muted-foreground truncate">{a.curso_label} · {a.factores.map((f) => f.texto).slice(0, 2).join(" · ")}</p>
                    </div>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${NIVEL_STYLE[a.nivel] ?? "bg-muted text-muted-foreground"}`}>{a.nivel === "alto" ? "crítico" : "observación"}</span>
                  </NextLink>
                ))}
              </div>
            </>
          )}
        </SectionCard>

        {/* Docentes con más desaprobados */}
        <SectionCard title="Docentes con más desaprobados" icon={TrendingDown}
          count={data.docentesDesaprobados.length || undefined} href="/panel-academico">
          {data.docentesDesaprobados.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sin desaprobados cargados todavía.</p>
          ) : (
            <div className="space-y-1.5">
              {data.docentesDesaprobados.slice(0, 6).map((d) => (
                <div key={d.docente_id} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{d.docente}</p>
                    <p className="text-label text-muted-foreground truncate">{d.materias.slice(0, 3).join(" · ")}</p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-warning shrink-0">{d.total}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Producción sin registrar */}
        <SectionCard title="Producción sin registrar" icon={Sprout} tone={entornosSinRegistrar.length > 0 ? "alert" : "ok"}
          count={entornosSinRegistrar.length}>
          {entornosSinRegistrar.length === 0 ? (
            <p className="text-xs text-success">Todos los entornos registraron hace poco. ✅</p>
          ) : (
            <div className="space-y-1.5">
              {entornosSinRegistrar.slice(0, 6).map((e) => {
                const d = diasDesde(e.ultima_actividad)
                return (
                  <NextLink key={e.entorno_id} href={`/entornos/${e.entorno_id}`} className="flex items-center justify-between gap-2 hover:opacity-80">
                    <p className="text-sm text-foreground truncate">{e.nombre}</p>
                    <span className="text-label text-muted-foreground shrink-0">{d == null ? "sin registros" : `hace ${d}d`}</span>
                  </NextLink>
                )
              })}
            </div>
          )}
        </SectionCard>

        {/* Integraciones curriculares */}
        <SectionCard title="Integraciones curriculares" icon={Link2} count={data.totalIntegraciones} href="/integraciones">
          {data.integraciones.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sin integraciones cargadas este ciclo.</p>
          ) : (
            <div className="space-y-1.5">
              {data.integraciones.slice(0, 6).map((i, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{i.titulo}</p>
                    <p className="text-label text-muted-foreground truncate">{i.autor}{i.entorno ? ` · ${i.entorno}` : ""}</p>
                  </div>
                  {i.fecha && <span className="text-label text-muted-foreground shrink-0">{new Date(i.fecha + "T12:00:00Z").toLocaleDateString("es-AR")}</span>}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  )
}
