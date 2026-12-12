"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { PosturaAnimal, PosturaSanidad } from "@/lib/queries/postura"
import { fechaLocal } from "@/lib/utils"

const TIPO_STYLE: Record<string, string> = {
  vacunacion:  "bg-success-muted text-success",
  tratamiento: "bg-danger-muted text-danger",
  diagnostico: "bg-warning-muted text-muted-foreground",
  otro:        "bg-muted text-muted-foreground",
}

const CAT_LABEL: Record<string, string> = {
  pollita:    "Pollita (< 18 sem.)",
  en_postura: "En postura",
  en_muda:    "En muda",
}
const CAT_STYLE: Record<string, string> = {
  pollita:    "bg-warning-muted text-warning",
  en_postura: "bg-success-muted text-success",
  en_muda:    "bg-info-muted text-info",
}

function calcularEdad(fechaNacimiento: string | null): string {
  if (!fechaNacimiento) return "—"
  const sem = Math.floor((Date.now() - new Date(fechaNacimiento).getTime()) / (1000 * 60 * 60 * 24 * 7))
  if (sem < 52) return `${sem} semanas`
  return `${Math.floor(sem / 52)} año${Math.floor(sem / 52) !== 1 ? "s" : ""} ${sem % 52} sem.`
}

interface Props {
  animal: PosturaAnimal
  sanidad: PosturaSanidad[]
  open: boolean
  onClose: () => void
}

export function PosturaAnimalFichaSheet({ animal, sanidad, open, onClose }: Props) {
  const sanidadAnimal = sanidad
    .filter((s) => s.animal_id === animal.id)
    .sort((a, b) => fechaLocal(b.fecha).getTime() - fechaLocal(a.fecha).getTime())

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetContent side="right" className="w-full sm:max-w-md bg-card border-l border-border overflow-y-auto">
        <SheetHeader className="pb-4 border-b border-border">
          <SheetTitle className="font-mono text-foreground flex items-center gap-2">
            🐔 {animal.caravana}
            {animal.nombre && <span className="font-sans text-sm text-muted-foreground font-normal">({animal.nombre})</span>}
          </SheetTitle>
          <div className="flex gap-2 mt-1 flex-wrap">
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${CAT_STYLE[animal.categoria] ?? "bg-muted text-muted-foreground"}`}>
              {CAT_LABEL[animal.categoria] ?? animal.categoria}
            </span>
            {!animal.activo && (
              <span className="text-xs px-2 py-0.5 rounded font-medium bg-[#f4f4f4] text-muted-foreground">Baja</span>
            )}
          </div>
        </SheetHeader>

        <div className="mt-4 space-y-5">
          <div className="grid grid-cols-2 gap-3 text-sm">
            {animal.raza && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Raza / Línea</p>
                <p className="font-medium text-foreground">{animal.raza}</p>
              </div>
            )}
            {animal.fecha_nacimiento && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Edad</p>
                <p className="font-medium text-foreground">{calcularEdad(animal.fecha_nacimiento)}</p>
              </div>
            )}
            {animal.fecha_ingreso && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Ingreso</p>
                <p className="font-mono text-foreground">{fechaLocal(animal.fecha_ingreso).toLocaleDateString("es-AR")}</p>
              </div>
            )}
            {animal.fecha_baja && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Baja</p>
                <p className="font-mono text-danger">{fechaLocal(animal.fecha_baja).toLocaleDateString("es-AR")}</p>
              </div>
            )}
          </div>

          {animal.observaciones && (
            <div className="bg-muted rounded px-3 py-2 text-xs text-muted-foreground border border-border">
              {animal.observaciones}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide mb-3">
              Historial sanitario · {sanidadAnimal.length} evento{sanidadAnimal.length !== 1 ? "s" : ""}
            </p>
            {sanidadAnimal.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">Sin registros sanitarios individuales.</p>
            ) : (
              <div className="space-y-3">
                {sanidadAnimal.map((s) => (
                  <div key={s.id} className="flex gap-3 text-sm">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-foreground">{s.descripcion}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 capitalize ${TIPO_STYLE[s.tipo] ?? "bg-muted text-muted-foreground"}`}>
                          {s.tipo}
                        </span>
                      </div>
                      {s.producto && (
                        <p className="text-xs text-muted-foreground">{s.producto}{s.dosis ? ` — ${s.dosis}` : ""}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                        {fechaLocal(s.fecha).toLocaleDateString("es-AR")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
