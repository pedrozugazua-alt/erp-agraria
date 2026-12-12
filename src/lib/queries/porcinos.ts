import { createClient } from "@/lib/supabase/server"

export interface PorcinoPiquete {
  id: string
  nombre: string
  capacidad: number | null
  descripcion: string | null
  activo: boolean
}

export interface PorcinoAnimal {
  id: string
  caravana: string
  nombre: string | null
  sexo: "macho" | "hembra"
  categoria: "madre" | "padre" | "lechon" | "recria" | "engorde" | "capón" | "reposicion"
  raza: string | null
  fecha_nacimiento: string | null
  fecha_ingreso: string | null
  piquete_id: string | null
  piquete_nombre: string | null
  activo: boolean
  motivo_baja: string | null
  fecha_baja: string | null
  observaciones: string | null
  ultimo_peso: number | null
  fecha_ultimo_peso: string | null
  madre_id?: string | null
  padre_id?: string | null
  parto_id?: string | null
}

export interface PorcinoPesada {
  id: string
  animal_id: string
  fecha: string
  peso_kg: number
  observaciones: string | null
}

export interface PorcinoReproduccion {
  id: string
  madre_id: string | null
  padre_id: string | null
  madre_caravana: string | null
  padre_caravana: string | null
  fecha_servicio: string | null
  fecha_parto_esperada: string | null
  fecha_parto_real: string | null
  cantidad_nacidos: number | null
  cantidad_nacidos_vivos: number | null
  cantidad_destetados: number | null
  fecha_destete: string | null
  observaciones: string | null
}

export interface PorcinoSanidad {
  id: string
  animal_id: string | null
  piquete_id: string | null
  animal_caravana: string | null
  piquete_nombre: string | null
  fecha: string
  tipo: string
  descripcion: string
  producto_veterinario: string | null
  dosis: string | null
  observaciones: string | null
}

export interface PorcinoAlimentacion {
  id: string
  piquete_id: string | null
  piquete_nombre: string | null
  fecha: string
  tipo_alimento: string
  cantidad_kg: number
  costo_unitario: number | null
  observaciones: string | null
}

export interface PorcinoFaena {
  id: string
  animal_id: string | null
  animal_caravana: string | null
  fecha: string
  peso_vivo_kg: number | null
  peso_canal_kg: number | null
  destino: string | null
  precio_kg: number | null
  monto_total: number | null
  observaciones: string | null
}

export async function getPiquetes(entornoId: string): Promise<PorcinoPiquete[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_piquetes")
    .select("id, nombre, capacidad, descripcion, activo")
    .eq("entorno_id", entornoId)
    .eq("activo", true)
    .order("nombre")
  return (data ?? []) as unknown as PorcinoPiquete[]
}

export async function getAnimales(entornoId: string): Promise<PorcinoAnimal[]> {
  const supabase = await createClient()
  const { data: animales } = await supabase
    .from("porcinos_animales")
    .select(`
      id, caravana, nombre, sexo, categoria, raza,
      fecha_nacimiento, fecha_ingreso, piquete_id, activo,
      motivo_baja, fecha_baja, observaciones,
      madre_id, padre_id, parto_id,
      porcinos_piquetes(nombre)
    `)
    .eq("entorno_id", entornoId)
    .order("categoria")
    .order("caravana")

  if (!animales) return []

  // Obtener última pesada de cada animal
  const ids = animales.map((a) => a.id)
  const { data: pesadas } = ids.length
    ? await supabase
        .from("porcinos_pesadas")
        .select("animal_id, peso_kg, fecha")
        .in("animal_id", ids)
        .order("fecha", { ascending: false })
    : { data: [] }

  // Tomar solo la última pesada por animal
  const ultimaPesada = new Map<string, { peso_kg: number; fecha: string }>()
  for (const p of pesadas ?? []) {
    if (!ultimaPesada.has(p.animal_id)) {
      ultimaPesada.set(p.animal_id, { peso_kg: p.peso_kg, fecha: p.fecha })
    }
  }

  return animales.map((a) => {
    const piq = a.porcinos_piquetes as unknown as { nombre: string } | null
    const ult = ultimaPesada.get(a.id)
    return {
      id: a.id,
      caravana: a.caravana,
      nombre: a.nombre,
      sexo: a.sexo,
      categoria: a.categoria,
      raza: a.raza,
      fecha_nacimiento: a.fecha_nacimiento,
      fecha_ingreso: a.fecha_ingreso,
      piquete_id: a.piquete_id,
      piquete_nombre: piq?.nombre ?? null,
      activo: a.activo,
      motivo_baja: a.motivo_baja,
      fecha_baja: a.fecha_baja,
      observaciones: a.observaciones,
      ultimo_peso: ult?.peso_kg ?? null,
      fecha_ultimo_peso: ult?.fecha ?? null,
      madre_id: (a as unknown as { madre_id: string | null }).madre_id ?? null,
      padre_id: (a as unknown as { padre_id: string | null }).padre_id ?? null,
      parto_id: (a as unknown as { parto_id: string | null }).parto_id ?? null,
    }
  }) as PorcinoAnimal[]
}

export async function getPesadas(animalId: string): Promise<PorcinoPesada[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_pesadas")
    .select("id, animal_id, fecha, peso_kg, observaciones")
    .eq("animal_id", animalId)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as PorcinoPesada[]
}

