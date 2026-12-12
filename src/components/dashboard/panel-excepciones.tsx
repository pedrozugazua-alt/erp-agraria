import Link from "next/link"
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Info } from "lucide-react"

import { cn } from "@/lib/utils"
import type { Excepcion, Severidad } from "@/lib/excepciones"

/**
 * "Para atender hoy": qué falta y quién lo debe, en una sola lista ordenada
 * por urgencia. El ícono teñido marca la severidad (riesgo / atención / info).
 */

const TONO: Record<Severidad, { caja: string; texto: string; Icon: React.ElementType }> = {
  riesgo: { caja: "bg-danger-muted text-danger", texto: "text-danger", Icon: AlertTriangle },
  atencion: { caja: "bg-warning-muted text-warning", texto: "text-warning", Icon: Clock },
  info: { caja: "bg-info-muted text-info", texto: "text-info", Icon: Info },
}

export function PanelExcepciones({
  items,
  limite = 8,
  titulo = "Para atender hoy",
  hrefVerTodo,
}: {
  items: Excepcion[]
  limite?: number
  titulo?: string
  hrefVerTodo?: string
}) {
  const visibles = items.slice(0, limite)
  const resto = items.length - visibles.length

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <h2 className="text-[15px] font-bold text-foreground">{titulo}</h2>
        {items.length > 0 && (
          <span className="text-sm text-muted-foreground tabular">
            {items.length} {items.length === 1 ? "tema" : "temas"}
          </span>
        )}
      </div>

      {visibles.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-success-muted text-success"><CheckCircle2 className="size-5" /></span>
          <div>
            <p className="text-sm font-bold text-foreground">Todo al día</p>
            <p className="text-sm text-muted-foreground">No hay notas sin cargar, producción sin registrar ni estudiantes en riesgo alto.</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {visibles.map((e) => {
            const t = TONO[e.severidad]
            const fila = (
              <div className="flex items-center gap-3.5 px-4 py-3 sm:px-5">
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[10px]", t.caja)}><t.Icon className="size-[18px]" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">{e.titulo}</p>
                  <p className="truncate text-[13px] text-muted-foreground">{e.donde}</p>
                </div>
                {e.metrica && <span className={cn("shrink-0 text-base font-extrabold tabular", t.texto)}>{e.metrica}</span>}
                {e.href && <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />}
              </div>
            )
            return (
              <li key={e.id}>
                {e.href ? <Link href={e.href} data-touch className="block transition-colors hover:bg-muted/60">{fila}</Link> : fila}
              </li>
            )
          })}
        </ul>
      )}

      {resto > 0 && (
        <p className="border-t border-border px-5 py-2.5 text-sm text-muted-foreground">
          {hrefVerTodo ? <Link href={hrefVerTodo} className="font-semibold text-primary hover:underline">Ver los {resto} restantes</Link> : `y ${resto} más`}
        </p>
      )}
    </section>
  )
}
