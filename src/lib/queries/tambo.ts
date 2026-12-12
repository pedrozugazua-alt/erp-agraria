import { createClient } from "@/lib/supabase/server"

export interface TamboAnimal {
  id: string
  caravana: string
  nombre: string | null
  sexo: "macho" | "hembra"
  categoria: "vaca_ordeño" | "vaca_seca" | "vaquillona" | "ternero" | "ternera" | "toro" | "recria"
  raza: string | null
  fecha_nacimiento: string | null
  fecha_ingreso: string | null
  activo: boolean
  motivo_baja: string | null
  fecha_baja: string | null
  observaciones: string | null
  // v2: identificación + procedencia
  id_oficial: string | null
  procedencia: string | null
  biotopo: string | null
}

export interface TamboProduccion {
  id: string
  fecha: string
  turno: "mañana" | "tarde" | "total"
  litros: number
  vacas_en_ordeño: number | null
  destino: string | null
  precio_litro: number | null
  observaciones: string | null
}

export interface TamboReproduccion {
  id: string
  madre_id: string | null
  toro_id: string | null
  madre_caravana: string | null
  toro_caravana: string | null
  tipo_servicio: string | null
  fecha_servicio: string | null
  fecha_parto_esperada: string | null
  fecha_parto_real: string | null
  cantidad_terneros: number | null
  sexo_cria: string | null
  fecha_destete: string | null
  observaciones: string | null
  // v2: toro libre + tacto
  toro_nombre: string | null
  tacto_fecha: string | null
  tacto_resultado: string | null
  // v3: pajuela de IA
  pajuela_id: string | null
}

export interface TamboPajuela {
  id: string
  padre_nombre: string
  padre_codigo: string | null
  raza: string | null
  sexado: boolean
  laboratorio: string | null
  dosis_stock: number | null
  codigo_pajuela: string | null
  observaciones: string | null
  activa: boolean
}

export interface TamboSanidad {
  id: string
  animal_id: string | null
  animal_caravana: string | null
  fecha: string
  tipo: string
  descripcion: string
  producto_veterinario: string | null
  dosis: string | null
  observaciones: string | null
  // v2: resultado para tests diagnósticos
  resultado: string | null
}

export interface TamboPesada {
  id: string
  animal_id: string
  fecha: string
  peso_kg: number
  observaciones: string | null
}

export interface TamboIatfProtocolo {
  id: string
  nombre: string
  anio: number | null
  fecha_d0: string | null
  fecha_d8: string | null
  fecha_ia: string | null
  observaciones: string | null
  created_at: string
  animales: TamboIatfAnimal[]
}

export interface TamboIatfAnimal {
  id: string
  protocolo_id: string
  animal_id: string
  animal_caravana: string | null
  toro_nombre: string | null
  tipo_semen: string | null
  tacto_fecha: string | null
  tacto_resultado: string | null
  observaciones: string | null
}

export async function getTamboAnimales(entornoId: string): Promise<TamboAnimal[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_animales")
    .select("id, caravana, nombre, sexo, categoria, raza, fecha_nacimiento, fecha_ingreso, activo, motivo_baja, fecha_baja, observaciones, id_oficial, procedencia, biotopo")
    .eq("entorno_id", entornoId)
    .order("categoria")
    .order("caravana")
  return (data ?? []) as unknown as TamboAnimal[]
}

export async function getTamboProduccion(
  entornoId: string,
  cicloId: string
): Promise<TamboProduccion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_produccion")
    .select("id, fecha, turno, litros, vacas_en_ordeño, destino, precio_litro, observaciones")
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })
    .order("turno")
  return (data ?? []) as unknown as TamboProduccion[]
}

