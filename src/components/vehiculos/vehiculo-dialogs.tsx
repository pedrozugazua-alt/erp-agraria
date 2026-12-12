"use client"

import { useActionState, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { guardarVehiculo, guardarRegistroVehiculo } from "@/lib/actions/vehiculos"
import type { Vehiculo, VehiculoRegistro } from "@/lib/queries/vehiculos"
import { TIPOS_REGISTRO, TIPOS_VEHICULO, type TipoRegistro } from "@/lib/vehiculos-estado"
import { cn } from "@/lib/utils"

const SELECT = "w-full rounded border border-border bg-card px-3 py-2 text-sm focus:outline-none"
const hoyISO = () => new Date().toLocaleDateString("en-CA")

/** Suma años a una fecha ISO (para sugerir el vencimiento de la VTV). */
function sumarAnios(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number)
  return `${y + n}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

function ErrorBox({ error }: { error?: string }) {
  if (!error) return null
  return <p className="rounded border border-danger/20 bg-danger-muted px-3 py-2 text-sm text-danger">{error}</p>
}

export function VehiculoDialog({ vehiculo, trigger }: { vehiculo?: Vehiculo; trigger: React.ReactElement }) {
  const [result, action, pending] = useActionState(guardarVehiculo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, vehiculo ? "Vehículo actualizado" : "Vehículo agregado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[88vh] sm:max-w-md overflow-auto border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">{vehiculo ? "Editar vehículo" : "Nuevo vehículo"}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="mt-2 space-y-3">
          {vehiculo && <input type="hidden" name="id" value={vehiculo.id} />}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs font-medium">Nombre</Label>
              <Input name="nombre" required defaultValue={vehiculo?.nombre} placeholder="Ford, Combi, Tractor Deutz…" className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Tipo</Label>
              <select name="tipo" defaultValue={vehiculo?.tipo ?? "vehiculo"} className={SELECT}>
                {TIPOS_VEHICULO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Combustible</Label>
              <select name="combustible" defaultValue={vehiculo?.combustible ?? ""} className={SELECT}>
                <option value="">—</option>
                <option value="gasoil">Gasoil</option>
                <option value="nafta">Nafta</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Marca</Label>
              <Input name="marca" defaultValue={vehiculo?.marca ?? ""} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Modelo</Label>
              <Input name="modelo" defaultValue={vehiculo?.modelo ?? ""} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Patente</Label>
              <Input name="patente" defaultValue={vehiculo?.patente ?? ""} placeholder="AB123CD" className="border-border uppercase" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Año</Label>
              <Input name="anio" inputMode="numeric" defaultValue={vehiculo?.anio ?? ""} className="border-border" />
            </div>
            {vehiculo && (
              <div className="col-span-2 space-y-1">
                <Label className="text-xs font-medium">Estado</Label>
                <select name="activo" defaultValue={vehiculo.activo ? "true" : "false"} className={SELECT}>
                  <option value="true">En uso</option>
                  <option value="false">Dado de baja</option>
                </select>
              </div>
            )}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs font-medium">Observaciones</Label>
              <Input name="observaciones" defaultValue={vehiculo?.observaciones ?? ""} className="border-border" />
            </div>
          </div>
          <ErrorBox error={result?.error} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
            <Button type="submit" disabled={pending} className="bg-primary text-white hover:bg-primary">
              {pending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function RegistroDialog({
  vehiculoId,
  registro,
  tipoInicial = "mantenimiento",
  trigger,
}: {
  vehiculoId: string
  registro?: VehiculoRegistro
  tipoInicial?: TipoRegistro
  trigger: React.ReactElement
}) {
  const [result, action, pending] = useActionState(guardarRegistroVehiculo, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, registro ? "Registro actualizado" : "Registro guardado")
  const [tipo, setTipo] = useState<string>(registro?.tipo ?? tipoInicial)
  const [fecha, setFecha] = useState(registro?.fecha ?? hoyISO())
  const [venc, setVenc] = useState(registro?.vencimiento ?? (tipoInicial === "vtv" || tipoInicial === "seguro" ? sumarAnios(hoyISO(), 1) : ""))

  const cambiarTipo = (t: string) => {
    setTipo(t)
    if ((t === "vtv" || t === "seguro") && !venc) setVenc(sumarAnios(fecha, 1))
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[88vh] sm:max-w-md overflow-auto border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">{registro ? "Editar registro" : "Nuevo registro"}</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="mt-2 space-y-3">
          {registro && <input type="hidden" name="id" value={registro.id} />}
          <input type="hidden" name="vehiculo_id" value={vehiculoId} />
          <input type="hidden" name="tipo" value={tipo} />

          <div className="grid grid-cols-4 gap-1.5">
            {TIPOS_REGISTRO.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => cambiarTipo(t.value)}
                className={cn(
                  "rounded-md border px-2 py-2 text-xs font-semibold",
                  tipo === t.value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {t.value === "mantenimiento" ? "Manten." : t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium">{tipo === "vtv" ? "Fecha de la VTV" : "Fecha en que se hizo"}</Label>
              <Input name="fecha" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">
                {tipo === "mantenimiento" ? "Próximo service (opc.)" : tipo === "otro" ? "Vence (opc.)" : "Vence"}
              </Label>
              <Input name="vencimiento" type="date" required={tipo === "vtv"} value={venc} onChange={(e) => setVenc(e.target.value)} className="border-border" />
            </div>
          </div>

          {tipo === "vtv" && (
            <div className="space-y-1">
              <Label className="text-xs font-medium">Resultado</Label>
              <select name="resultado" defaultValue={registro?.resultado ?? "Apta"} className={SELECT}>
                <option>Apta</option>
                <option>Condicional</option>
                <option>Rechazada</option>
              </select>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs font-medium">
              {tipo === "mantenimiento" ? "Qué se hizo" : tipo === "seguro" ? "Compañía / póliza" : "Detalle"}
            </Label>
            <Input
              name="descripcion"
              defaultValue={registro?.descripcion ?? ""}
              placeholder={tipo === "mantenimiento" ? "Cambio de aceite y filtros" : tipo === "seguro" ? "La Segunda · póliza 123" : ""}
              className="border-border"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium">{tipo === "seguro" ? "Productor" : "Taller / lugar"}</Label>
              <Input name="taller" defaultValue={registro?.taller ?? ""} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Km / horas</Label>
              <Input name="km" inputMode="numeric" defaultValue={registro?.km ?? ""} className="border-border" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium">Costo $</Label>
              <Input name="costo" inputMode="decimal" defaultValue={registro?.costo ?? ""} className="border-border" />
            </div>
          </div>

          <ErrorBox error={result?.error} />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">Cancelar</Button>
            <Button type="submit" disabled={pending} className="bg-primary text-white hover:bg-primary">
              {pending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
