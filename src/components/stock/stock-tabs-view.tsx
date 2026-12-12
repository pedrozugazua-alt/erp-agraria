"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Search, AlertTriangle, Store, UtensilsCrossed, Handshake, Sprout, X, Package, CheckCircle2 } from "lucide-react"
import { EntornoTipoBadge } from "@/components/entornos/entorno-tipo-badge"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusChip } from "@/components/ui/status-chip"
import { DataList, type DataListColumn } from "@/components/ui/data-list"
import type { EntornoTipo } from "@/types/database"

type StockRow = {
  id: string
  cantidad: number
  updated_at: string
  productos: { id: string; nombre: string; unidad_medida: string } | null
  entornos: { id: string; nombre: string; tipo: EntornoTipo } | null
}

type DestinoItem = { producto: string; unidad: string; disponible: number }

type Vista = "general" | "entornos" | "destinos" | "alertas"

/** Umbral de stock bajo (unidades). */
const UMBRAL_BAJO = 5

interface Props {
  stock: StockRow[]
  stockKiosco: DestinoItem[]
  stockComedor: DestinoItem[]
  stockCooperadora: DestinoItem[]
}

const TAB_CFG: { id: Vista; label: string; icon: typeof Sprout }[] = [
  { id: "general",  label: "General",     icon: Sprout },
  { id: "entornos", label: "Por entorno", icon: Sprout },
  { id: "destinos", label: "Destinos",    icon: Store },
  { id: "alertas",  label: "Alertas",     icon: AlertTriangle },
]

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 })

