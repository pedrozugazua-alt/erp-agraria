"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { EVENTO_NAVEGANDO } from "@/lib/navegacion"

/**
 * Barra de carga global. Arranca al tocar un enlace interno o al cambiar un
 * filtro (evento EVENTO_NAVEGANDO) y se apaga sola cuando cambia la URL. Si
 * tarda más de medio segundo aparece además el cartel "Cargando…", para que
 * nunca parezca que el sistema no hace nada.
 */
export function BarraCarga() {
  const pathname = usePathname()
  const params = useSearchParams()
  const url = `${pathname}?${params.toString()}`
  const urlRef = useRef(url)
  // URL desde la que se empezó a navegar: mientras siga siendo la actual, está cargando
  const [desde, setDesde] = useState<string | null>(null)
  const [lenta, setLenta] = useState(false)
  const [vuelta, setVuelta] = useState(0)
  const timers = useRef<number[]>([])
  const activa = desde === url

  useEffect(() => { urlRef.current = url }, [url])

  useEffect(() => {
    const limpiar = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [] }
    const iniciar = () => {
      limpiar()
      setDesde(urlRef.current)
      setLenta(false)
      setVuelta((v) => v + 1)
      timers.current.push(window.setTimeout(() => setLenta(true), 500))
      // Seguro: si la URL no llega a cambiar, no queda girando para siempre
      timers.current.push(window.setTimeout(() => setDesde(null), 15000))
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement | null)?.closest("a")
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return
      const destino = new URL(a.href, window.location.href)
      if (destino.origin !== window.location.origin) return
      // Misma página (o solo cambia el #ancla) → no hay nada que cargar
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return
      iniciar()
    }
    document.addEventListener("click", onClick, true)
    window.addEventListener(EVENTO_NAVEGANDO, iniciar)
    return () => {
      document.removeEventListener("click", onClick, true)
      window.removeEventListener(EVENTO_NAVEGANDO, iniciar)
      limpiar()
    }
  }, [])

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
        {activa
          ? <div key={vuelta} className="barra-carga h-full bg-primary" />
          : <div className="h-full w-full bg-primary opacity-0 transition-opacity duration-300" />}
      </div>
      {activa && lenta && (
        <div role="status" aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-3 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full bg-sidebar px-4 py-2 text-[13px] font-semibold text-white shadow-lg">
          <Loader2 className="size-4 animate-spin" /> Cargando…
        </div>
      )}
    </>
  )
}
