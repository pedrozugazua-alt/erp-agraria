"use client"

import { useActionState } from "react"
import { crearCliente, editarCliente, eliminarCliente, toggleCliente } from "@/lib/actions/clientes"
import { useFormDialog } from "@/hooks/use-form-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Cliente } from "@/lib/queries/clientes"

const TIPO_LABEL: Record<string, string> = {
  comedor:         "Comedor",
  kiosco:          "Kiosco",
  entorno_interno: "Entorno interno",
  escuela:         "Escuela",
  particular:      "Particular",
  empresa:         "Empresa",
  asilo:           "Asilo / Hogar",
  carniceria:      "Carnicería",
  donacion:        "Donación",
  otro:            "Otro",
}

const TIPO_STYLE: Record<string, string> = {
  comedor:         "bg-success-muted text-success",
  kiosco:          "bg-info-muted text-info",
  entorno_interno: "bg-warning-muted text-warning",
  escuela:         "bg-info-muted text-info",
  particular:      "bg-muted text-muted-foreground",
  empresa:         "bg-success-muted text-success",
  asilo:           "bg-info-muted text-info",
  carniceria:      "bg-danger-muted text-danger",
  donacion:        "bg-warning-muted text-warning",
  otro:            "bg-muted text-muted-foreground",
}

const TIPO_OPTIONS = [
  { value: "comedor", label: "Comedor" },
  { value: "kiosco", label: "Kiosco" },
  { value: "entorno_interno", label: "Entorno interno" },
  { value: "escuela", label: "Escuela" },
  { value: "particular", label: "Particular" },
  { value: "empresa", label: "Empresa" },
  { value: "asilo", label: "Asilo / Hogar" },
  { value: "carniceria", label: "Carnicería" },
  { value: "donacion", label: "Donación" },
  { value: "otro", label: "Otro" },
]

function TipoSelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="tipo" defaultValue={defaultValue ?? "otro"}
      className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
      {TIPO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

function EditarClienteDialog({ cliente }: { cliente: Cliente }) {
  const [result, action, pending] = useActionState(editarCliente, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cliente actualizado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="text-xs text-muted-foreground hover:text-primary transition-colors">Editar</button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar cliente</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <input type="hidden" name="id" value={cliente.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required defaultValue={cliente.nombre}
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <TipoSelect defaultValue={cliente.tipo} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" defaultValue={cliente.observaciones ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NuevoClienteDialog() {
  const [result, action, pending] = useActionState(crearCliente, null)
  const { open, setOpen, formKey } = useFormDialog(result, pending, "Cliente creado")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <button className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary transition-colors">
          + Nuevo cliente
        </button>
      } />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo cliente / destino</DialogTitle>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
              <input name="nombre" required placeholder="Ej: Comedor, Asilo San José"
                className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tipo</label>
              <TipoSelect />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Observaciones</label>
            <input name="observaciones" placeholder="Ej: Carnicería Rodríguez — Av. San Martín 450"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={pending}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
              {pending ? "Guardando…" : "Crear"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface Props {
  clientes: Cliente[]
}

export function ClientesSection({ clientes }: Props) {
  const activos = clientes.filter((c) => c.activo)
  const inactivos = clientes.filter((c) => !c.activo)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {activos.length} cliente{activos.length !== 1 ? "s" : ""} activo{activos.length !== 1 ? "s" : ""}
        </p>
        <NuevoClienteDialog />
      </div>

      {clientes.length === 0 ? (
        <div className="py-10 text-center bg-card rounded-lg border border-border">
          <p className="text-sm text-muted-foreground mb-1">Sin clientes / destinos configurados.</p>
          <p className="text-xs text-muted-foreground">Creá los destinos de tu producción: Comedor, Kiosco, clientes externos, etc.</p>
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-border divide-y divide-border">
          {clientes.map((c) => (
            <div key={c.id} className={`flex items-center justify-between px-4 py-3 hover:bg-background ${!c.activo ? "opacity-50" : ""}`}>
              <div className="flex items-center gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{c.nombre}</p>
                  {c.observaciones && <p className="text-xs text-muted-foreground">{c.observaciones}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${TIPO_STYLE[c.tipo] ?? "bg-muted text-muted-foreground"}`}>
                  {TIPO_LABEL[c.tipo] ?? c.tipo}
                </span>
                <EditarClienteDialog cliente={c} />
                <form action={toggleCliente}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="activo" value={String(c.activo)} />
                  <button type="submit" className="text-xs text-muted-foreground hover:text-primary transition-colors">
                    {c.activo ? "Desactivar" : "Activar"}
                  </button>
                </form>
                <form action={eliminarCliente}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className="text-xs text-muted-foreground hover:text-red-500 transition-colors"
                    onClick={(e) => { if (!confirm(`¿Eliminar "${c.nombre}"?`)) e.preventDefault() }}>
                    Eliminar
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      {inactivos.length > 0 && (
        <p className="text-xs text-muted-foreground">{inactivos.length} cliente{inactivos.length !== 1 ? "s" : ""} inactivo{inactivos.length !== 1 ? "s" : ""}. Activarlos para que aparezcan en el formulario de salidas.</p>
      )}
    </div>
  )
}
