"use client"

import { useActionState, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Zap } from "lucide-react"
import { iniciarProtocoloIATF } from "@/lib/actions/tareas"
import { useFormDialog } from "@/hooks/use-form-dialog"

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ""
  const d = new Date(dateStr + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split("T")[0]
}
function fmtShort(dateStr: string): string {
  if (!dateStr) return ""
  return new Date(dateStr + "T12:00:00Z").toLocaleDateString("es-AR", { day: "numeric", month: "short" })
}

interface Animal {
  id: string
  caravana: string
  nombre: string | null
}

interface Pajuela {
  id: string
  padre_nombre: string
  raza: string | null
  sexado: boolean
  laboratorio: string | null
}

interface Props {
  entornoId: string
  cicloId?: string | null
  hembras: Animal[]
  pajuelas?: Pajuela[]
}

// Steps shown in the dialog so the user understands what gets created
const PASOS_IATF = [
  { dia: 0,  desc: "Colocar DIB/CIDR + Estradiol Benzoato 2mg IM" },
  { dia: 7,  desc: "Retirar dispositivo + PGF2α + eCG (Novormon 400UI)" },
  { dia: 9,  desc: "Estradiol Benzoato 1mg IM" },
  { dia: 11, desc: "IATF — Inseminación artificial (56h post retiro)" },
  { dia: 35, desc: "Diagnóstico de preñez (ecografía)" },
]

export function IniciarIATFDialog({ entornoId, cicloId, hembras, pajuelas = [] }: Props) {
  const [result, action, pending] = useActionState(iniciarProtocoloIATF, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Protocolo IATF iniciado — 5 tareas programadas")
  const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().split("T")[0])

  if (hembras.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="gap-1.5 bg-info hover:bg-info text-white text-xs">
          <Zap className="w-3.5 h-3.5" /> Iniciar protocolo IATF
        </Button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Protocolo IATF — Progesterona + Estradiol</DialogTitle>
        </DialogHeader>

        {/* Protocol steps preview */}
        <div className="bg-info-muted border border-info/30 rounded-lg p-3 space-y-1.5">
          <p className="text-[10px] font-semibold text-info uppercase tracking-wide mb-2">Se van a programar estas 5 tareas:</p>
          {PASOS_IATF.map((paso) => {
            const fecha = fechaInicio ? fmtShort(addDays(fechaInicio, paso.dia)) : null
            return (
              <div key={paso.dia} className="flex items-start gap-2">
                <span className="text-[10px] font-mono font-bold text-info bg-info-muted px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                  Día {paso.dia}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-info">{paso.desc}</span>
                  {fecha && (
                    <span className="text-[10px] text-info font-mono font-semibold ml-1.5">→ {fecha}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <form key={formKey} action={action} className="space-y-4">
          <input type="hidden" name="entorno_id" value={entornoId} />
          {cicloId && <input type="hidden" name="ciclo_lectivo_id" value={cicloId} />}

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Animal (hembra)</Label>
            <Select name="madre_id" required>
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Seleccionar vaca..." />
              </SelectTrigger>
              <SelectContent>
                {hembras.map((a) => (
                  <SelectItem key={a.id} value={a.id} label={`${a.caravana}${a.nombre ? " — " + a.nombre : ""}`}>
                    {a.caravana}{a.nombre ? ` — ${a.nombre}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Fecha Día 0 <span className="text-muted-foreground font-normal">(colocación del dispositivo)</span></Label>
            <Input
              name="fecha_inicio"
              type="date"
              required
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="border-border"
            />
          </div>

          {pajuelas.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs font-medium text-foreground">Pajuela <span className="text-muted-foreground font-normal">(para la IA del Día 11)</span></Label>
              <Select name="pajuela_id">
                <SelectTrigger className="border-border">
                  <SelectValue placeholder="Sin asignar / se asigna después" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="" label="Sin asignar">Sin asignar</SelectItem>
                  {pajuelas.map((p) => (
                    <SelectItem key={p.id} value={p.id}
                      label={`${p.padre_nombre}${p.raza ? ` (${p.raza})` : ""}${p.sexado ? " — Sexado" : ""}`}>
                      {p.padre_nombre}
                      {p.raza && <span className="text-muted-foreground ml-1">· {p.raza}</span>}
                      {p.sexado && <span className="text-danger ml-1">· Sexado</span>}
                      {p.laboratorio && <span className="text-muted-foreground ml-1">· {p.laboratorio}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Observaciones <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Textarea name="observaciones" rows={2} className="border-border resize-none" placeholder="Ej: Protocolo aplicado por Dr. García" />
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="submit" disabled={pending} className="bg-info hover:bg-info text-white">
              {pending ? "Iniciando..." : "Iniciar protocolo y programar tareas"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
