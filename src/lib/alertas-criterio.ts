// Criterio de las alertas de trayectoria (Crítico / En observación / Sin alertas).
// Lo configura la escuela (escuela_config.config.alertas); compartido entre el
// servidor (queries/alertas) y la vista previa en vivo del panel de ajuste.

/** Quién ajusta el criterio de alertas (dirección, EOE, jefes de área). */
export const AJUSTAN_ALERTAS = ["directora", "director_provincial", "inspector", "jefe_area", "equipo_orientacion"]

export interface CriterioAlertas {
  /** % de faltas para "crítico" por sí solo. */
  faltasCritico: number
  /** % de faltas para "en observación". */
  faltasObservacion: number
  /** Materias desaprobadas (promedio < 7) que cuentan como señal grave. */
  desaprobadasGrave: number
  /** Materias desaprobadas para "en observación" (0 = no cuenta). */
  desaprobadasObservacion: number
  /** Valoraciones TED (discontinua) que cuentan como señal grave (0 = no cuenta). */
  tedGrave: number
  /** Valoraciones TEP (en proceso) que cuentan como señal grave (0 = no cuenta). */
  tepGrave: number
  /** Valoraciones TEP para "en observación" (0 = no cuenta). */
  tepObservacion: number
  /** Recursar alguna materia es señal grave. */
  recursaEsGrave: boolean
  /** Materias adeudadas/pendientes ponen "en observación". */
  pendientesObservan: boolean
  /** Cuántas señales graves juntas hacen "crítico". */
  senalesParaCritico: number
}

export const CRITERIO_DEFAULT: CriterioAlertas = {
  faltasCritico: 20, faltasObservacion: 10,
  desaprobadasGrave: 3, desaprobadasObservacion: 1,
  tedGrave: 1, tepGrave: 4, tepObservacion: 1,
  recursaEsGrave: true, pendientesObservan: true, senalesParaCritico: 2,
}

/** Punto de partida del panel de reglas (cada regla alcanza sola). */
export const CRITERIO_SUGERIDO: CriterioAlertas = {
  faltasCritico: 25, faltasObservacion: 15,
  desaprobadasGrave: 4, desaprobadasObservacion: 2,
  tedGrave: 3, tepGrave: 0, tepObservacion: 3,
  recursaEsGrave: false, pendientesObservan: true, senalesParaCritico: 1,
}

export function normalizarCriterio(x: unknown): CriterioAlertas {
  const o = (x && typeof x === "object" ? x : {}) as Partial<CriterioAlertas>
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d)
  const b = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d)
  const D = CRITERIO_DEFAULT
  return {
    faltasCritico: n(o.faltasCritico, D.faltasCritico), faltasObservacion: n(o.faltasObservacion, D.faltasObservacion),
    desaprobadasGrave: n(o.desaprobadasGrave, D.desaprobadasGrave), desaprobadasObservacion: n(o.desaprobadasObservacion, D.desaprobadasObservacion),
    tedGrave: n(o.tedGrave, D.tedGrave), tepGrave: n(o.tepGrave, D.tepGrave), tepObservacion: n(o.tepObservacion, D.tepObservacion),
    recursaEsGrave: b(o.recursaEsGrave, D.recursaEsGrave), pendientesObservan: b(o.pendientesObservan, D.pendientesObservan),
    senalesParaCritico: Math.max(1, n(o.senalesParaCritico, D.senalesParaCritico)),
  }
}

/** Señales crudas de un alumno. */
export interface SenalesAlumno {
  desaprobadas: number
  recursadas: number
  pendientes: number
  ted: number
  tep: number
  /** % de faltas, o null si no hay asistencia registrada. */
  faltasPct: number | null
}

export type Nivel = "alto" | "medio" | null

export interface Clasificacion {
  nivel: Nivel
  factores: { tipo: "desaprobadas" | "faltas" | "recursadas" | "pendientes" | "discontinua" | "en_proceso"; texto: string; grave: boolean }[]
}

const pl = (n: number, s: string, p = s + "s") => `${n} ${n === 1 ? s : p}`

export function clasificar(s: SenalesAlumno, c: CriterioAlertas): Clasificacion {
  const f = s.faltasPct
  const faltasGrave = f != null && f > c.faltasCritico
  const faltasObs = f != null && f > c.faltasObservacion
  const g = {
    recursa: c.recursaEsGrave && s.recursadas > 0,
    desap: c.desaprobadasGrave > 0 && s.desaprobadas >= c.desaprobadasGrave,
    ted: c.tedGrave > 0 && s.ted >= c.tedGrave,
    tep: c.tepGrave > 0 && s.tep >= c.tepGrave,
  }
  const graves = Object.values(g).filter(Boolean).length
  const alto = faltasGrave || graves >= c.senalesParaCritico
  const medio = graves >= 1 || faltasObs
    || (c.desaprobadasObservacion > 0 && s.desaprobadas >= c.desaprobadasObservacion)
    || (c.tepObservacion > 0 && s.tep >= c.tepObservacion)
    || (c.pendientesObservan && s.pendientes > 0)
  const nivel: Nivel = alto ? "alto" : medio ? "medio" : null
  const factores: Clasificacion["factores"] = []
  if (nivel) {
    if (s.ted > 0) factores.push({ tipo: "discontinua", texto: pl(s.ted, "discontinua"), grave: g.ted })
    if (s.recursadas > 0) factores.push({ tipo: "recursadas", texto: pl(s.recursadas, "recursada"), grave: g.recursa })
    if (s.desaprobadas > 0) factores.push({ tipo: "desaprobadas", texto: pl(s.desaprobadas, "desaprobada"), grave: g.desap })
    if (faltasObs) factores.push({ tipo: "faltas", texto: `${f}% faltas`, grave: faltasGrave })
    if (s.tep > 0) factores.push({ tipo: "en_proceso", texto: `${s.tep} en proceso`, grave: g.tep })
    if (s.pendientes > 0 && c.pendientesObservan) factores.push({ tipo: "pendientes", texto: pl(s.pendientes, "pendiente"), grave: false })
  }
  return { nivel, factores }
}

/** Las reglas en castellano, para mostrarlas y explicarlas. */
export function describirCriterio(c: CriterioAlertas): { critico: string[]; observacion: string[] } {
  const critico: string[] = [`falta más del ${c.faltasCritico}%`]
  if (c.desaprobadasGrave > 0) critico.push(`tiene ${c.desaprobadasGrave} o más materias desaprobadas`)
  if (c.tedGrave > 0) critico.push(`tiene ${c.tedGrave} o más TED (trayectoria discontinua)`)
  if (c.tepGrave > 0) critico.push(`tiene ${c.tepGrave} o más TEP (en proceso)`)
  if (c.recursaEsGrave) critico.push("recursa alguna materia")
  const observacion: string[] = [`falta más del ${c.faltasObservacion}%`]
  if (c.desaprobadasObservacion > 0) observacion.push(`tiene ${c.desaprobadasObservacion} o más materias desaprobadas`)
  if (c.tepObservacion > 0) observacion.push(`tiene ${c.tepObservacion} o más TEP`)
  if (c.pendientesObservan) observacion.push("debe alguna materia (pendiente o previa)")
  return { critico, observacion }
}
