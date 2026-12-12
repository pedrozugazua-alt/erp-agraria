"use client"

const HUEVOS_POR_MAPLE = 30

export interface SaldoInfo {
  saldo: number
  maples: number
  sueltos: number
}

/**
 * Muestra el saldo de huevos sueltos que arrastra el gallinero y cómo queda
 * al sumarle lo recolectado hoy. Es lo que permite entender que "los 15 de ayer
 * + los de hoy" arman el maple.
 */
export function SaldoHuevosBanner({ saldo, huevosHoy, entregados }: {
  saldo: SaldoInfo | null
  /** Huevos recolectados que se están cargando en este momento. */
  huevosHoy: number
  /** Huevos que se están entregando en este momento (suma de las líneas de destino). */
  entregados: number
}) {
  if (!saldo) return null

  const previo = saldo.saldo
  const disponible = previo + huevosHoy
  const final = disponible - entregados

  const maplesDisp = Math.floor(Math.max(disponible, 0) / HUEVOS_POR_MAPLE)
  const sueltosFinal = Math.max(final, 0) % HUEVOS_POR_MAPLE
  const maplesFinal = Math.floor(Math.max(final, 0) / HUEVOS_POR_MAPLE)
  const negativo = final < 0

  return (
    <div className={`rounded-lg border px-3 py-2.5 text-xs space-y-1.5 ${
      negativo ? "bg-warning-muted border-[#f0d890]" : "bg-muted border-border"
    }`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground">Venían de antes</span>
        <span className="font-mono font-semibold text-foreground">
          {previo.toLocaleString("es-AR")} huevos
          {previo >= HUEVOS_POR_MAPLE && (
            <span className="text-muted-foreground font-normal ml-1">
              ({Math.floor(previo / HUEVOS_POR_MAPLE)} maples + {previo % HUEVOS_POR_MAPLE})
            </span>
          )}
        </span>
      </div>

      {huevosHoy > 0 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">+ recolectados hoy</span>
            <span className="font-mono font-semibold text-foreground">{huevosHoy.toLocaleString("es-AR")}</span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border">
            <span className="text-foreground font-medium">Disponible</span>
            <span className="font-mono font-semibold text-foreground">
              {disponible.toLocaleString("es-AR")} huevos
              <span className="text-primary font-normal ml-1">= {maplesDisp} maple{maplesDisp !== 1 ? "s" : ""}</span>
            </span>
          </div>
        </>
      )}

      {entregados > 0 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">− entregados</span>
            <span className="font-mono font-semibold text-foreground">
              {entregados.toLocaleString("es-AR")}
              <span className="text-muted-foreground font-normal ml-1">
                ({(entregados / HUEVOS_POR_MAPLE).toFixed(entregados % HUEVOS_POR_MAPLE === 0 ? 0 : 1)} maples)
              </span>
            </span>
          </div>
          <div className={`flex items-center justify-between gap-2 pt-1.5 border-t border-border ${
            negativo ? "text-amber-700" : ""
          }`}>
            <span className="font-medium">Quedan para mañana</span>
            <span className="font-mono font-semibold">
              {final.toLocaleString("es-AR")} huevos
              {!negativo && (
                <span className="text-muted-foreground font-normal ml-1">
                  {maplesFinal > 0 ? `(${maplesFinal} maples + ${sueltosFinal})` : ""}
                </span>
              )}
            </span>
          </div>
        </>
      )}

      {negativo && (
        <p className="text-amber-700 pt-1">
          ⚠ Estás entregando {Math.abs(final)} huevos más de los que hay
          ({(Math.abs(final) / HUEVOS_POR_MAPLE).toFixed(1)} maples). Se guarda igual, pero revisá.
        </p>
      )}
    </div>
  )
}
