import { createClient } from "@/lib/supabase/server"

export interface ReporteProduccion {
  entornoNombre: string
  entornoTipo: string
  totalMovimientos: number
  produccion: number
  consumo: number
  ventas: number
}

export interface ReporteFinanciero {
  mes: string
  ingresos: number
  egresos: number
  saldo: number
}

export interface ReporteAlumnos {
  cursoLabel: string
  anio: number
  division: string
  totalAlumnos: number
  totalGrupos: number
}

export async function getReporteProduccionPorEntorno(escuelaId: string): Promise<ReporteProduccion[]> {
  const supabase = await createClient()

  const { data: entornos } = await supabase
    .from("entornos")
    .select("id, nombre, tipo")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)

  if (!entornos?.length) return []

  const resultados: ReporteProduccion[] = []

  for (const e of entornos as { id: string; nombre: string; tipo: string }[]) {
    const { data: movs } = await supabase
      .from("movimientos")
      .select("tipo, cantidad")
      .eq("escuela_id", escuelaId)
      .or(`entorno_origen.eq.${e.id},entorno_destino.eq.${e.id}`)

    const movData = (movs ?? []) as { tipo: string; cantidad: number }[]
    resultados.push({
      entornoNombre: e.nombre,
      entornoTipo: e.tipo,
      totalMovimientos: movData.length,
      produccion: movData.filter((m) => m.tipo === "produccion").reduce((s, m) => s + m.cantidad, 0),
      consumo: movData.filter((m) => m.tipo === "consumo").reduce((s, m) => s + m.cantidad, 0),
      ventas: movData.filter((m) => m.tipo === "venta").reduce((s, m) => s + m.cantidad, 0),
    })
  }

  return resultados.sort((a, b) => b.produccion - a.produccion)
}

export async function getReporteFinancieroMensual(escuelaId: string): Promise<ReporteFinanciero[]> {
  const supabase = await createClient()

  const { data } = await supabase
    .from("movimientos_financieros")
    .select("tipo, monto, fecha")
    .eq("escuela_id", escuelaId)
    .order("fecha")

  const porMes: Record<string, { ingresos: number; egresos: number }> = {}

  for (const m of (data ?? []) as { tipo: string; monto: number; fecha: string }[]) {
    const mes = m.fecha.slice(0, 7) // "YYYY-MM"
    if (!porMes[mes]) porMes[mes] = { ingresos: 0, egresos: 0 }
    if (m.tipo === "ingreso") porMes[mes].ingresos += m.monto
    else porMes[mes].egresos += m.monto
  }

  return Object.entries(porMes)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mes, vals]) => ({
      mes,
      ingresos: vals.ingresos,
      egresos: vals.egresos,
      saldo: vals.ingresos - vals.egresos,
    }))
}

export interface ReporteDistribucionRow {
  entorno_id: string
  entorno_nombre: string
  entorno_tipo: string
  producto: string
  unidad: string
  cliente_nombre: string
  cliente_tipo: string | null
  es_descarte: boolean
  total_cantidad: number
  total_monto: number
}

export async function getReporteDistribuciones(escuelaId: string, cicloId?: string): Promise<ReporteDistribucionRow[]> {
  const sb = await createClient()
  let query = sb
    .from("distribuciones")
    .select("entorno_id, producto, unidad, cliente_id, es_descarte, cantidad, precio_unitario, clientes(nombre, tipo), entornos(nombre, tipo)")
    .eq("escuela_id", escuelaId)

  if (cicloId) query = query.eq("ciclo_lectivo_id", cicloId)

  const { data } = await query

  const map = new Map<string, ReporteDistribucionRow>()

  for (const d of (data ?? []) as unknown as {
    entorno_id: string; producto: string; unidad: string; cliente_id: string | null
    es_descarte: boolean; cantidad: number; precio_unitario: number | null
    clientes: { nombre: string; tipo: string } | null
    entornos: { nombre: string; tipo: string } | null
  }[]) {
    const key = `${d.entorno_id}|${d.producto}|${d.es_descarte ? "__desc__" : (d.cliente_id ?? "__none__")}`
    const monto = d.precio_unitario ? d.cantidad * d.precio_unitario : 0

    if (!map.has(key)) {
      map.set(key, {
        entorno_id: d.entorno_id,
        entorno_nombre: d.entornos?.nombre ?? "—",
        entorno_tipo: d.entornos?.tipo ?? "",
        producto: d.producto,
        unidad: d.unidad,
        cliente_nombre: d.es_descarte ? "Descarte" : (d.clientes?.nombre ?? "Sin cliente"),
        cliente_tipo: d.es_descarte ? "descarte" : (d.clientes?.tipo ?? null),
        es_descarte: d.es_descarte,
        total_cantidad: 0,
        total_monto: 0,
      })
    }
    const row = map.get(key)!
    row.total_cantidad += d.cantidad
    row.total_monto += monto
  }

  return [...map.values()].sort((a, b) =>
    a.entorno_nombre !== b.entorno_nombre
      ? a.entorno_nombre.localeCompare(b.entorno_nombre)
      : a.producto !== b.producto
        ? a.producto.localeCompare(b.producto)
        : b.total_cantidad - a.total_cantidad
  )
}

