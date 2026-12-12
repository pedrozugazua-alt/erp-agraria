import { requireVer } from "@/lib/auth/gate"
import { getSalidas, type SalidaRow } from "@/lib/queries/salidas"
import { Topbar } from "@/components/shell/topbar"
import { KpiStrip, KpiCell, FiltrosBar, Segmented } from "@/components/estudiantes/piezas"
import { FiltroSelect } from "@/components/estudiantes/filtro-select"
import { DataList, type DataListColumn } from "@/components/ui/data-list"
import { StatusChip, type StatusTono } from "@/components/ui/status-chip"
import { EmptyState } from "@/components/ui/empty-state"
import { hoyISO, fmtFecha } from "@/lib/utils"

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const NUM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })
const unidadCorta = (u: string) => (u === "unidades" ? "u" : u)

const TONO_DESTINO: Record<string, StatusTono> = {
  kiosco: "atencion", comedor: "info", cooperadora: "atencion", entorno: "neutral", descarte: "riesgo",
}

const PERIODOS = {
  mes: "Este mes",
  anterior: "Mes pasado",
  anio: "Este año",
} as const
type Periodo = keyof typeof PERIODOS

function rango(p: Periodo): [string, string] {
  const hoy = hoyISO()
  const [y, m] = hoy.split("-").map(Number)
  if (p === "anio") return [`${y}-01-01`, hoy]
  if (p === "anterior") {
    const py = m === 1 ? y - 1 : y
    const pm = m === 1 ? 12 : m - 1
    const ult = new Date(py, pm, 0).getDate()
    return [`${py}-${String(pm).padStart(2, "0")}-01`, `${py}-${String(pm).padStart(2, "0")}-${ult}`]
  }
  return [`${hoy.slice(0, 7)}-01`, hoy]
}

/** "120 L leche · 300 u huevos" */
function porProducto(rows: SalidaRow[]) {
  const m = new Map<string, { cant: number; unidad: string }>()
  for (const r of rows) {
    const k = r.producto
    const v = m.get(k) ?? { cant: 0, unidad: r.unidad }
    v.cant += r.cantidad
    m.set(k, v)
  }
  return [...m.entries()].sort((a, b) => b[1].cant - a[1].cant)
}