export function StockTabsView({ stock, stockKiosco, stockComedor, stockCooperadora }: Props) {
  const [vista, setVista] = useState<Vista>("general")
  const [q, setQ] = useState("")
  const [entornoSel, setEntornoSel] = useState<string | null>(null)

  const query = q.toLowerCase().trim()

  // ─── Datos agregados ────────────────────────────────────────────
  const porProducto = useMemo(() => {
    const map = new Map<string, { nombre: string; unidad: string; total: number; ubicaciones: { entorno: string; entornoId: string; cantidad: number }[] }>()
    for (const s of stock) {
      const prod = s.productos
      if (!prod) continue
      const key = prod.id
      const ent = s.entornos
      if (!map.has(key)) {
        map.set(key, { nombre: prod.nombre, unidad: prod.unidad_medida, total: 0, ubicaciones: [] })
      }
      const entry = map.get(key)!
      entry.total += s.cantidad
      if (ent) entry.ubicaciones.push({ entorno: ent.nombre, entornoId: ent.id, cantidad: s.cantidad })
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total)
  }, [stock])

  const entornosList = useMemo(() => {
    const map = new Map<string, { id: string; nombre: string; tipo: EntornoTipo; count: number }>()
    for (const s of stock) {
      const ent = s.entornos
      if (!ent) continue
      if (!map.has(ent.id)) map.set(ent.id, { id: ent.id, nombre: ent.nombre, tipo: ent.tipo, count: 0 })
      map.get(ent.id)!.count++
    }
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre))
  }, [stock])

  const stockDelEntorno = stock
  const alertas = useMemo(() => stock.filter((s) => s.cantidad < UMBRAL_BAJO), [stock])

  const filtrarProductos = <T extends { nombre?: string; producto?: string }>(arr: T[]) =>
    query ? arr.filter((s) => (s.nombre ?? s.producto ?? "").toLowerCase().includes(query)) : arr

  return (
    <div className="space-y-3">
      {/* Tabs */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {TAB_CFG.map((t) => {
          const Icon = t.icon
          const isActive = vista === t.id
          const count = t.id === "alertas" ? alertas.length : null
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setVista(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                isActive
                  ? "border-primary bg-card text-primary shadow-sm"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:bg-card"
              }`}
            >
              <Icon className="size-3.5" />
              {t.label}
              {count != null && count > 0 && (
                <StatusChip tono={t.id === "alertas" ? "riesgo" : "neutral"} size="sm">
                  {count}
                </StatusChip>
              )}
            </button>
          )
        })}
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar producto..."
          className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-9 text-sm focus:ring-2 focus:ring-ring/30 focus:outline-none"
        />
        {q && (
          <button type="button" data-compact onClick={() => setQ("")} className="absolute top-1/2 right-2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Contenido por vista */}
      {vista === "general" && <VistaGeneral productos={filtrarProductos(porProducto)} filtrando={!!query} />}
      {vista === "entornos" && (
        <VistaEntornos
          entornos={entornosList}
          entornoSel={entornoSel}
          setEntornoSel={setEntornoSel}
          stockDelEntorno={filtrarProductos(stockDelEntorno.map((s) => ({ ...s, nombre: s.productos?.nombre })) as (StockRow & { nombre?: string })[])}
          filtrando={!!query}
        />
      )}
      {vista === "destinos" && (
        <VistaDestinos
          kiosco={filtrarProductos(stockKiosco)}
          comedor={filtrarProductos(stockComedor)}
          cooperadora={filtrarProductos(stockCooperadora)}
          filtrando={!!query}
        />
      )}
      {vista === "alertas" && <VistaAlertas alertas={filtrarProductos(alertas.map((s) => ({ ...s, nombre: s.productos?.nombre })) as (StockRow & { nombre?: string })[])} />}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────
// Vista: General — productos agregados con sus ubicaciones
// ────────────────────────────────────────────────────────────────
function VistaGeneral({ productos, filtrando }: {
  productos: { nombre: string; unidad: string; total: number; ubicaciones: { entorno: string; entornoId: string; cantidad: number }[] }[]
  filtrando: boolean
}) {
  if (!productos.length) {
    return filtrando ? (
      <EmptyState icon={Search} motivo="filtro" title="Ningún producto coincide" subtitle="Probá con otro nombre o limpiá el buscador." />
    ) : (
      <EmptyState icon={Package} title="Sin stock registrado" subtitle="El stock se actualiza al registrar movimientos de producción." />
    )
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {productos.map((p) => {
        const alertaBaja = p.total < UMBRAL_BAJO
        return (
          <div
            key={p.nombre}
            className={`rounded-lg border bg-card p-3 ${alertaBaja ? "border-l-[3px] border-l-danger border-border" : "border-border"}`}
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="text-sm font-semibold capitalize text-foreground">{p.nombre}</p>
              {alertaBaja && <StatusChip tono="riesgo" size="sm">BAJO</StatusChip>}
            </div>
            <p className={`font-serif text-2xl font-bold tabular ${alertaBaja ? "text-danger" : "text-foreground"}`}>
              {fmt(p.total)} <span className="font-sans text-xs font-medium text-muted-foreground">{p.unidad}</span>
            </p>
            {p.ubicaciones.length > 0 && (
              <div className="mt-2 space-y-0.5 border-t border-border pt-2">
                {p.ubicaciones.map((u) => (
                  <div key={u.entornoId} className="flex justify-between text-label">
                    <Link href={`/entornos/${u.entornoId}`} className="mr-1 truncate text-primary hover:underline">
                      {u.entorno}
                    </Link>
                    <span className="shrink-0 text-muted-foreground tabular">{fmt(u.cantidad)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────
// Vista: Por entorno — chips arriba, productos del entorno seleccionado
// ────────────────────────────────────────────────────────────────
function VistaEntornos({ entornos, entornoSel, setEntornoSel, stockDelEntorno, filtrando }: {
  entornos: { id: string; nombre: string; tipo: EntornoTipo; count: number }[]
  entornoSel: string | null
  setEntornoSel: (id: string | null) => void
  stockDelEntorno: (StockRow & { nombre?: string })[]
  filtrando: boolean
}) {
  if (!entornos.length) {
    return <EmptyState icon={Sprout} title="Sin entornos con stock" subtitle="Registrá producción en un entorno y aparecerá acá." />
  }
  // Auto-select first entorno si no hay seleccionado
  const sel = entornoSel ?? entornos[0]?.id ?? null
  const stockEnt = sel ? stockDelEntorno.filter((s) => (s.entornos as { id: string } | null)?.id === sel) : []

  const columnas: DataListColumn<StockRow & { nombre?: string }>[] = [
    {
      id: "producto",
      header: "Producto",
      prioridad: "primary",
      cell: (s) => <span className="capitalize">{s.productos?.nombre ?? "—"}</span>,
      exportValue: (s) => s.productos?.nombre ?? "",
    },
    {
      id: "estado",
      header: "Estado",
      prioridad: "badge",
      cell: (s) =>
        s.cantidad < UMBRAL_BAJO ? (
          <StatusChip tono="riesgo" size="sm">BAJO</StatusChip>
        ) : null,
    },
    {
      id: "cantidad",
      header: "Cantidad",
      prioridad: "meta",
      numeric: true,
      cell: (s) => (
        <span className={s.cantidad < UMBRAL_BAJO ? "font-semibold text-danger" : ""}>
          {fmt(s.cantidad)}{" "}
          <span className="text-xs font-normal text-muted-foreground">{s.productos?.unidad_medida}</span>
        </span>
      ),
      exportValue: (s) => s.cantidad,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {entornos.map((e) => {
          const isActive = sel === e.id
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => setEntornoSel(e.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              }`}
            >
              {e.nombre}
              <span className={`rounded-full px-1.5 text-[9px] font-bold ${isActive ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"}`}>
                {e.count}
              </span>
            </button>
          )
        })}
      </div>

      <DataList
        rows={stockEnt}
        columns={columnas}
        rowKey={(s) => s.id}
        rowTono={(s) => (s.cantidad < UMBRAL_BAJO ? "riesgo" : null)}
        empty={
          filtrando ? (
            <EmptyState icon={Search} motivo="filtro" title="Ningún producto coincide" subtitle="Probá con otro nombre o limpiá el buscador." />
          ) : (
            <EmptyState icon={Package} title="Sin productos" subtitle="Este entorno no tiene stock." />
          )
        }
      />
    </div>
  )
}

