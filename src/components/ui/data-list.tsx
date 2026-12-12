import * as React from "react"

import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/**
 * DataList — una sola definición de columnas que rinde tabla en desktop y
 * fichas en mobile.
 *
 * El problema que resuelve: hay 16 tablas que en un celular de 390px salen en
 * `overflow-x-auto`, así que al scrollear en horizontal se pierde de vista la
 * columna que da contexto (el nombre del alumno, del animal, del producto).
 * La alternativa que se venía usando era `hidden md:table-cell`, que en mobile
 * directamente esconde los datos.
 *
 * Acá la columna declara su prioridad y el layout se deriva:
 *
 *   primary    → título de la ficha        (siempre visible)
 *   secondary  → subtítulo bajo el título  (siempre visible)
 *   badge      → arriba a la derecha       (estado: StatusChip)
 *   meta       → grilla de datos del pie   (siempre visible)
 *   desktop    → solo en la tabla          (dato de apoyo)
 *
 * El mismo array alimenta tabla, fichas y el export a Excel (ver `columnasParaExport`).
 */

export type DataListPrioridad =
  | "primary"
  | "secondary"
  | "badge"
  | "meta"
  | "desktop"

export interface DataListColumn<T> {
  /** Clave estable; se usa como key de React y como encabezado del export. */
  id: string
  /** Encabezado de la tabla y etiqueta en la grilla de la ficha. */
  header: string
  /** Qué mostrar. Recibe la fila completa. */
  cell: (row: T) => React.ReactNode
  /** Dónde aparece en mobile. Default: "desktop". */
  prioridad?: DataListPrioridad
  /** Alinea a la derecha y aplica numeración tabular (para cifras). */
  numeric?: boolean
  /** Clases extra para la celda/encabezado en la tabla. */
  className?: string
  /** Valor plano para exportar a Excel. Si falta, la columna no se exporta. */
  exportValue?: (row: T) => string | number | null
}

interface DataListProps<T> {
  rows: T[]
  columns: DataListColumn<T>[]
  /** Key estable por fila. */
  rowKey: (row: T) => string
  /** Toda la fila/ficha es tocable. En mobile el área de toque es la ficha entera. */
  onRowHref?: (row: T) => string
  /** Franja lateral de color en la ficha: el estado se lee sin depender del color de fondo. */
  rowTono?: (row: T) => "exito" | "atencion" | "riesgo" | "info" | null
  /** Qué mostrar cuando no hay filas. */
  empty?: React.ReactNode
  /** Acciones por fila (menú, botones). Va al final de la tabla y al pie de la ficha. */
  rowActions?: (row: T) => React.ReactNode
  className?: string
  /** Fuerza un solo modo. Por defecto: fichas hasta `md`, tabla desde `md`. */
  modo?: "auto" | "tabla" | "fichas"
}

const STRIPE: Record<string, string> = {
  exito: "border-l-success",
  atencion: "border-l-warning",
  riesgo: "border-l-danger",
  info: "border-l-info",
}

export function DataList<T>({
  rows,
  columns,
  rowKey,
  onRowHref,
  rowTono,
  empty,
  rowActions,
  className,
  modo = "auto",
}: DataListProps<T>) {
  if (rows.length === 0 && empty) return <>{empty}</>

  const prio = (c: DataListColumn<T>) => c.prioridad ?? "desktop"
  const primary = columns.find((c) => prio(c) === "primary")
  const secondary = columns.filter((c) => prio(c) === "secondary")
  const badges = columns.filter((c) => prio(c) === "badge")
  const metas = columns.filter((c) => prio(c) === "meta")

  const verTabla = modo !== "fichas"
  const verFichas = modo !== "tabla"

  return (
    <div className={className}>
      {/* ---------- Tabla (desktop) ---------- */}
      {verTabla && (
        <div className={cn(modo === "auto" && "hidden md:block")}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {columns.map((c) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "text-label font-medium tracking-wide text-muted-foreground uppercase",
                      c.numeric && "text-right",
                      c.className
                    )}
                  >
                    {c.header}
                  </TableHead>
                ))}
                {rowActions && <TableHead className="w-8" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const tono = rowTono?.(row) ?? null
                return (
                  <TableRow
                    key={rowKey(row)}
                    className={cn(
                      onRowHref && "cursor-pointer",
                      tono && `border-l-2 ${STRIPE[tono]}`
                    )}
                  >
                    {columns.map((c, i) => {
                      const contenido = c.cell(row)
                      return (
                        <TableCell
                          key={c.id}
                          className={cn(
                            "text-dense",
                            i === 0 && "font-medium",
                            c.numeric && "text-right tabular",
                            c.className
                          )}
                        >
                          {onRowHref && i === 0 ? (
                            <a
                              href={onRowHref(row)}
                              className="block hover:text-primary hover:underline"
                            >
                              {contenido}
                            </a>
                          ) : (
                            contenido
                          )}
                        </TableCell>
                      )
                    })}
                    {rowActions && (
                      <TableCell className="text-right">
                        {rowActions(row)}
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ---------- Fichas (mobile) ---------- */}
      {verFichas && (
        <div
          className={cn(
            "flex flex-col gap-2",
            modo === "auto" && "md:hidden"
          )}
        >
          {rows.map((row) => {
            const tono = rowTono?.(row) ?? null
            const href = onRowHref?.(row)

            const ficha = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {primary && (
                      <div className="truncate text-sm font-semibold text-foreground">
                        {primary.cell(row)}
                      </div>
                    )}
                    {secondary.map((c) => (
                      <div
                        key={c.id}
                        className="mt-0.5 truncate text-xs text-muted-foreground"
                      >
                        {c.cell(row)}
                      </div>
                    ))}
                  </div>
                  {badges.length > 0 && (
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                      {badges.map((c) => (
                        <React.Fragment key={c.id}>
                          {c.cell(row)}
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>

                {metas.length > 0 && (
                  <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-2">
                    {metas.map((c) => (
                      <div key={c.id} className="min-w-0">
                        <dt className="text-label font-semibold tracking-wide text-muted-foreground uppercase">
                          {c.header}
                        </dt>
                        <dd
                          className={cn(
                            "mt-0.5 text-dense font-medium text-foreground",
                            c.numeric && "tabular"
                          )}
                        >
                          {c.cell(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            )

            const base = cn(
              "block rounded-lg border bg-card p-3 text-left",
              tono ? `border-l-[3px] ${STRIPE[tono]}` : "border-border",
              href && "active:bg-muted"
            )

            return (
              <div key={rowKey(row)} className="contents">
                {href ? (
                  <a href={href} data-touch className={base}>
                    {ficha}
                  </a>
                ) : (
                  <div className={base}>{ficha}</div>
                )}
                {rowActions && (
                  <div className="-mt-1 flex justify-end gap-1 px-1">
                    {rowActions(row)}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * Deriva las columnas del export a Excel de la misma definición, para que el
 * Excel no se declare aparte en cada pantalla (que es lo que pasa hoy).
 */
export function columnasParaExport<T>(
  columns: DataListColumn<T>[],
  rows: T[]
): Record<string, string | number | null>[] {
  const exportables = columns.filter((c) => c.exportValue)
  return rows.map((row) => {
    const out: Record<string, string | number | null> = {}
    for (const c of exportables) out[c.header] = c.exportValue!(row)
    return out
  })
}
