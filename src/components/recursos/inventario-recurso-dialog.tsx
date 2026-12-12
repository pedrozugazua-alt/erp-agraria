"use client"

import { useActionState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { crearRecurso, editarRecurso } from "@/lib/actions/recursos"

interface Entorno { id: string; nombre: string; tipo: string }

interface RecursoExistente {
  id: string
  nombre: string
  tipo: string | null
  cantidad: number
  estado: string | null
  descripcion: string | null
  entorno_id: string | null
}

const TIPOS_SUGERIDOS = [
  "Maquinaria", "Herramienta", "Vehículo",
  "Equipamiento", "Insumo", "Infraestructura", "Otro",
]

const ESTADOS = [
  { value: "muy_bueno",        label: "Muy bueno" },
  { value: "bueno",            label: "Bueno" },
  { value: "regular",          label: "Regular" },
  { value: "malo",             label: "Malo" },
  { value: "fuera_de_servicio", label: "Fuera de servicio (baja)" },
]

function RecursoForm({
  entornos,
  recurso,
  action,
  pending,
  error,
}: {
  entornos: Entorno[]
  recurso?: RecursoExistente
  action: (payload: FormData) => void
  pending: boolean
  error: string | null
}) {
  return (
    <form action={action} className="space-y-4 mt-2">
      {recurso && <input type="hidden" name="id" value={recurso.id} />}

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
        <input
          name="nombre"
          required
          defaultValue={recurso?.nombre}
          placeholder="Ej: Taladro de mano 1/2″ DeWalt"
          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Tipo / Categoría</label>
          <input
            name="tipo"
            list="tipos-recurso"
            defaultValue={recurso?.tipo ?? ""}
            placeholder="Herramienta, Maquinaria…"
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
          <datalist id="tipos-recurso">
            {TIPOS_SUGERIDOS.map((t) => <option key={t} value={t} />)}
          </datalist>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Cantidad</label>
          <input
            type="number"
            name="cantidad"
            min={0}
            defaultValue={recurso?.cantidad ?? 1}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Estado</label>
          <select
            name="estado"
            defaultValue={recurso?.estado ?? "bueno"}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          >
            {ESTADOS.map((e) => (
              <option key={e.value} value={e.value}>{e.label}</option>
            ))}
          </select>
        </div>

        {/* Dentro de un entorno (un solo entorno posible) no se pregunta: va a ese */}
        {entornos.length === 1 ? <input type="hidden" name="entorno_id" value={entornos[0].id} /> : <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Entorno</label>
          <select
            name="entorno_id"
            defaultValue={recurso?.entorno_id ?? ""}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          >
            <option value="">— Sin asignar —</option>
            {entornos.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
          </select>
        </div>}
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Descripción / Marca / Modelo</label>
        <input
          name="descripcion"
          defaultValue={recurso?.descripcion ?? ""}
          placeholder="Ej: John Deere 5075E — Año 2019"
          className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
        />
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error}</p>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={pending}
          className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50"
        >
          {pending ? "Guardando…" : recurso ? "Guardar cambios" : "Agregar recurso"}
        </button>
      </div>
    </form>
  )
}

export function NuevoRecursoDialog({ entornos }: { entornos: Entorno[] }) {
  const [result, action, pending] = useActionState(crearRecurso, null)

  return (
    <Dialog>
      <DialogTrigger
        render={
          <button className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary transition-colors">
            + Agregar recurso
          </button>
        }
      />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo recurso</DialogTitle>
        </DialogHeader>
        <RecursoForm
          entornos={entornos}
          action={action}
          pending={pending}
          error={result?.error ?? null}
        />
      </DialogContent>
    </Dialog>
  )
}

export function EditarRecursoDialog({
  recurso,
  entornos,
}: {
  recurso: RecursoExistente
  entornos: Entorno[]
}) {
  const [result, action, pending] = useActionState(editarRecurso, null)

  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            title="Editar"
            className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        }
      />
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Editar recurso</DialogTitle>
        </DialogHeader>
        <RecursoForm
          entornos={entornos}
          recurso={recurso}
          action={action}
          pending={pending}
          error={result?.error ?? null}
        />
      </DialogContent>
    </Dialog>
  )
}