// ────────────────────────────────────────────────────────────────
// Vista: Destinos — Kiosco / Comedor / Cooperadora
// ────────────────────────────────────────────────────────────────
function VistaDestinos({ kiosco, comedor, cooperadora, filtrando }: {
  kiosco: DestinoItem[]
  comedor: DestinoItem[]
  cooperadora: DestinoItem[]
  filtrando: boolean
}) {
  const destinos = [
    { id: "kiosco", titulo: "Kiosco escolar", icon: Store, items: kiosco, nota: "entradas − ventas" },
    { id: "comedor", titulo: "Comedor", icon: UtensilsCrossed, items: comedor, nota: "insumos recibidos" },
    { id: "cooperadora", titulo: "Cooperadora", icon: Handshake, items: cooperadora, nota: "ingresos acumulados" },
  ]
  const hayDatos = destinos.some((d) => d.items.length > 0)
  if (!hayDatos) {
    return filtrando ? (
      <EmptyState icon={Search} motivo="filtro" title="Ningún producto coincide" subtitle="Probá con otro nombre o limpiá el buscador." />
    ) : (
      <EmptyState icon={Store} title="Sin stock en destinos" subtitle="Cuando mandes algo al kiosco, comedor o cooperadora, aparece acá." />
    )
  }
  return (
    <div className="space-y-3">
      {destinos.map((d) => {
        const Icon = d.icon
        return d.items.length > 0 && (
          <div key={d.id} className="rounded-lg border border-border bg-card p-3">
            <div className="mb-2 flex items-center gap-2">
              <Icon className="size-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">{d.titulo}</h3>
              <span className="text-label text-muted-foreground">· {d.nota}</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {d.items.map((it) => (
                <div key={it.producto} className="flex items-center justify-between rounded bg-muted px-2.5 py-1.5 text-xs">
                  <span className="mr-1 truncate font-medium capitalize text-foreground">{it.producto}</span>
                  <span className="font-semibold whitespace-nowrap text-foreground tabular">
                    {fmt(it.disponible)} <span className="font-normal text-muted-foreground">{it.unidad}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────
// Vista: Alertas — stock bajo
// ────────────────────────────────────────────────────────────────
function VistaAlertas({ alertas }: { alertas: (StockRow & { nombre?: string })[] }) {
  if (!alertas.length) {
    return <EmptyState icon={CheckCircle2} title="Sin alertas" subtitle={`Todo el stock está sobre el umbral mínimo (${UMBRAL_BAJO} unidades).`} />
  }

  const columnas: DataListColumn<StockRow & { nombre?: string }>[] = [
    {
      id: "producto",
      header: "Producto",
      prioridad: "primary",
      cell: (s) => <span className="capitalize">{s.productos?.nombre ?? "—"}</span>,
      exportValue: (s) => s.productos?.nombre ?? "",
    },
    {
      id: "entorno",
      header: "Entorno",
      prioridad: "secondary",
      cell: (s) => {
        const ent = s.entornos
        if (!ent) return "Sin entorno"
        return (
          <Link href={`/entornos/${ent.id}`} className="text-primary hover:underline">
            {ent.nombre}
          </Link>
        )
      },
      exportValue: (s) => s.entornos?.nombre ?? "",
    },
    {
      id: "tipo",
      header: "Tipo",
      prioridad: "badge",
      cell: (s) => (s.entornos ? <EntornoTipoBadge tipo={s.entornos.tipo} /> : null),
    },
    {
      id: "cantidad",
      header: "Disponible",
      prioridad: "meta",
      numeric: true,
      cell: (s) => (
        <span className="font-semibold text-danger">
          {fmt(s.cantidad)}{" "}
          <span className="text-xs font-normal text-muted-foreground">{s.productos?.unidad_medida}</span>
        </span>
      ),
      exportValue: (s) => s.cantidad,
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2 rounded-lg border border-warning/20 bg-warning-muted px-3 py-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="text-xs text-warning">
          <span className="font-semibold">{alertas.length} producto{alertas.length !== 1 ? "s" : ""}</span> con stock bajo (menos de {UMBRAL_BAJO} unidades).
        </p>
      </div>
      <DataList
        rows={alertas}
        columns={columnas}
        rowKey={(s) => s.id}
        rowTono={() => "riesgo"}
      />
    </div>
  )
}
