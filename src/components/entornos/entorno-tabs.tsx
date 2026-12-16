"use client"

import { useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { ChevronDown, LayoutGrid } from "lucide-react"
import { Tabs } from "@/components/ui/tabs"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

export interface SeccionItem {
  value: string
  label: string
  /** Cantidad a mostrar como pill (null = sin pill). */
  count?: number | null
  /** Pill destacada (ej. tareas pendientes). */
  alerta?: boolean
}
export interface SeccionGrupo {
  grupo: string
  items: SeccionItem[]
}

/**
 * Navegación de secciones del entorno. Reemplaza la tira horizontal de ~12
 * pestañas (en el celular entraban 3 y el resto había que adivinarlo):
 *  - desktop: menú vertical agrupado a la izquierda, siempre a la vista;
 *  - mobile: un botón con la sección actual que abre una grilla de accesos.
 * La sección queda en la URL (?seccion=) para poder volver o compartirla.
 */
export function EntornoTabs({
  defaultValue,
  secciones,
  acento,
  soloLectura = false,
  children,
}: {
  /** Desactiva todos los botones y campos del contenido (entorno ajeno). */
  soloLectura?: boolean
  defaultValue: string
  secciones: SeccionGrupo[]
  acento?: string
  children: React.ReactNode
}) {
  const sp = useSearchParams()
  const pathname = usePathname()
  const todos = secciones.flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.grupo })))
  const inicial = sp.get("seccion")
  const [value, setValue] = useState(inicial && todos.some((t) => t.value === inicial) ? inicial : defaultValue)
  const [abierto, setAbierto] = useState(false)
  const actual = todos.find((t) => t.value === value) ?? todos[0]

  const ir = (v: string) => {
    setValue(v)
    setAbierto(false)
    const p = new URLSearchParams(sp.toString())
    p.set("seccion", v)
    window.history.replaceState(null, "", `${pathname}?${p.toString()}`)
  }

  const Pill = ({ item, activo }: { item: SeccionItem; activo: boolean }) =>
    item.count == null ? null : (
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
          item.alerta ? "bg-warning text-white" : activo ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
        )}
      >
        {item.count}
      </span>
    )

  return (
    <Tabs value={value} onValueChange={(v) => ir(String(v))} className="flex flex-col gap-4">
      {/* Desktop: pestañas horizontales de un solo nivel (un separador entre grupos) */}
      <nav aria-label="Secciones del entorno" className="hidden overflow-x-auto border-b border-border lg:flex">
        {secciones.map((g, gi) => (
          <div key={g.grupo} className="flex shrink-0 items-stretch">
            {gi > 0 && <span aria-hidden="true" className="mx-2 my-3 w-px bg-border" />}
            {g.items.map((it) => {
              const activo = it.value === value
              return (
                <button
                  key={it.value}
                  type="button"
                  onClick={() => ir(it.value)}
                  aria-current={activo ? "page" : undefined}
                  className={cn(
                    "-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] px-3.5 py-3 text-sm transition-colors",
                    activo ? "border-primary font-extrabold text-foreground" : "border-transparent font-semibold text-muted-foreground hover:text-foreground"
                  )}
                  style={activo && acento ? { borderBottomColor: acento } : undefined}
                >
                  {it.label}
                  <Pill item={it} activo={activo} />
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Mobile: selector de sección */}
      <div className="sticky top-14 z-20 -mx-3 bg-background/95 px-3 py-2 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left shadow-sm active:scale-[0.99]"
        >
          <LayoutGrid className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">{actual?.grupo}</span>
            <span className="block truncate text-base font-semibold text-foreground">{actual?.label}</span>
          </span>
          <span className="text-xs text-muted-foreground">{todos.length} secciones</span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </div>
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl pb-6 lg:hidden">
          <SheetHeader>
            <SheetTitle>Ir a sección</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 px-4">
            {secciones.map((g) => (
              <div key={g.grupo}>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{g.grupo}</p>
                <div className="grid grid-cols-2 gap-2">
                  {g.items.map((it) => {
                    const activo = it.value === value
                    return (
                      <button
                        key={it.value}
                        type="button"
                        onClick={() => ir(it.value)}
                        className={cn(
                          "flex min-h-14 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium",
                          activo ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground"
                        )}
                      >
                        <span className="min-w-0 flex-1 leading-tight">{it.label}</span>
                        <Pill item={it} activo={activo} />
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <fieldset disabled={soloLectura} className="m-0 min-w-0 border-0 p-0">{children}</fieldset>
    </Tabs>
  )
}
