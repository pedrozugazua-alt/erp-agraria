import type { DashboardDirectivo } from "@/lib/queries/dashboard-directivo"
import type { AlertaAlumno } from "@/lib/queries/alertas"

/**
 * Panel de excepciones.
 *
 * El dashboard respondía "¿cuántos alumnos hay?". La pregunta real de la
 * directora es "¿qué falta y quién lo debe?". Acá se consolidan las distintas
 * fuentes (carga de notas, alumnos en riesgo, producción sin registrar, stock,
 * tareas vencidas) en UNA lista ordenada por urgencia, en vez de cinco tarjetas
 * paralelas donde todo pesa igual.
 *
 * No consulta la base: recibe lo que las páginas ya traen y lo prioriza.
 */

export type Severidad = "riesgo" | "atencion" | "info"

export interface Excepcion {
  id: string
  /** Qué pasa. Se lee solo, sin contexto extra. */
  titulo: string
  /** Dónde: curso, entorno, responsable. */
  donde: string
  /** Magnitud: días de atraso, cantidad de alumnos. Se muestra a la derecha. */
  metrica?: string
  severidad: Severidad
  href?: string
  /**
   * Orden interno. Más alto = más arriba. Combina severidad con magnitud, para
   * que "9 días sin registrar" gane a "2 días sin registrar".
   */
  peso: number
}

const PESO_BASE: Record<Severidad, number> = {
  riesgo: 1000,
  atencion: 500,
  info: 100,
}

interface Fuentes {
  panel: DashboardDirectivo | null
  riesgo: { alto: number; medio: number; top: AlertaAlumno[] }
  entornosSinRegistrar: {
    entorno_id: string
    nombre: string
    ultima_actividad: string | null
  }[]
  stockAlerta?: number
  /** Estructural, no el tipo exacto: así acepta TareaProgramada sin acoplarse. */
  tareasVencidas?: {
    id: string
    titulo: string
    entorno_id: string | null
    entornos?: { nombre: string } | null
    fecha_prevista: string
  }[]
  /** Días sin producción a partir de los cuales el entorno pasa a riesgo. */
  diasSinProduccion?: number
}

function diasDesde(fecha: string | null): number | null {
  if (!fecha) return null
  const ms = Date.now() - new Date(fecha + "T12:00:00Z").getTime()
  return Math.round(ms / 86_400_000)
}

