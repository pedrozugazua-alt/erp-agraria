import { cn } from "@/lib/utils"

// ────────────────────────────────────────────────────────────────────────
// Molde de pantalla. Toda pantalla de consulta sigue el mismo orden:
//   Encabezado (qué es + acción principal) → KpiStrip (máx. 4) →
//   FiltrosBar → Secciones con el contenido (DataList / tarjetas).
// KpiStrip, KpiCell, FiltrosBar y Segmented viven en estudiantes/piezas y se
// re-exportan acá para que haya un solo lugar de donde importar.
// ────────────────────────────────────────────────────────────────────────

export { KpiStrip, KpiCell, FiltrosBar, Segmented } from "@/components/estudiantes/piezas"

/** Contenedor de la pantalla: mismo ancho y márgenes en todo el sistema. */
export function Pagina({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-[1280px] space-y-4 p-3 sm:p-6", className)}>{children}</main>
}

/**
 * Bajada de la pantalla + acciones. La acción principal va última (a la
 * derecha en la compu); en el celular las acciones ocupan todo el ancho.
 */
export function Encabezado({ descripcion, acciones }: { descripcion?: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {descripcion ? <p className="max-w-2xl text-sm text-muted-foreground">{descripcion}</p> : <span />}
      {acciones && <div className="flex shrink-0 gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{acciones}</div>}
    </div>
  )
}

/** Bloque con título (y acciones opcionales) sobre una tarjeta. */
export function Seccion({ titulo, extra, acciones, children, sinTarjeta, className }: {
  titulo: string
  extra?: React.ReactNode
  acciones?: React.ReactNode
  children: React.ReactNode
  sinTarjeta?: boolean
  className?: string
}) {
  return (
    <section className={className}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{titulo}{extra != null && <span className="font-normal text-muted-foreground"> · {extra}</span>}</h2>
        {acciones}
      </div>
      {sinTarjeta ? children : <div className="overflow-hidden rounded-2xl border border-border bg-card">{children}</div>}
    </section>
  )
}

/** Clase del botón de acción principal (para Links que actúan de botón). */
export const BOTON_PRINCIPAL =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-primary/90"
export const BOTON_SECUNDARIO =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40"
