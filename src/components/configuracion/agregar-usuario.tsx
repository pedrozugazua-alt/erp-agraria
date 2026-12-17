"use client"

import { useState } from "react"
import { FileSpreadsheet, UserPlus, UserCheck } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { BOTON_PRINCIPAL } from "@/components/ui/molde"
import { NuevoUsuarioDialog } from "./nuevo-usuario-dialog"
import { AsignarRolDialog } from "./asignar-rol-dialog"
import { CargaDocentesDialog } from "./carga-docentes-dialog"

type Opcion = "nuevo" | "existente" | "planilla"

const OPCIONES: { id: Opcion; icon: typeof UserPlus; titulo: string; texto: string }[] = [
  { id: "nuevo", icon: UserPlus, titulo: "Una persona nueva", texto: "Todavía no tiene usuario en el sistema. Se crea la cuenta con su mail y contraseña y se le da un rol." },
  { id: "existente", icon: UserCheck, titulo: "Alguien que ya tiene usuario", texto: "Ya entra al sistema y hay que darle otro rol (ej. un docente que también es preceptor). Se busca por DNI." },
  { id: "planilla", icon: FileSpreadsheet, titulo: "Varios docentes de una vez", texto: "Desde un Excel o CSV: se crean todos juntos (mail = usuario, DNI = contraseña)." },
]

/** Un solo botón para sumar gente: pregunta qué caso es y abre el formulario que corresponde. */
export function AgregarUsuario() {
  const [elegir, setElegir] = useState(false)
  const [abierto, setAbierto] = useState<Opcion | null>(null)
  const cerrar = () => setAbierto(null)
  return (
    <>
      <Dialog open={elegir} onOpenChange={setElegir}>
        <DialogTrigger render={<button type="button" className={BOTON_PRINCIPAL}><UserPlus className="size-4" /> Agregar usuario</button>} />
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>¿A quién querés agregar?</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-2">
            {OPCIONES.map((o) => (
              <button key={o.id} type="button" onClick={() => { setElegir(false); setAbierto(o.id) }}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 hover:bg-primary/5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-success-muted text-success"><o.icon className="size-4" /></span>
                <span>
                  <span className="block text-sm font-bold text-foreground">{o.titulo}</span>
                  <span className="block text-xs text-muted-foreground">{o.texto}</span>
                </span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      {abierto === "nuevo" && <NuevoUsuarioDialog sinBoton onCerrar={cerrar} />}
      {abierto === "existente" && <AsignarRolDialog sinBoton onCerrar={cerrar} />}
      {abierto === "planilla" && <CargaDocentesDialog sinBoton onCerrar={cerrar} />}
    </>
  )
}
