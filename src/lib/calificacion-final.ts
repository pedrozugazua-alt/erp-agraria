// Calificación final de una materia (régimen de la escuela, 2026):
//
// · Cada cuatrimestre se aprueba con 7 o más. Con 4, 5 o 6 el estudiante
//   intensifica ESE cuatrimestre (puede ser el 1°, el 2° o los dos).
// · Con 1, 2 o 3 en un cuatrimestre NO intensifica: va directo a Diciembre.
// · La intensificación se aprueba con 7 o más, y esa nota reemplaza a la del
//   cuatrimestre; la final es el promedio. Ej: 7 en el 1°, 6 en el 2° →
//   intensifica el 2°, saca 8 → final = (7 + 8) / 2 = 7,5.
// · Si no aprueba la intensificación del cuatrimestre, va a Diciembre; si no
//   aprueba Diciembre, a Febrero (estas dos se aprueban con 4 o más). Ahí NO se promedia:
//   la calificación final es la nota de diciembre o de febrero.
// · Mientras quede algo sin aprobar NO hay calificación final.
// · En intensificación, diciembre y febrero se puede marcar AUSENTE: cuenta como
//   rendida y no aprobada.
// · Si no aprueba en ninguna instancia (ni febrero), la calificación final es 3.

export const APRUEBA_CUATRI = 7
export const APRUEBA_INTENSIF = 7
/** Con esta nota o menos en un cuatrimestre se va directo a diciembre. */
export const DIRECTO_DICIEMBRE = 3
/** Diciembre y febrero se aprueban con 4 o más. */
export const APRUEBA_DIC_FEB = 4
/** Final de quien no aprobó en ninguna instancia (queda previa). */
export const FINAL_NO_APROBADA = 3

/** Nota de una instancia de intensificación / diciembre / febrero. */
export type NotaInstancia = number | "ausente" | null

export interface NotasMateria {
  c1: number | null
  c2: number | null
  i1: NotaInstancia   // intensificación del 1° cuatrimestre
  i2: NotaInstancia   // intensificación del 2° cuatrimestre
  dic: NotaInstancia
  feb: NotaInstancia
}

export interface ResultadoFinal {
  final: number | null
  estado: string
  tono: "exito" | "atencion" | "riesgo" | "neutral"
  /** Qué casilleros de intensificación corresponde mostrar. */
  muestra: { i1: boolean; i2: boolean; dic: boolean; feb: boolean }
}

const aprueba = (n: NotaInstancia): n is number => typeof n === "number" && n >= APRUEBA_INTENSIF
const apruebaDicFeb = (n: NotaInstancia): n is number => typeof n === "number" && n >= APRUEBA_DIC_FEB

export function calcularFinal(n: NotasMateria): ResultadoFinal {
  const debe1 = n.c1 != null && n.c1 < APRUEBA_CUATRI
  const debe2 = n.c2 != null && n.c2 < APRUEBA_CUATRI
  // 4, 5 o 6 → intensifica el cuatrimestre; 1, 2 o 3 → directo a diciembre
  const intensifica1 = debe1 && n.c1! > DIRECTO_DICIEMBRE
  const intensifica2 = debe2 && n.c2! > DIRECTO_DICIEMBRE
  // Nota que vale de cada cuatrimestre después de su intensificación
  const ef1 = n.c1 == null ? null : !debe1 ? n.c1 : intensifica1 && aprueba(n.i1) ? n.i1 : null
  const ef2 = n.c2 == null ? null : !debe2 ? n.c2 : intensifica2 && aprueba(n.i2) ? n.i2 : null
  const pendienteTrasCuatri = (debe1 && ef1 == null) || (debe2 && ef2 == null)
  const intensifCuatriRendida = (!intensifica1 || n.i1 != null) && (!intensifica2 || n.i2 != null)
  // Algún cuatrimestre con 1, 2 o 3: ya se sabe que va a diciembre
  const directo = (debe1 && !intensifica1) || (debe2 && !intensifica2)

  const muestra = {
    i1: intensifica1 || n.i1 != null,
    i2: intensifica2 || n.i2 != null,
    dic: (pendienteTrasCuatri && (intensifCuatriRendida || directo)) || n.dic != null,
    feb: (pendienteTrasCuatri && n.dic != null && !apruebaDicFeb(n.dic)) || n.feb != null,
  }

  if (n.c1 == null || n.c2 == null) {
    return { final: null, estado: n.c1 == null && n.c2 == null ? "Sin notas" : directo ? "Va a diciembre (falta un cuatrimestre)" : "Falta un cuatrimestre", tono: directo ? "riesgo" : "neutral", muestra }
  }

  // Diciembre / febrero: la final es esa nota, sin promediar
  if (pendienteTrasCuatri) {
    if (apruebaDicFeb(n.dic)) return { final: n.dic, estado: "Aprobó en diciembre", tono: "exito", muestra }
    if (apruebaDicFeb(n.feb)) return { final: n.feb, estado: "Aprobó en febrero", tono: "exito", muestra }
  }

  if (ef1 != null && ef2 != null) {
    const final = Math.round(((ef1 + ef2) / 2) * 100) / 100
    return { final, estado: debe1 || debe2 ? "Aprobó intensificando" : "Aprobada", tono: "exito", muestra }
  }

  // Sin final: dónde está parado
  const cuales = [intensifica1 && ef1 == null ? "1°" : null, intensifica2 && ef2 == null ? "2°" : null].filter(Boolean).join(" y ")
  if (!intensifCuatriRendida) return { final: null, estado: directo ? `Intensifica ${cuales} y va a diciembre` : `Intensifica ${cuales}`, tono: "atencion", muestra }
  if (n.dic == null) return { final: null, estado: "Va a diciembre", tono: "riesgo", muestra }
  if (n.feb == null) return { final: null, estado: "Va a febrero", tono: "riesgo", muestra }
  return { final: FINAL_NO_APROBADA, estado: "No aprobó · queda previa", tono: "riesgo", muestra }
}
