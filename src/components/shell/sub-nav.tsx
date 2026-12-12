import Link from "next/link"
import { cn } from "@/lib/utils"

// Pestañas de los ítems del menú que agrupan varias pantallas (un solo nivel).
const GRUPOS = {
  flota: [
    { label: "Vehículos", href: "/vehiculos" },
    { label: "Combustibles", href: "/combustibles" },
  ],
  notas: [
    { label: "Notas de avance", href: "/notas-avance" },
    { label: "Calificaciones", href: "/calificaciones" },
  ],
  asistencia: [
    { label: "Tomar lista", href: "/asistencia/lista" },
    { label: "Planilla mensual", href: "/asistencia" },
  ],
  proyectos: [
    { label: "Pasantías", href: "/pasantias" },
    { label: "Actividades", href: "/actividades" },
    { label: "Integraciones", href: "/integraciones" },
  ],
} as const

export function SubNav({ grupo, activo }: { grupo: keyof typeof GRUPOS; activo: string }) {
  return (
    <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto border-b border-border px-3 sm:px-6">
      {GRUPOS[grupo].map((t) => {
        const on = t.href === activo
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
            className={cn("-mb-px shrink-0 whitespace-nowrap border-b-[3px] px-4 py-3 text-sm transition-colors",
              on ? "border-primary font-extrabold text-foreground" : "border-transparent font-semibold text-muted-foreground hover:text-foreground")}>
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