export async function getResumenDistribucionesMes(escuelaId: string) {
  const supabase = await createClient()

  const inicioMes = new Date()
  inicioMes.setDate(1)
  const inicioMesStr = inicioMes.toISOString().split("T")[0]

  const { data } = await supabase
    .from("distribuciones")
    .select("cantidad, precio_unitario, es_descarte")
    .eq("escuela_id", escuelaId)
    .gte("fecha", inicioMesStr)

  const rows = (data ?? []) as { cantidad: number; precio_unitario: number | null; es_descarte: boolean }[]
  const salidas = rows.filter((r) => !r.es_descarte)

  return {
    totalSalidas: salidas.length,
    montoFacturado: salidas.reduce((s, r) => s + (r.precio_unitario ? r.cantidad * r.precio_unitario : 0), 0),
  }
}

export async function getResumenGeneral(escuelaId: string) {
  const supabase = await createClient()

  const inicioMes = new Date()
  inicioMes.setDate(1)
  const inicioMesStr = inicioMes.toISOString().split("T")[0]

  const [
    { count: entornosCount },
    { count: alumnosCount },
    { count: movimientosMesCount },
    { count: actividadesCount },
    { count: integracionesCount },
  ] = await Promise.all([
    supabase.from("entornos").select("*", { count: "exact", head: true }).eq("escuela_id", escuelaId).eq("activo", true),
    supabase.from("alumnos").select("*", { count: "exact", head: true }).eq("escuela_id", escuelaId).eq("activo", true),
    supabase.from("movimientos").select("*", { count: "exact", head: true }).eq("escuela_id", escuelaId).gte("fecha", inicioMesStr),
    supabase.from("actividades").select("*", { count: "exact", head: true }).eq("escuela_id", escuelaId),
    supabase.from("integraciones_curriculares").select("*", { count: "exact", head: true }).eq("escuela_id", escuelaId),
  ])

  const { count: stockAlertaCount } = await supabase
    .from("stock")
    .select("*", { count: "exact", head: true })
    .eq("escuela_id", escuelaId)
    .lt("cantidad", 5)
    .gt("cantidad", 0)

  return {
    entornos: entornosCount ?? 0,
    alumnos: alumnosCount ?? 0,
    movimientosMes: movimientosMesCount ?? 0,
    actividades: actividadesCount ?? 0,
    integraciones: integracionesCount ?? 0,
    stockAlerta: stockAlertaCount ?? 0,
  }
}

export interface DashboardEntornoStat {
  entorno_id: string
  nombre: string
  tipo: string
  stat_label: string
  stat_valor: number | null
  stat_unidad: string
  ultima_actividad: string | null
}

