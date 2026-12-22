import { createClient } from "@/lib/supabase/server"
import { DESTINOS_FIJOS, type OpcionDestino } from "@/lib/carga-diaria-config"

// Vista "Chiquero": el ciclo completo de porcinos en palabras simples.
// Lee las mismas tablas de siempre (porcinos_animales, _reproduccion, _sanidad,
// _faenas); no hay schema nuevo.

export interface Animal {
  id: string
  caravana: string
  nombre: string | null
  categoria: string
  sexo: string
  fecha_nacimiento: string | null
  madre_id: string | null
  parto_id: string | null
  activo: boolean
  motivo_baja: string | null
  fecha_baja: string | null
  observaciones: string | null
}

export interface Ciclo {
  id: string
  madre_id: string
  padre_id: string | null
  fecha_servicio: string | null
  fecha_parto_esperada: string | null
  fecha_parto_real: string | null
  cantidad_nacidos_vivos: number | null
  cantidad_nacidos: number | null
  fecha_destete: string | null
  cantidad_destetados: number | null
  peso_promedio_destete: number | null
  resultado_diagnostico: string | null
  observaciones: string | null
}

export interface EstadoMadre {
  animal: Animal
  estado: "preñada" | "con_cria" | "vacia" | "servida"
  texto: string
  /** Días que faltan para el parto (preñada) o días de los lechones (con cría). */
  dias: number | null
  ciclo: Ciclo | null
  /** Tiene lechones al pie (parto sin destetar). */
  conCria: boolean
  /** Tiene un servicio abierto (servida o preñada), aunque esté con cría. */
  servida: boolean
  /** Cada ciclo (servicio → parto → destete) contado en palabras, del más nuevo al más viejo. */
  historial: { id: string; fecha: string; texto: string; tono: "exito" | "atencion" | "riesgo" | "neutral" | "info"; tieneParto: boolean; tieneServicio: boolean }[]
}

export interface Camada {
  partoId: string
  madre: Animal | null
  fecha: string
  vivos: Animal[]
  bajas: Animal[]
  destetada: boolean
  diasDeVida: number
}

export type TipoEvento = "parto" | "servicio" | "destete" | "baja" | "sanidad" | "faena" | "alta"

export interface Evento {
  /** Clave para editar/borrar: tipo + id (o grupo). */
  key: string
  tipo: TipoEvento
  fecha: string
  titulo: string
  detalle: string
  /** ids que el borrado/edición necesita */
  ref: string
  editable: boolean
  datos?: Record<string, string | number | null>
}

export interface Chiquero {
  conteos: { madres: number; padrillos: number; lechones: number; recria: number; engorde: number; total: number }
  madres: EstadoMadre[]
  padrillos: Animal[]
  camadas: Camada[]
  otros: Animal[]
  activos: Animal[]
  eventos: Evento[]
  destinos: OpcionDestino[]
}

const DIA = 86_400_000
const dias = (desde: string, hasta = new Date()) => Math.round((hasta.getTime() - new Date(desde + "T12:00:00").getTime()) / DIA)
const dd = (n: number) => `${n} día${n === 1 ? "" : "s"}`
const fmt = (f: string) => new Date(f + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })
/** Saca la marca interna de grupo "[g:xxxx]" de las observaciones. */
export const limpiarObs = (o: string | null) => (o ?? "").replace(/\[g:[a-z0-9-]+\]\s*/i, "").trim() || null
const grupoDe = (o: string | null) => (o ?? "").match(/\[g:([a-z0-9-]+)\]/i)?.[1] ?? null

export const MOTIVOS_BAJA: Record<string, string> = {
  murio: "Murió", aplastado: "Aplastado", enfermedad: "Enfermedad", venta: "Vendido en pie",
  faena: "Faenado", descarte: "Descarte", baja_manual: "Baja", otro: "Otro",
}
export const CATEGORIAS: Record<string, string> = {
  madre: "Madre", padre: "Padrillo", lechon: "Lechón", recria: "Recría", engorde: "Engorde", "capón": "Capón",
}
const etiqueta = (a: Animal) => a.nombre ? `${a.caravana} (${a.nombre})` : a.caravana