export function construirExcepciones({
  panel,
  riesgo,
  entornosSinRegistrar,
  stockAlerta = 0,
  tareasVencidas = [],
  diasSinProduccion = 7,
}: Fuentes): Excepcion[] {
  const out: Excepcion[] = []

  // ── Notas sin cargar. Es lo más urgente: bloquea boletines y cierres.
  if (panel && !panel.sinAsignacion && panel.cargaPendiente.length > 0) {
    for (const d of panel.cargaPendiente.slice(0, 8)) {
      out.push({
        id: `carga-${d.docente_id}`,
        titulo: `${d.count} ${d.count === 1 ? "materia sin cargar" : "materias sin cargar"}`,
        donde: `${d.docente} · ${d.detalle.slice(0, 2).join(" · ")}`,
        metrica: String(d.count),
        severidad: d.count >= 3 ? "riesgo" : "atencion",
        href: "/configuracion/ventanas-carga",
        peso: PESO_BASE[d.count >= 3 ? "riesgo" : "atencion"] + d.count,
      })
    }
  }

  // ── Producción sin registrar: el dato se pierde si no se carga el mismo día.
  //
  // Ojo con `ultima_actividad`: getDashboardResumenEntornos solo mira desde el
  // 1° del mes, así que un entorno que cargó el mes pasado llega acá con null.
  // Por eso NO decimos "nunca" (sería falso y cambia la decisión de quien lee),
  // sino "sin registros este mes", que es lo que el dato realmente respalda.
  for (const e of entornosSinRegistrar) {
    const d = diasDesde(e.ultima_actividad)
    const sev: Severidad =
      d === null || d >= diasSinProduccion * 2 ? "riesgo" : "atencion"
    out.push({
      id: `entorno-${e.entorno_id}`,
      titulo: "Producción sin registrar",
      donde: e.nombre,
      metrica: d === null ? "este mes" : `${d} d`,
      severidad: sev,
      href: `/cargar/${e.entorno_id}`,
      // Sin fecha no sabemos cuán viejo es: va alto, pero por debajo de un
      // atraso medido y grande, que sí está confirmado.
      peso: PESO_BASE[sev] + (d ?? diasSinProduccion * 3),
    })
  }

  // ── Alumnos en riesgo alto. Los de riesgo medio quedan en /alertas.
  // `top` es solo una muestra (los primeros 12): el total sale de riesgo.alto.
  const altos = riesgo.top.filter((a) => a.nivel === "alto")
  const nAltos = Math.max(riesgo.alto, altos.length)
  if (nAltos > 0) {
    out.push({
      id: "alumnos-riesgo",
      titulo: `${nAltos} ${nAltos === 1 ? "alumno en riesgo alto" : "alumnos en riesgo alto"}`,
      donde: altos
        .slice(0, 3)
        .map((a) => `${a.apellido} (${a.curso_label})`)
        .join(" · "),
      metrica: String(nAltos),
      severidad: "riesgo",
      href: "/alertas",
      peso: PESO_BASE.riesgo + nAltos,
    })
  }
  if (riesgo.medio > 0) {
    out.push({
      id: "alumnos-riesgo-medio",
      titulo: `${riesgo.medio} ${riesgo.medio === 1 ? "alumno en seguimiento" : "alumnos en seguimiento"}`,
      donde: "Riesgo medio · pendientes o inasistencias",
      metrica: String(riesgo.medio),
      severidad: "atencion",
      href: "/alertas",
      peso: PESO_BASE.atencion + riesgo.medio,
    })
  }

  // ── Tareas vencidas del campo (vacunación, IATF, siembra).
  //
  // Se agrupan por entorno en vez de listarse una por una: la escuela arrastra
  // decenas de tareas viejas (protocolos de IATF que quedaron sin cerrar), y
  // veinte filas iguales tapan todo lo demás. Una fila por entorno con la más
  // atrasada dice lo mismo y deja lugar al resto.
  const tareasPorEntorno = new Map<
    string,
    { nombre: string; entornoId: string | null; count: number; masVieja: number }
  >()
  for (const t of tareasVencidas) {
    const key = t.entorno_id ?? "sin-entorno"
    const d = diasDesde(t.fecha_prevista) ?? 0
    const prev = tareasPorEntorno.get(key)
    if (!prev) {
      tareasPorEntorno.set(key, {
        nombre: t.entornos?.nombre ?? "Sin entorno",
        entornoId: t.entorno_id,
        count: 1,
        masVieja: d,
      })
    } else {
      prev.count++
      if (d > prev.masVieja) prev.masVieja = d
    }
  }
  for (const [key, g] of tareasPorEntorno) {
    out.push({
      id: `tareas-${key}`,
      titulo:
        g.count === 1
          ? "1 tarea vencida"
          : `${g.count} tareas vencidas`,
      donde: `${g.nombre} · la más atrasada hace ${g.masVieja} días`,
      metrica: `${g.masVieja} d`,
      severidad: "atencion",
      href: g.entornoId ? `/entornos/${g.entornoId}` : "/entornos",
      // Cuentan como un solo punto: son arrastre histórico, no urgencia de hoy.
      peso: PESO_BASE.atencion + Math.min(g.count, 20),
    })
  }

  // ── Stock bajo mínimo.
  if (stockAlerta > 0) {
    out.push({
      id: "stock",
      titulo: `${stockAlerta} ${stockAlerta === 1 ? "producto bajo mínimo" : "productos bajo mínimo"}`,
      donde: "Stock · menos de 5 unidades",
      metrica: String(stockAlerta),
      severidad: "atencion",
      href: "/stock",
      peso: PESO_BASE.atencion + stockAlerta,
    })
  }

  return out.sort((a, b) => b.peso - a.peso)
}