export async function getDashboardResumenEntornos(
  escuelaId: string,
  cicloId: string | null
): Promise<DashboardEntornoStat[]> {
  const supabase = await createClient()

  const { data: entornos } = await supabase
    .from("entornos")
    .select("id, nombre, tipo")
    .eq("escuela_id", escuelaId)
    .eq("activo", true)
    .order("tipo")

  if (!entornos?.length) return []

  const inicioMes = new Date()
  inicioMes.setDate(1)
  const inicioMesStr = inicioMes.toISOString().split("T")[0]

  type Entorno = { id: string; nombre: string; tipo: string }
  const byTipo: Record<string, Entorno[]> = {}
  for (const e of entornos as Entorno[]) {
    if (!byTipo[e.tipo]) byTipo[e.tipo] = []
    byTipo[e.tipo].push(e)
  }

  const stats = new Map<string, DashboardEntornoStat>(
    (entornos as Entorno[]).map((e) => [e.id, {
      entorno_id: e.id,
      nombre: e.nombre,
      tipo: e.tipo,
      stat_label: "Sin actividad",
      stat_valor: null,
      stat_unidad: "",
      ultima_actividad: null,
    }])
  )

  const queries: Promise<void>[] = []

  if (byTipo.tambo) {
    const ids = byTipo.tambo.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("tambo_produccion").select("entorno_id, litros, fecha").in("entorno_id", ids).gte("fecha", inicioMesStr)
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const rows = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { litros: number; fecha: string }[]
        const litros = rows.reduce((s, r) => s + r.litros, 0)
        const ultima = rows.reduce((max, r) => (r.fecha > max ? r.fecha : max), "")
        const s = stats.get(id)!
        s.stat_label = "Litros este mes"; s.stat_valor = litros; s.stat_unidad = "L"; s.ultima_actividad = ultima || null
      }
    })())
  }

  if (byTipo.porcinos) {
    const ids = byTipo.porcinos.map((e) => e.id)
    queries.push((async () => {
      const { data } = await supabase.from("porcinos_animales").select("entorno_id, activo").in("entorno_id", ids).eq("activo", true)
      const { data: repro } = await supabase.from("porcinos_reproduccion").select("entorno_id, fecha_servicio").in("entorno_id", ids).gte("fecha_servicio", inicioMesStr)
      for (const id of ids) {
        const animales = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id).length
        const servicios = (repro ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id)
        const ultima = servicios.reduce((max: string, r: { fecha_servicio: string | null }) => (r.fecha_servicio && r.fecha_servicio > max ? r.fecha_servicio : max), "")
        const s = stats.get(id)!
        s.stat_label = "Animales activos"; s.stat_valor = animales; s.stat_unidad = "cab."; s.ultima_actividad = ultima || null
      }
    })())
  }

  if (byTipo.avicola_postura) {
    const ids = byTipo.avicola_postura.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("postura_produccion").select("entorno_id, huevos_totales, fecha").in("entorno_id", ids).gte("fecha", inicioMesStr)
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const rows = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { huevos_totales: number; fecha: string }[]
        const huevos = rows.reduce((s, r) => s + r.huevos_totales, 0)
        const ultima = rows.reduce((max, r) => (r.fecha > max ? r.fecha : max), "")
        const s = stats.get(id)!
        s.stat_label = "Huevos este mes"; s.stat_valor = huevos; s.stat_unidad = "u."; s.ultima_actividad = ultima || null
      }
    })())
  }

  if (byTipo.avicola_parrillero) {
    const ids = byTipo.avicola_parrillero.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("parrillero_lotes").select("entorno_id, cantidad_inicial, estado").in("entorno_id", ids).eq("estado", "activo")
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const lotes = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { cantidad_inicial: number }[]
        const aves = lotes.reduce((s, l) => s + l.cantidad_inicial, 0)
        const s = stats.get(id)!
        s.stat_label = "Aves en lotes activos"; s.stat_valor = aves; s.stat_unidad = "aves"; s.ultima_actividad = null
      }
    })())
  }

  if (byTipo.huerta) {
    const ids = byTipo.huerta.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("huerta_cosechas").select("entorno_id, kg_cosechados, fecha").in("entorno_id", ids).gte("fecha", inicioMesStr)
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const rows = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { kg_cosechados: number; fecha: string }[]
        const kg = rows.reduce((s, r) => s + r.kg_cosechados, 0)
        const ultima = rows.reduce((max, r) => (r.fecha > max ? r.fecha : max), "")
        const s = stats.get(id)!
        s.stat_label = "Kg cosechados"; s.stat_valor = kg; s.stat_unidad = "kg"; s.ultima_actividad = ultima || null
      }
    })())
  }

  if (byTipo.apicola) {
    const ids = byTipo.apicola.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("apicola_revisiones").select("entorno_id, fecha").in("entorno_id", ids).gte("fecha", inicioMesStr)
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const rows = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { fecha: string }[]
        const ultima = rows.reduce((max, r) => (r.fecha > max ? r.fecha : max), "")
        const s = stats.get(id)!
        s.stat_label = "Revisiones este mes"; s.stat_valor = rows.length; s.stat_unidad = ""; s.ultima_actividad = ultima || null
      }
    })())
  }

  if (byTipo.agricultura) {
    const ids = byTipo.agricultura.map((e) => e.id)
    queries.push((async () => {
      let q = supabase.from("agricultura_labores").select("entorno_id, fecha").in("entorno_id", ids).gte("fecha", inicioMesStr)
      if (cicloId) q = q.eq("ciclo_lectivo_id", cicloId)
      const { data } = await q
      for (const id of ids) {
        const rows = (data ?? []).filter((r: { entorno_id: string }) => r.entorno_id === id) as { fecha: string }[]
        const ultima = rows.reduce((max, r) => (r.fecha > max ? r.fecha : max), "")
        const s = stats.get(id)!
        s.stat_label = "Labores este mes"; s.stat_valor = rows.length; s.stat_unidad = ""; s.ultima_actividad = ultima || null
      }
    })())
  }

  await Promise.all(queries)
  return [...stats.values()]
}