export async function getTamboReproduccion(
  entornoId: string,
  cicloId: string
): Promise<TamboReproduccion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_reproduccion")
    .select(`
      id, madre_id, toro_id, tipo_servicio,
      fecha_servicio, fecha_parto_esperada, fecha_parto_real,
      cantidad_terneros, sexo_cria, fecha_destete, observaciones,
      toro_nombre, tacto_fecha, tacto_resultado, pajuela_id,
      madre:tambo_animales!madre_id(caravana),
      toro:tambo_animales!toro_id(caravana)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha_servicio", { ascending: false })

  return mapReproduccion(data ?? [])
}

export async function getTamboReproduccionEntorno(entornoId: string): Promise<TamboReproduccion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_reproduccion")
    .select(`
      id, madre_id, toro_id, tipo_servicio,
      fecha_servicio, fecha_parto_esperada, fecha_parto_real,
      cantidad_terneros, sexo_cria, fecha_destete, observaciones,
      toro_nombre, tacto_fecha, tacto_resultado, pajuela_id,
      madre:tambo_animales!madre_id(caravana),
      toro:tambo_animales!toro_id(caravana)
    `)
    .eq("entorno_id", entornoId)
    .order("fecha_servicio", { ascending: false })

  return mapReproduccion(data ?? [])
}

function mapReproduccion(data: unknown[]): TamboReproduccion[] {
  return (data as {
    id: string; madre_id: string | null; toro_id: string | null; tipo_servicio: string | null
    fecha_servicio: string | null; fecha_parto_esperada: string | null; fecha_parto_real: string | null
    cantidad_terneros: number | null; sexo_cria: string | null; fecha_destete: string | null
    observaciones: string | null; toro_nombre: string | null
    tacto_fecha: string | null; tacto_resultado: string | null
    pajuela_id: string | null
    madre: { caravana: string } | null; toro: { caravana: string } | null
  }[]).map((r) => ({
    ...r,
    madre_caravana: r.madre?.caravana ?? null,
    toro_caravana: r.toro?.caravana ?? null,
  }))
}

export async function getTamboSanidadEntorno(entornoId: string): Promise<TamboSanidad[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_sanidad")
    .select(`
      id, animal_id, fecha, tipo, descripcion,
      producto_veterinario, dosis, observaciones, resultado,
      animal:tambo_animales(caravana)
    `)
    .eq("entorno_id", entornoId)
    .order("fecha", { ascending: false })

  return mapSanidad(data ?? [])
}

export async function getTamboSanidad(
  entornoId: string,
  cicloId: string
): Promise<TamboSanidad[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_sanidad")
    .select(`
      id, animal_id, fecha, tipo, descripcion,
      producto_veterinario, dosis, observaciones, resultado,
      animal:tambo_animales(caravana)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return mapSanidad(data ?? [])
}

function mapSanidad(data: unknown[]): TamboSanidad[] {
  return (data as {
    id: string; animal_id: string | null; fecha: string; tipo: string; descripcion: string
    producto_veterinario: string | null; dosis: string | null; observaciones: string | null
    resultado: string | null; animal: { caravana: string } | null
  }[]).map((r) => ({
    ...r,
    animal_caravana: r.animal?.caravana ?? null,
  }))
}

export async function getTamboPesadas(entornoId: string): Promise<TamboPesada[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_pesadas")
    .select("id, animal_id, fecha, peso_kg, observaciones")
    .eq("entorno_id", entornoId)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as TamboPesada[]
}

export async function getTamboIatfProtocolos(entornoId: string): Promise<TamboIatfProtocolo[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_iatf_protocolos")
    .select(`
      id, nombre, anio, fecha_d0, fecha_d8, fecha_ia, observaciones, created_at,
      animales:tambo_iatf_animales(
        id, protocolo_id, animal_id, toro_nombre, tipo_semen,
        tacto_fecha, tacto_resultado, observaciones,
        animal:tambo_animales(caravana)
      )
    `)
    .eq("entorno_id", entornoId)
    .order("created_at", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string; nombre: string; anio: number | null; fecha_d0: string | null
    fecha_d8: string | null; fecha_ia: string | null; observaciones: string | null
    created_at: string
    animales: {
      id: string; protocolo_id: string; animal_id: string
      toro_nombre: string | null; tipo_semen: string | null
      tacto_fecha: string | null; tacto_resultado: string | null; observaciones: string | null
      animal: { caravana: string } | null
    }[]
  }[]).map((p) => ({
    ...p,
    animales: p.animales.map((a) => ({
      ...a,
      animal_caravana: a.animal?.caravana ?? null,
    })),
  }))
}

export async function getTamboPajuelas(entornoId: string): Promise<TamboPajuela[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("tambo_pajuelas")
    .select("id, padre_nombre, padre_codigo, raza, sexado, laboratorio, dosis_stock, codigo_pajuela, observaciones, activa")
    .eq("entorno_id", entornoId)
    .order("activa", { ascending: false })
    .order("padre_nombre")
  return (data ?? []) as unknown as TamboPajuela[]
}