export default async function SalidasPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; entorno?: string; destino?: string; tipo?: string }>
}) {
  const g = await requireVer("salidas")
  const sp = await searchParams
  const periodo: Periodo = sp.periodo && sp.periodo in PERIODOS ? (sp.periodo as Periodo) : "mes"
  const [desde, hasta] = rango(periodo)

  const todas = await getSalidas(g.escuelaId, desde, hasta).catch(() => [])

  const entornos = [...new Map(todas.map((s) => [s.entorno_id, s.entorno_nombre])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const destinos = [...new Set(todas.map((s) => s.destino_label))].sort()

  const filas = todas.filter((s) =>
    (!sp.entorno || s.entorno_id === sp.entorno) &&
    (!sp.destino || s.destino_label === sp.destino) &&
    (sp.tipo !== "ventas" || s.es_venta) &&
    (sp.tipo !== "entregas" || !s.es_venta),
  )

  const ventas = filas.filter((s) => s.es_venta)
  const vendido = ventas.reduce((a, s) => a + s.monto, 0)
  const comedor = filas.filter((s) => s.destino_tipo === "comedor")
  const otrasEntregas = filas.filter((s) => !s.es_venta && s.destino_tipo !== "comedor")

  // ¿A dónde fue? — un bloque por destino con lo que recibió y lo que pagó
  const porDestino = [...filas.reduce((m, s) => {
    const v = m.get(s.destino_label) ?? { tipo: s.destino_tipo, rows: [] as SalidaRow[] }
    v.rows.push(s)
    m.set(s.destino_label, v)
    return m
  }, new Map<string, { tipo: string; rows: SalidaRow[] }>()).entries()]
    .map(([label, v]) => ({ label, tipo: v.tipo, rows: v.rows, monto: v.rows.reduce((a, r) => a + r.monto, 0) }))
    .sort((a, b) => b.monto - a.monto || b.rows.length - a.rows.length)

  const href = (cambio: Record<string, string | null>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...sp, ...cambio })) if (v) p.set(k, v)
    const s = p.toString()
    return s ? `/salidas?${s}` : "/salidas"
  }

  const columnas: DataListColumn<SalidaRow>[] = [
    { id: "fecha", header: "Fecha", prioridad: "secondary", cell: (r) => <span className="font-mono text-dense">{fmtFecha(r.fecha)}</span>, exportValue: (r) => r.fecha },
    { id: "producto", header: "Producto", prioridad: "primary", cell: (r) => <span className="font-medium">{r.producto} <span className="font-normal text-muted-foreground">· {r.entorno_nombre}</span></span>, exportValue: (r) => r.producto },
    { id: "destino", header: "Destino", prioridad: "badge", cell: (r) => <StatusChip tono={TONO_DESTINO[r.destino_tipo] ?? (r.es_venta ? "exito" : "neutral")}>{r.destino_label}</StatusChip>, exportValue: (r) => r.destino_label },
    { id: "cantidad", header: "Cantidad", prioridad: "meta", numeric: true, cell: (r) => `${NUM.format(r.cantidad)} ${unidadCorta(r.unidad)}`, exportValue: (r) => r.cantidad },
    { id: "precio", header: "Precio", prioridad: "desktop", numeric: true, cell: (r) => (r.precio_unitario ? ARS.format(r.precio_unitario) : <span className="text-muted-foreground">sin cargo</span>), exportValue: (r) => r.precio_unitario },
    { id: "monto", header: "Total", prioridad: "meta", numeric: true, cell: (r) => (r.monto ? <b>{ARS.format(r.monto)}</b> : "—"), exportValue: (r) => r.monto },
  ]

  return (
    <>
      <Topbar titulo="Ventas y salidas" subtitulo="Todo lo que sale de los entornos" rol={g.activeRole.rol} escuelaNombre={g.activeRole.escuelas?.nombre ?? ""} />
      <main className="mx-auto max-w-[1280px] space-y-4 p-3 sm:p-6">
        <KpiStrip>
          <KpiCell label="Vendido" valor={ARS.format(vendido)} tono="exito" href={href({ tipo: "ventas" })}
            sub={`${ventas.length} venta${ventas.length !== 1 ? "s" : ""} · ${PERIODOS[periodo].toLowerCase()}`} />
          <KpiCell label="Al comedor (sin cargo)" href={href({ destino: "Comedor", tipo: null })}
            valor={comedor.length} unidad="entregas"
            sub={porProducto(comedor).slice(0, 2).map(([p, v]) => `${NUM.format(v.cant)} ${unidadCorta(v.unidad)} ${p.toLowerCase()}`).join(" · ") || "—"} />
          <KpiCell label="Otras entregas" valor={otrasEntregas.length} href={href({ tipo: "entregas" })}
            sub="a otros entornos, donaciones" />
          <KpiCell label="Salidas" valor={filas.length}
            sub={porProducto(filas).slice(0, 2).map(([p, v]) => `${NUM.format(v.cant)} ${unidadCorta(v.unidad)} ${p.toLowerCase()}`).join(" · ") || "—"} />
        </KpiStrip>

        <FiltrosBar>
          <Segmented label="Período" opciones={(Object.keys(PERIODOS) as Periodo[]).map((p) => ({ label: PERIODOS[p], href: href({ periodo: p === "mes" ? null : p }), activo: p === periodo }))} />
          <FiltroSelect param="entorno" label="Entorno" opciones={[{ value: "", label: "Todos" }, ...entornos.map(([id, n]) => ({ value: id, label: n }))]} />
          <FiltroSelect param="destino" label="Destino" opciones={[{ value: "", label: "Todos" }, ...destinos.map((d) => ({ value: d, label: d }))]} />
          <FiltroSelect param="tipo" label="Tipo" opciones={[{ value: "", label: "Todo" }, { value: "ventas", label: "Solo ventas" }, { value: "entregas", label: "Sin cargo" }]} />
        </FiltrosBar>

        {filas.length === 0 ? (
          <EmptyState title="No hay salidas en este período" motivo={todas.length ? "filtro" : "vacio"}
            subtitle="Las salidas se cargan desde cada entorno (Cargar → a dónde fue)." />
        ) : (
          <>
            <section>
              <h2 className="mb-2 text-sm font-semibold text-foreground">¿A dónde fue?</h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {porDestino.map((d) => (
                  <a key={d.label} href={href({ destino: d.label })}
                    className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
                    <div className="flex items-center justify-between gap-2">
                      <StatusChip tono={TONO_DESTINO[d.tipo] ?? (d.monto ? "exito" : "neutral")} size="lg">{d.label}</StatusChip>
                      <span className="font-mono text-lg font-semibold tabular">{d.monto ? ARS.format(d.monto) : <span className="text-sm font-normal text-muted-foreground">sin cargo</span>}</span>
                    </div>
                    <ul className="mt-3 space-y-1 text-dense">
                      {porProducto(d.rows).map(([p, v]) => (
                        <li key={p} className="flex justify-between"><span className="text-muted-foreground">{p}</span><span className="font-mono tabular">{NUM.format(v.cant)} {unidadCorta(v.unidad)}</span></li>
                      ))}
                    </ul>
                  </a>
                ))}
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-sm font-semibold text-foreground">Detalle <span className="font-normal text-muted-foreground">· {filas.length}</span></h2>
              <div className="rounded-2xl border border-border bg-card md:p-1">
                <DataList rows={filas.slice(0, 300)} columns={columnas} rowKey={(r) => r.id} rowTono={(r) => (r.es_venta ? "exito" : null)} />
              </div>
              {filas.length > 300 && <p className="mt-2 text-xs text-muted-foreground">Se muestran las 300 más recientes. Filtrá por entorno o destino para ver el resto.</p>}
            </section>
          </>
        )}
      </main>
    </>
  )
}
