import { createClient } from "@/lib/supabase/server"

export interface MenuComedor {
  id: string
  fecha: string
  tipo: string
  descripcion: string
  observaciones: string | null
}

export interface MenuPlantilla {
  id: string
  dia_semana: number   // 0=Lun … 4=Vie
  tipo: string
  descripcion: string
  observaciones: string | null
}

export interface InsumoComedor {
  fecha: string
  producto: string
  cantidad: number
  unidad: string
  precio_unitario: number | null
  entorno_nombre: string
  entorno_tipo: string
}

export async function getMenuPlantilla(escuelaId: string): Promise<MenuPlantilla[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("menu_plantilla")
    .select("id, dia_semana, tipo, descripcion, observaciones")
    .eq("escuela_id", escuelaId)
    .order("dia_semana")
    .order("tipo")
  return (data ?? []) as unknown as MenuPlantilla[]
}

export async function getMenuSemana(
  escuelaId: string,
  fechaInicio: string,
  fechaFin: string
): Promise<MenuComedor[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("menu_comedor")
    .select("id, fecha, tipo, descripcion, observaciones")
    .eq("escuela_id", escuelaId)
    .gte("fecha", fechaInicio)
    .lte("fecha", fechaFin)
    .order("fecha")
    .order("tipo")
  return (data ?? []) as unknown as MenuComedor[]
}

export async function getInsumosSemana(
  escuelaId: string,
  fechaInicio: string,
  fechaFin: string
): Promise<InsumoComedor[]> {
  const supabase = await createClient()

  // Fuente 1: distribuciones con cliente_id tipo "comedor"
  const { data: clientes } = await supabase
    .from("clientes")
    .select("id")
    .eq("escuela_id", escuelaId)
    .eq("tipo", "comedor")
  const clienteIds = ((clientes ?? []) as { id: string }[]).map((c) => c.id)

  const [distClienteData, distEspecialData, movData] = await Promise.all([
    // distribuciones via cliente comedor
    clienteIds.length
      ? supabase
          .from("distribuciones")
          .select("fecha, producto, cantidad, unidad, precio_unitario, entornos(nombre, tipo)")
          .eq("escuela_id", escuelaId)
          .in("cliente_id", clienteIds)
          .gte("fecha", fechaInicio)
          .lte("fecha", fechaFin)
          .order("fecha")
          .then((r) => r.data ?? [])
      : Promise.resolve([]),

    // distribuciones via destino_especial = 'comedor' (InlineDistribucionForm)
    supabase
      .from("distribuciones")
      .select("fecha, producto, cantidad, unidad, precio_unitario, entornos(nombre, tipo)")
      .eq("escuela_id", escuelaId)
      .eq("destino_especial", "comedor")
      .gte("fecha", fechaInicio)
      .lte("fecha", fechaFin)
      .order("fecha")
      .then((r) => r.data ?? []),

    // movimientos con destino_especial = 'comedor' (dialog de movimientos)
    supabase
      .from("movimientos")
      .select("fecha, cantidad, unidad_medida, precio_unitario, productos(nombre), recursos(nombre), entorno_origen_rel:entornos!entorno_origen(nombre, tipo)")
      .eq("escuela_id", escuelaId)
      .eq("destino_especial", "comedor")
      .gte("fecha", fechaInicio)
      .lte("fecha", fechaFin)
      .order("fecha")
      .then((r) => r.data ?? []),
  ])

  type DistRow = { fecha: string; producto: string; cantidad: number; unidad: string; precio_unitario: number | null; entornos: { nombre: string; tipo: string } | null }
  type MovRow  = { fecha: string; cantidad: number; unidad_medida: string; precio_unitario: number | null; productos: { nombre: string } | null; recursos: { nombre: string } | null; entorno_origen_rel: { nombre: string; tipo: string } | null }

  const deDist = ([...distClienteData, ...distEspecialData] as unknown as DistRow[]).map((r) => ({
    fecha: r.fecha,
    producto: r.producto,
    cantidad: r.cantidad,
    unidad: r.unidad,
    precio_unitario: r.precio_unitario,
    entorno_nombre: r.entornos?.nombre ?? "—",
    entorno_tipo: r.entornos?.tipo ?? "",
  }))

  const deMov = (movData as unknown as MovRow[]).map((m) => ({
    fecha: m.fecha,
    producto: (m.productos as { nombre: string } | null)?.nombre ?? (m.recursos as { nombre: string } | null)?.nombre ?? "—",
    cantidad: m.cantidad,
    unidad: m.unidad_medida,
    precio_unitario: m.precio_unitario,
    entorno_nombre: (m.entorno_origen_rel as { nombre: string } | null)?.nombre ?? "—",
    entorno_tipo: (m.entorno_origen_rel as { tipo: string } | null)?.tipo ?? "",
  }))

  return [...deDist, ...deMov].sort((a, b) => a.fecha.localeCompare(b.fecha))
}
