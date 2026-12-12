// Aviso global de "estoy navegando" para la barra de carga (components/shell/barra-carga.tsx).
// Los clics en <a> se detectan solos; los cambios de filtro/selector que navegan con
// router.push/replace pasan por conCarga(router) para avisar antes de salir.

export const EVENTO_NAVEGANDO = "erp:navegando"

export function avisarNavegacion() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_NAVEGANDO))
}

/** `conCarga(router).push(url)`: avisa a la barra de carga y devuelve el router. */
export function conCarga<T>(router: T): T {
  avisarNavegacion()
  return router
}
