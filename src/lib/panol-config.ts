// Constantes del pañol compartidas entre servidor y cliente.

/** Los dos pañoles de la escuela. */
export const PANOLES = [
  { id: 1, nombre: "Pañol 1", lugar: "adelante" },
  { id: 2, nombre: "Pañol 2", lugar: "atrás" },
] as const
export type NumPanol = 1 | 2

/** A dónde puede ir un retiro además de los entornos. */
export const DESTINOS_RETIRO = ["Edificio principal", "Cocina", "Residencia femenina", "Residencia masculina"] as const