export async function getChiquero(escuelaId: string, entornoId: string): Promise<Chiquero> {
  const sb = await createClient()
  const hace120 = new Date(Date.now() - 120 * DIA).toLocaleDateString("en-CA")
  const [an, rep, san, fae, cli, ent] = await Promise.all([
    sb.from("porcinos_animales").select("id, caravana, nombre, categoria, sexo, fecha_nacimiento, madre_id, parto_id, activo, motivo_baja, fecha_baja, observaciones, created_at").eq("entorno_id", entornoId),
    sb.from("porcinos_reproduccion").select("id, madre_id, padre_id, fecha_servicio, fecha_parto_esperada, fecha_parto_real, cantidad_nacidos_vivos, cantidad_nacidos, fecha_destete, cantidad_destetados, peso_promedio_destete, resultado_diagnostico, observaciones, created_at").eq("entorno_id", entornoId).order("created_at", { ascending: false }),
    sb.from("porcinos_sanidad").select("id, animal_id, fecha, tipo, descripcion, producto_veterinario, dosis, observaciones").eq("entorno_id", entornoId).gte("fecha", hace120).order("fecha", { ascending: false }),
    sb.from("porcinos_faenas").select("id, animal_id, fecha, destino, peso_canal_kg, peso_vivo_kg, precio_kg, monto_total, observaciones").eq("entorno_id", entornoId).gte("fecha", hace120).order("fecha", { ascending: false }),
    sb.from("clientes").select("id, nombre, activo").eq("escuela_id", escuelaId).order("nombre"),
    sb.from("entornos").select("id, nombre").eq("escuela_id", escuelaId).eq("activo", true).neq("id", entornoId).order("nombre"),
  ])
  const animales = (an.data ?? []) as (Animal & { created_at: string })[]
  const ciclos = (rep.data ?? []) as (Ciclo & { created_at: string })[]
  const porId = new Map(animales.map((a) => [a.id, a]))
  const activos = animales.filter((a) => a.activo)

  // ── Madres y su momento ──
  // El ciclo "actual" es el de fecha más nueva (parto o servicio), no el último cargado.
  const fechaCiclo = (c: Ciclo) => c.fecha_parto_real ?? c.fecha_servicio ?? ""
  const historialDe = (madreId: string): EstadoMadre["historial"] => ciclos
    .filter((c) => c.madre_id === madreId)
    .sort((a, b) => fechaCiclo(b).localeCompare(fechaCiclo(a)))
    .map((c) => {
      const padre = c.padre_id && porId.get(c.padre_id) ? ` con ${etiqueta(porId.get(c.padre_id)!)}` : ""
      if (c.fecha_parto_real) {
        const hijos = animales.filter((a) => a.parto_id === c.id)
        const vivosHoy = hijos.filter((a) => a.activo).length
        const muertos = (c.cantidad_nacidos ?? 0) - (c.cantidad_nacidos_vivos ?? 0)
        const partes = [
          c.fecha_servicio ? `Servida el ${fmt(c.fecha_servicio)}${padre}` : null,
          `parió el ${fmt(c.fecha_parto_real)}: ${c.cantidad_nacidos_vivos ?? hijos.length} vivos${muertos > 0 ? ` y ${muertos} muerto${muertos === 1 ? "" : "s"}` : ""}`,
          c.fecha_destete ? `destetó ${c.cantidad_destetados ?? vivosHoy} el ${fmt(c.fecha_destete)}` : hijos.length ? `hoy quedan ${vivosHoy} con la madre` : null,
        ].filter(Boolean)
        const t = partes.join(" · ")
        return { id: c.id, fecha: fechaCiclo(c), texto: t.charAt(0).toUpperCase() + t.slice(1), tono: c.fecha_destete ? "neutral" : "info", tieneParto: true, tieneServicio: !!c.fecha_servicio }
      }
      const desde = c.fecha_servicio ? dias(c.fecha_servicio) : 0
      if (c.resultado_diagnostico === "repitio_celo") return { id: c.id, fecha: fechaCiclo(c), texto: `Servida el ${fmt(c.fecha_servicio!)}${padre} · repitió celo (no quedó preñada)`, tono: "neutral", tieneParto: false, tieneServicio: true }
      const esp = c.fecha_parto_esperada
      if (esp && dias(esp) > 10) return { id: c.id, fecha: fechaCiclo(c), texto: `Servida el ${fmt(c.fecha_servicio!)}${padre} · debía parir el ${fmt(esp)} y no se anotó el parto`, tono: "riesgo", tieneParto: false, tieneServicio: true }
      return { id: c.id, fecha: fechaCiclo(c), texto: `Servida el ${fmt(c.fecha_servicio!)}${padre}${esp ? ` · pare cerca del ${fmt(esp)}${dias(esp) <= 0 ? ` (en ${dd(-dias(esp))})` : " (ya está en fecha)"}` : ""}${desde < 21 ? " · mirar si repite celo" : ""}`, tono: desde < 21 ? "atencion" : "exito", tieneParto: false, tieneServicio: true }
    })

  const madres: EstadoMadre[] = activos.filter((a) => a.categoria === "madre").map((m) => {
    const ciclo = [...ciclos].filter((c) => c.madre_id === m.id).sort((a, b) => fechaCiclo(b).localeCompare(fechaCiclo(a)))[0] ?? null
    const historial = historialDe(m.id)
    const suyos = ciclos.filter((c) => c.madre_id === m.id)
    const partoAbierto = suyos.filter((c) => c.fecha_parto_real && !c.fecha_destete).sort((a, b) => b.fecha_parto_real!.localeCompare(a.fecha_parto_real!))[0]
    const servicioAbierto = suyos.find((c) => c.fecha_servicio && !c.fecha_parto_real && c.resultado_diagnostico !== "repitio_celo" && c.resultado_diagnostico !== "vacia"
      && (!partoAbierto || c.fecha_servicio > partoAbierto.fecha_parto_real!))
    const base = estadoDe(m, ciclo)
    // Con cría y servida a la vez: se cuentan las dos cosas
    if (partoAbierto && servicioAbierto) {
      const vivos = activos.filter((a) => a.parto_id === partoAbierto.id).length
      const ds = dias(servicioAbierto.fecha_servicio!)
      base.texto = `Con cría (${vivos} lechones, día ${dias(partoAbierto.fecha_parto_real!)}) y servida hace ${ds} días${ds < 21 ? ": mirar si repite celo" : servicioAbierto.fecha_parto_esperada ? ` · pare cerca del ${fmt(servicioAbierto.fecha_parto_esperada)}` : ""}`
    }
    return { ...base, conCria: !!partoAbierto, servida: !!servicioAbierto, historial }
  })

  function estadoDe(m: Animal, ciclo: Ciclo | null): Omit<EstadoMadre, "historial" | "conCria" | "servida"> {
    if (ciclo?.fecha_parto_real && !ciclo.fecha_destete) {
      const d = dias(ciclo.fecha_parto_real)
      const vivos = activos.filter((a) => a.parto_id === ciclo.id).length
      return { animal: m, estado: "con_cria", dias: d, ciclo, texto: `Con cría: ${vivos} lechones, día ${d}` }
    }
    if (ciclo?.fecha_servicio && !ciclo.fecha_parto_real && ciclo.resultado_diagnostico !== "repitio_celo" && ciclo.resultado_diagnostico !== "vacia") {
      const esperado = ciclo.fecha_parto_esperada
      const faltan = esperado ? -dias(esperado) : null
      const desdeServicio = dias(ciclo.fecha_servicio)
      if (desdeServicio < 21) return { animal: m, estado: "servida", dias: 21 - desdeServicio, ciclo, texto: `Servida hace ${desdeServicio} días: mirar si repite celo` }
      return { animal: m, estado: "preñada", dias: faltan, ciclo, texto: faltan == null ? "Preñada" : faltan >= 0 ? `Preñada: pare en ${dd(faltan)} (${fmt(esperado!)})` : `Preñada: ya debía parir (${fmt(esperado!)})` }
    }
    return { animal: m, estado: "vacia", dias: null, ciclo, texto: ciclo?.fecha_destete ? `Vacía: destetó el ${fmt(ciclo.fecha_destete)}` : ciclo?.resultado_diagnostico === "repitio_celo" ? "Vacía: repitió celo, hay que volver a servirla" : "Vacía" }
  }

  // ── Camadas sin destetar (o destetadas hace poco) ──
  const camadas: Camada[] = ciclos
    .filter((c) => c.fecha_parto_real && dias(c.fecha_parto_real) <= 120)
    .map((c) => {
      const hijos = animales.filter((a) => a.parto_id === c.id)
      return {
        partoId: c.id, madre: porId.get(c.madre_id) ?? null, fecha: c.fecha_parto_real!,
        vivos: hijos.filter((a) => a.activo), bajas: hijos.filter((a) => !a.activo),
        destetada: !!c.fecha_destete, diasDeVida: dias(c.fecha_parto_real!),
      }
    })
    .filter((c) => c.vivos.length > 0 || !c.destetada)

  const enCamada = new Set(camadas.filter((c) => !c.destetada).flatMap((c) => c.vivos.map((a) => a.id)))
  const otros = activos.filter((a) => !["madre", "padre"].includes(a.categoria) && !enCamada.has(a.id))

  // ── Eventos (lo que pasó) ──
  const ev: Evento[] = []
  for (const c of ciclos) {
    const madre = porId.get(c.madre_id)
    const nombre = madre ? etiqueta(madre) : "cerda"
    if (c.fecha_servicio) ev.push({
      key: `servicio:${c.id}`, tipo: "servicio", fecha: c.fecha_servicio, ref: c.id, editable: true,
      titulo: c.resultado_diagnostico === "repitio_celo" ? `Servicio a ${nombre} · repitió celo` : `Servicio a ${nombre}`,
      detalle: c.padre_id && porId.get(c.padre_id) ? `Padrillo ${etiqueta(porId.get(c.padre_id)!)}` : "Sin padrillo anotado",
      datos: { fecha: c.fecha_servicio, padre_id: c.padre_id },
    })
    if (c.fecha_parto_real) {
      const hijos = animales.filter((a) => a.parto_id === c.id)
      ev.push({
        key: `parto:${c.id}`, tipo: "parto", fecha: c.fecha_parto_real, ref: c.id, editable: true,
        titulo: `Parió ${nombre}`,
        detalle: `${c.cantidad_nacidos_vivos ?? hijos.length} nacieron vivos${c.cantidad_nacidos && c.cantidad_nacidos_vivos != null && c.cantidad_nacidos > c.cantidad_nacidos_vivos ? ` · ${c.cantidad_nacidos - c.cantidad_nacidos_vivos} muertos` : ""}`,
        datos: { fecha: c.fecha_parto_real, muertos: (c.cantidad_nacidos ?? 0) - (c.cantidad_nacidos_vivos ?? 0) },
      })
    }
    if (c.fecha_destete) ev.push({
      key: `destete:${c.id}`, tipo: "destete", fecha: c.fecha_destete, ref: c.id, editable: false,
      titulo: `Destete de la camada de ${nombre}`,
      detalle: `${c.cantidad_destetados ?? "—"} destetados${c.peso_promedio_destete ? ` · ${c.peso_promedio_destete} kg promedio` : ""}`,
    })
  }
  for (const a of animales) {
    if (!a.activo && a.fecha_baja && a.motivo_baja !== "faena" && a.motivo_baja !== "venta" && dias(a.fecha_baja) <= 120) ev.push({
      key: `baja:${a.id}`, tipo: "baja", fecha: a.fecha_baja, ref: a.id, editable: true,
      titulo: `Baja: ${CATEGORIAS[a.categoria]?.toLowerCase() ?? "animal"} ${etiqueta(a)}`,
      detalle: `${MOTIVOS_BAJA[a.motivo_baja ?? "baja_manual"] ?? a.motivo_baja}${limpiarObs(a.observaciones) ? ` · ${limpiarObs(a.observaciones)}` : ""}`,
      datos: { fecha: a.fecha_baja, motivo: a.motivo_baja },
    })
  }
  // Sanidad agrupada (un tratamiento a varios animales = un evento)
  const sanGrupos = new Map<string, { filas: typeof san.data; }>()
  for (const s of (san.data ?? []) as { id: string; animal_id: string | null; fecha: string; tipo: string; descripcion: string; producto_veterinario: string | null; dosis: string | null; observaciones: string | null }[]) {
    const g = grupoDe(s.observaciones) ?? s.id
    const x = sanGrupos.get(g) ?? { filas: [] }
    x.filas!.push(s as never)
    sanGrupos.set(g, x)
  }
  for (const [g, { filas }] of sanGrupos) {
    const f = filas![0] as unknown as { fecha: string; tipo: string; descripcion: string; producto_veterinario: string | null; dosis: string | null }
    ev.push({
      key: `sanidad:${g}`, tipo: "sanidad", fecha: f.fecha, ref: g, editable: true,
      titulo: `${f.tipo === "desparasitacion" ? "Desparasitación" : f.tipo === "vacunacion" ? "Vacunación" : "Tratamiento"}: ${f.descripcion}`,
      detalle: `${filas!.length} animal${filas!.length > 1 ? "es" : ""}${f.producto_veterinario ? ` · ${f.producto_veterinario}` : ""}${f.dosis ? ` · ${f.dosis}` : ""}`,
      datos: { fecha: f.fecha, producto: f.producto_veterinario, dosis: f.dosis, descripcion: f.descripcion },
    })
  }
  // Faenas / ventas agrupadas
  const faeGrupos = new Map<string, { id: string; animal_id: string | null; fecha: string; destino: string | null; peso_canal_kg: number | null; monto_total: number | null; observaciones: string | null }[]>()
  for (const f of (fae.data ?? []) as { id: string; animal_id: string | null; fecha: string; destino: string | null; peso_canal_kg: number | null; monto_total: number | null; observaciones: string | null }[]) {
    const g = grupoDe(f.observaciones) ?? f.id
    faeGrupos.set(g, [...(faeGrupos.get(g) ?? []), f])
  }
  for (const [g, filas] of faeGrupos) {
    const kg = filas.reduce((s, f) => s + Number(f.peso_canal_kg ?? 0), 0)
    const monto = filas.reduce((s, f) => s + Number(f.monto_total ?? 0), 0)
    const enPie = filas[0].destino === "venta_en_pie"
    ev.push({
      key: `faena:${g}`, tipo: "faena", fecha: filas[0].fecha, ref: g, editable: false,
      titulo: `${enPie ? "Venta en pie" : "Faena"}: ${filas.length} animal${filas.length > 1 ? "es" : ""}`,
      detalle: [limpiarObs(filas[0].observaciones), kg ? `${kg} kg` : null, monto ? `$ ${monto.toLocaleString("es-AR")}` : null, filas.map((f) => f.animal_id && porId.get(f.animal_id) ? etiqueta(porId.get(f.animal_id)!) : null).filter(Boolean).join(", ")].filter(Boolean).join(" · "),
    })
  }
  for (const a of animales) {
    if (!a.parto_id && dias(a.created_at.slice(0, 10)) <= 120) ev.push({
      key: `alta:${a.id}`, tipo: "alta", fecha: a.created_at.slice(0, 10), ref: a.id, editable: false,
      titulo: `Entró: ${CATEGORIAS[a.categoria]?.toLowerCase() ?? "animal"} ${etiqueta(a)}`, detalle: a.sexo === "hembra" ? "Hembra" : a.sexo === "macho" ? "Macho" : "",
    })
  }
  ev.sort((x, y) => y.fecha.localeCompare(x.fecha))

  // Destinos para faena/venta (como en la carga diaria)
  const destinos: OpcionDestino[] = [
    ...DESTINOS_FIJOS.map((f) => ({ ...f, ultimoPrecio: null, usos: 0 })),
    ...((cli.data ?? []) as { id: string; nombre: string; activo: boolean | null }[]).filter((c) => c.activo !== false).map((c) => ({ clave: `cliente:${c.id}`, label: c.nombre, ultimoPrecio: null, usos: 0 })),
    ...((ent.data ?? []) as { id: string; nombre: string }[]).map((e) => ({ clave: `entorno:${e.id}`, label: `${e.nombre} (otro entorno)`, ultimoPrecio: null, usos: 0 })),
  ]

  const cuenta = (cat: string) => activos.filter((a) => a.categoria === cat).length
  return {
    conteos: { madres: cuenta("madre"), padrillos: cuenta("padre"), lechones: cuenta("lechon"), recria: cuenta("recria"), engorde: cuenta("engorde") + cuenta("capón"), total: activos.length },
    madres: madres.sort((a, b) => ({ con_cria: 0, preñada: 1, servida: 2, vacia: 3 }[a.estado] - { con_cria: 0, preñada: 1, servida: 2, vacia: 3 }[b.estado])),
    padrillos: activos.filter((a) => a.categoria === "padre"),
    camadas: camadas.filter((c) => !c.destetada),
    otros,
    activos,
    eventos: ev.slice(0, 80),
    destinos,
  }
}