export async function getReproduccion(
  entornoId: string,
  cicloId: string
): Promise<PorcinoReproduccion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_reproduccion")
    .select(`
      id, madre_id, padre_id,
      fecha_servicio, fecha_parto_esperada, fecha_parto_real,
      cantidad_nacidos, cantidad_nacidos_vivos, cantidad_destetados,
      fecha_destete, observaciones,
      madre:porcinos_animales!madre_id(caravana),
      padre:porcinos_animales!padre_id(caravana)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha_servicio", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string
    madre_id: string | null
    padre_id: string | null
    fecha_servicio: string | null
    fecha_parto_esperada: string | null
    fecha_parto_real: string | null
    cantidad_nacidos: number | null
    cantidad_nacidos_vivos: number | null
    cantidad_destetados: number | null
    fecha_destete: string | null
    observaciones: string | null
    madre: { caravana: string } | null
    padre: { caravana: string } | null
  }[]).map((r) => ({
    ...r,
    madre_caravana: r.madre?.caravana ?? null,
    padre_caravana: r.padre?.caravana ?? null,
  }))
}

export async function getSanidad(
  entornoId: string,
  cicloId: string
): Promise<PorcinoSanidad[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_sanidad")
    .select(`
      id, animal_id, piquete_id, fecha, tipo, descripcion,
      producto_veterinario, dosis, observaciones,
      animal:porcinos_animales(caravana),
      piquete:porcinos_piquetes(nombre)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string
    animal_id: string | null
    piquete_id: string | null
    fecha: string
    tipo: string
    descripcion: string
    producto_veterinario: string | null
    dosis: string | null
    observaciones: string | null
    animal: { caravana: string } | null
    piquete: { nombre: string } | null
  }[]).map((r) => ({
    ...r,
    animal_caravana: r.animal?.caravana ?? null,
    piquete_nombre: r.piquete?.nombre ?? null,
  }))
}

export async function getAlimentacion(
  entornoId: string,
  cicloId: string
): Promise<PorcinoAlimentacion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_alimentacion")
    .select(`
      id, piquete_id, fecha, tipo_alimento, cantidad_kg,
      costo_unitario, observaciones,
      piquete:porcinos_piquetes(nombre)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string
    piquete_id: string | null
    fecha: string
    tipo_alimento: string
    cantidad_kg: number
    costo_unitario: number | null
    observaciones: string | null
    piquete: { nombre: string } | null
  }[]).map((r) => ({
    ...r,
    piquete_nombre: r.piquete?.nombre ?? null,
  }))
}

export async function getPesadasEntorno(entornoId: string): Promise<PorcinoPesada[]> {
  const supabase = await createClient()
  const { data: animales } = await supabase
    .from("porcinos_animales")
    .select("id")
    .eq("entorno_id", entornoId)
  if (!animales?.length) return []
  const ids = animales.map((a) => a.id)
  const { data } = await supabase
    .from("porcinos_pesadas")
    .select("id, animal_id, fecha, peso_kg, observaciones")
    .in("animal_id", ids)
    .order("fecha", { ascending: false })
  return (data ?? []) as unknown as PorcinoPesada[]
}

export async function getReproduccionEntorno(entornoId: string): Promise<PorcinoReproduccion[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_reproduccion")
    .select(`
      id, madre_id, padre_id,
      tipo_servicio,
      fecha_servicio, fecha_parto_esperada, fecha_parto_real,
      cantidad_nacidos, cantidad_nacidos_vivos, cantidad_destetados,
      fecha_destete, observaciones,
      madre:porcinos_animales!madre_id(caravana),
      padre:porcinos_animales!padre_id(caravana)
    `)
    .eq("entorno_id", entornoId)
    .order("fecha_servicio", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string; madre_id: string | null; padre_id: string | null
    tipo_servicio: string
    fecha_servicio: string | null; fecha_parto_esperada: string | null; fecha_parto_real: string | null
    cantidad_nacidos: number | null; cantidad_nacidos_vivos: number | null; cantidad_destetados: number | null
    fecha_destete: string | null; observaciones: string | null
    madre: { caravana: string } | null; padre: { caravana: string } | null
  }[]).map((r) => ({
    ...r,
    madre_caravana: r.madre?.caravana ?? null,
    padre_caravana: r.padre?.caravana ?? null,
  }))
}

export async function getSanidadEntorno(entornoId: string): Promise<PorcinoSanidad[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_sanidad")
    .select(`
      id, animal_id, piquete_id, fecha, tipo, descripcion,
      producto_veterinario, dosis, observaciones,
      animal:porcinos_animales(caravana),
      piquete:porcinos_piquetes(nombre)
    `)
    .eq("entorno_id", entornoId)
    .order("fecha", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string; animal_id: string | null; piquete_id: string | null; fecha: string
    tipo: string; descripcion: string; producto_veterinario: string | null
    dosis: string | null; observaciones: string | null
    animal: { caravana: string } | null; piquete: { nombre: string } | null
  }[]).map((r) => ({
    ...r,
    animal_caravana: r.animal?.caravana ?? null,
    piquete_nombre: r.piquete?.nombre ?? null,
  }))
}

export async function getFaenas(
  entornoId: string,
  cicloId: string
): Promise<PorcinoFaena[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from("porcinos_faenas")
    .select(`
      id, animal_id, fecha, peso_vivo_kg, peso_canal_kg,
      destino, precio_kg, monto_total, observaciones,
      animal:porcinos_animales(caravana)
    `)
    .eq("entorno_id", entornoId)
    .eq("ciclo_lectivo_id", cicloId)
    .order("fecha", { ascending: false })

  return ((data ?? []) as unknown as {
    id: string
    animal_id: string | null
    fecha: string
    peso_vivo_kg: number | null
    peso_canal_kg: number | null
    destino: string | null
    precio_kg: number | null
    monto_total: number | null
    observaciones: string | null
    animal: { caravana: string } | null
  }[]).map((r) => ({
    ...r,
    animal_caravana: r.animal?.caravana ?? null,
  }))
}
