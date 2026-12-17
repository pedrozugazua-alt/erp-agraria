"use client"

import { useActionState, useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Users, FileSpreadsheet } from "lucide-react"
import { importarDocentesArchivo } from "@/lib/actions/configuracion"
import { toast } from "sonner"

export function CargaDocentesDialog({ sinBoton = false, onCerrar }: { sinBoton?: boolean; onCerrar?: () => void } = {}) {
  const [result, action, pending] = useActionState(importarDocentesArchivo, null)
  const [open, setOpenRaw] = useState(sinBoton)
  const setOpen = (o: boolean) => { setOpenRaw(o); if (!o) onCerrar?.() }
  const [fileName, setFileName] = useState<string>("")

  // Aviso al terminar (mantiene el diálogo abierto para mostrar el resumen)
  useEffect(() => {
    if (result?.creados !== undefined) {
      toast.success(`${result.creados} docente${result.creados !== 1 ? "s" : ""} importado${result.creados !== 1 ? "s" : ""}`)
    }
  }, [result])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!sinBoton && <DialogTrigger render={
        <Button variant="outline" className="border-border text-primary gap-2">
          <Users className="w-4 h-4" /> Cargar docentes
        </Button>
      } />}
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Importar docentes desde Excel/CSV</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          Subí la planilla con las columnas <span className="font-medium">Apellido, Nombre, Mail del abc,
          teléfono y DNI</span>. Cada docente se crea con rol <span className="font-medium">Docente</span>,
          usando su <span className="font-medium">mail del abc para iniciar sesión</span> y su{" "}
          <span className="font-medium">DNI como contraseña inicial</span> (la pueden cambiar después).
        </p>

        <form action={action} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Archivo (.xlsx, .xls o .csv)</Label>
            <label className="flex items-center gap-2 w-full text-sm rounded border border-dashed border-border bg-[#f8fbf8] px-3 py-3 cursor-pointer hover:bg-muted">
              <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate text-foreground">{fileName || "Elegir archivo de la planilla..."}</span>
              <input
                type="file"
                name="archivo"
                required
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
                className="hidden"
              />
            </label>
            <p className="text-[10px] text-muted-foreground">
              La primera fila debe tener los encabezados. Se ignoran filas vacías y duplicados (por email).
            </p>
          </div>

          {result?.error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{result.error}</p>
          )}

          {result?.creados !== undefined && (
            <div className="text-sm bg-muted px-3 py-2 rounded border border-border space-y-1">
              <p className="text-success font-medium">
                ✓ {result.creados} importado{result.creados !== 1 ? "s" : ""}
                {result.omitidos ? ` · ${result.omitidos} omitido${result.omitidos !== 1 ? "s" : ""}` : ""}
              </p>
              {result.detalles && result.detalles.length > 0 && (
                <ul className="text-label text-[#9a6a1a] list-disc pl-4">
                  {result.detalles.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
              )}
              <p className="text-[10px] text-muted-foreground">
                Ahora asignalos a materias en <span className="font-medium">Asignaciones docentes</span>.
              </p>
            </div>
          )}

          {result?.credenciales && result.credenciales.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-foreground">Credenciales (email · contraseña = DNI)</p>
                <button type="button"
                  onClick={() => navigator.clipboard?.writeText(
                    result.credenciales!.map((c) => `${c.apellido}, ${c.nombre}\t${c.email}\t${c.password}`).join("\n")
                  )}
                  className="text-label text-primary hover:underline">Copiar todas</button>
              </div>
              <div className="max-h-48 overflow-auto rounded border border-border divide-y divide-[#f0ece4]">
                {result.credenciales.map((c, i) => (
                  <div key={i} className="px-2.5 py-1.5 text-xs flex items-center justify-between gap-2">
                    <span className="truncate text-foreground">{c.apellido}, {c.nombre}</span>
                    <span className="font-mono text-muted-foreground shrink-0">{c.email} · {c.password}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">
              Cerrar
            </Button>
            <Button type="submit" disabled={pending} className="bg-primary hover:bg-primary text-white">
              {pending ? "Importando..." : "Importar docentes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
