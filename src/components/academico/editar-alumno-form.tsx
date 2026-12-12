"use client"

import { useActionState } from "react"
import { actualizarAlumno } from "@/lib/actions/alumnos"
import type { AlumnoDetalle } from "@/lib/queries/alumnos"

const ESTADO_LABEL: Record<string, string> = {
  activo:    "Activo",
  egresado:  "Egresado",
  libre:     "Libre",
  suspendido: "Suspendido",
}

const VINCULO_OPTIONS = ["madre", "padre", "tutor/a", "abuelo/a", "otro"]

interface Props {
  alumno: AlumnoDetalle
}

export function EditarAlumnoForm({ alumno }: Props) {
  const [result, action, pending] = useActionState(actualizarAlumno, null)

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="alumno_id" value={alumno.id} />

      {/* Datos personales */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Datos personales</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Apellido <span className="text-red-500">*</span></label>
            <input name="apellido" required defaultValue={alumno.apellido}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre <span className="text-red-500">*</span></label>
            <input name="nombre" required defaultValue={alumno.nombre}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">DNI</label>
            <input name="dni" defaultValue={alumno.dni ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Legajo</label>
            <input name="legajo" defaultValue={alumno.legajo ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Fecha de nac.</label>
            <input name="fecha_nacimiento" type="date" defaultValue={alumno.fecha_nacimiento ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
        </div>

        <div className="space-y-1 max-w-[160px]">
          <label className="text-xs text-muted-foreground">Estado</label>
          <select name="estado" defaultValue={alumno.estado || "activo"}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
            {Object.entries(ESTADO_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Observaciones</label>
          <textarea name="observaciones" rows={2} defaultValue={alumno.observaciones ?? ""}
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none" />
        </div>
      </div>

      {/* Contacto del alumno */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Contacto del alumno</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Teléfono</label>
            <input name="telefono" type="tel" defaultValue={alumno.telefono ?? ""}
              placeholder="2664-..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Email</label>
            <input name="email" type="email" defaultValue={alumno.email ?? ""}
              placeholder="alumno@ejemplo.com"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Foto (URL)</label>
            <input name="foto_url" type="url" defaultValue={alumno.foto_url ?? ""}
              placeholder="https://..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Dirección</label>
          <input name="direccion" defaultValue={alumno.direccion ?? ""}
            placeholder="Calle Falsa 123, Miramar"
            className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
        </div>
      </div>

      {/* Institucional */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Información institucional</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Libro</label>
            <input name="libro" defaultValue={alumno.libro ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Matrícula</label>
            <input name="matricula" defaultValue={alumno.matricula ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Condición académica</label>
            <select name="condicion_academica" defaultValue={alumno.condicion_academica ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              <option value="regular">Regular</option>
              <option value="libre">Libre</option>
              <option value="recursante">Recursante (repite el año)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Transporte</label>
            <select name="transporte_tipo" defaultValue={alumno.transporte_tipo ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              <option value="colectivo">Colectivo</option>
              <option value="remise">Remise</option>
              <option value="particular">Particular</option>
              <option value="caminando">Caminando</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Beca / beneficio</label>
            <input name="beca_tipo" defaultValue={alumno.beca_tipo ?? ""}
              placeholder="Ej: PROGRESAR, comedor..."
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="flex items-center gap-2 pb-1">
            <input id="residente" name="residente" type="checkbox" defaultChecked={alumno.residente ?? false}
              value="true"
              className="w-4 h-4 rounded border-border text-primary focus:ring-ring/30" />
            <label htmlFor="residente" className="text-xs text-muted-foreground">Alumno residente</label>
          </div>
        </div>
      </div>

      {/* Contacto tutor */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Contacto del tutor / responsable</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Nombre y apellido</label>
            <input name="tutor_nombre" defaultValue={alumno.tutor_nombre ?? ""}
              placeholder="García, María"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Vínculo</label>
            <select name="tutor_vinculo" defaultValue={alumno.tutor_vinculo ?? ""}
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30">
              <option value="">— seleccionar —</option>
              {VINCULO_OPTIONS.map((v) => (
                <option key={v} value={v} className="capitalize">{v}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Teléfono</label>
            <input name="tutor_telefono" type="tel" defaultValue={alumno.tutor_telefono ?? ""}
              placeholder="2664-123456"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Email</label>
            <input name="tutor_email" type="email" defaultValue={alumno.tutor_email ?? ""}
              placeholder="tutor@ejemplo.com"
              className="w-full rounded border border-border bg-card px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>
        </div>
      </div>

      {result?.error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
      )}
      {result === null && !pending && (
        <p className="text-sm text-primary bg-success-muted px-3 py-2 rounded border border-success/30">
          Datos guardados correctamente.
        </p>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={pending}
          className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary disabled:opacity-50">
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  )
}
