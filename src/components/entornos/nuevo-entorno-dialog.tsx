"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus } from "lucide-react"
import { crearEntorno } from "@/lib/actions/entornos"
import type { EntornoTipo } from "@/types/database"

const TIPOS: { value: EntornoTipo; label: string; emoji: string }[] = [
  { value: "agricultura", label: "Agricultura",  emoji: "🌾" },
  { value: "porcinos",    label: "Porcinos",     emoji: "🐷" },
  { value: "tambo",       label: "Tambo",        emoji: "🐄" },
  { value: "avicola",     label: "Avícola",      emoji: "🐔" },
  { value: "apicola",     label: "Apícola",      emoji: "🐝" },
  { value: "huerta",      label: "Huerta",       emoji: "🥦" },
  { value: "industria",   label: "Industria",    emoji: "🏭" },
]

function ConfigFields({ tipo }: { tipo: EntornoTipo | "" }) {
  if (!tipo) return null

  if (tipo === "tambo") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración del Tambo</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Cantidad de animales</Label>
          <Input name="cfg_cantidad_animales" type="number" min="0" placeholder="0" className="border-border" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Litros/día promedio</Label>
          <Input name="cfg_litros_dia" type="number" min="0" placeholder="0" className="border-border" />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Razas</Label>
        <Input name="cfg_razas" placeholder="Holstein, Jersey..." className="border-border" />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Sistema de ordeña</Label>
        <Input name="cfg_sistema_ordena" placeholder="Manual, mecánica..." className="border-border" />
      </div>
    </div>
  )

  if (tipo === "porcinos") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración Porcinos</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Cantidad de animales</Label>
          <Input name="cfg_cantidad_animales" type="number" min="0" placeholder="0" className="border-border" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Sistema de confinamiento</Label>
          <Input name="cfg_sistema_confinamiento" placeholder="Semi-confinado..." className="border-border" />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Razas</Label>
        <Input name="cfg_razas" placeholder="Duroc, Landrace, Yorkshire..." className="border-border" />
      </div>
    </div>
  )

  if (tipo === "agricultura") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración Agricultura</p>
      <div className="space-y-1">
        <Label className="text-xs">Cultivos principales</Label>
        <Input name="cfg_cultivos" placeholder="Soja, Maíz, Trigo..." className="border-border" />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Sistema de riego</Label>
        <Input name="cfg_sistema_riego" placeholder="Secano, por aspersión..." className="border-border" />
      </div>
    </div>
  )

  if (tipo === "avicola") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración Avícola</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Especie</Label>
          <Input name="cfg_especie" placeholder="Gallina, Pavo..." className="border-border" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Cantidad de aves</Label>
          <Input name="cfg_cantidad_aves" type="number" min="0" placeholder="0" className="border-border" />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Sistema de producción</Label>
        <Input name="cfg_sistema_produccion" placeholder="Postura, parrilleros..." className="border-border" />
      </div>
    </div>
  )

  if (tipo === "apicola") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración Apícola</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Cantidad de colmenas</Label>
          <Input name="cfg_cantidad_colmenas" type="number" min="0" placeholder="0" className="border-border" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Tipo de colmena</Label>
          <Input name="cfg_tipo_colmena" placeholder="Langstroth, Dadant..." className="border-border" />
        </div>
      </div>
    </div>
  )

  if (tipo === "huerta") return (
    <div className="space-y-3 pt-2 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Configuración Huerta</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Superficie (m²)</Label>
          <Input name="cfg_superficie_m2" type="number" min="0" placeholder="0" className="border-border" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Sistema de producción</Label>
          <Input name="cfg_sistema_produccion" placeholder="Agroecológico..." className="border-border" />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Cultivos</Label>
        <Input name="cfg_cultivos" placeholder="Tomate, Lechuga, Zapallo..." className="border-border" />
      </div>
    </div>
  )

  return null
}

function buildConfig(tipo: EntornoTipo, formData: FormData): Record<string, unknown> {
  const get = (k: string) => formData.get(k) as string | null

  if (tipo === "tambo") return {
    razas: get("cfg_razas")?.split(",").map(s => s.trim()).filter(Boolean) ?? [],
    cantidad_animales: Number(get("cfg_cantidad_animales")) || 0,
    sistema_ordena: get("cfg_sistema_ordena") ?? "",
    litros_dia_promedio: Number(get("cfg_litros_dia")) || 0,
  }
  if (tipo === "porcinos") return {
    razas: get("cfg_razas")?.split(",").map(s => s.trim()).filter(Boolean) ?? [],
    cantidad_animales: Number(get("cfg_cantidad_animales")) || 0,
    sistema_confinamiento: get("cfg_sistema_confinamiento") ?? "",
  }
  if (tipo === "agricultura") return {
    cultivos: get("cfg_cultivos")?.split(",").map(s => s.trim()).filter(Boolean) ?? [],
    sistema_riego: get("cfg_sistema_riego") ?? "",
  }
  if (tipo === "avicola") return {
    especie: get("cfg_especie") ?? "",
    cantidad_aves: Number(get("cfg_cantidad_aves")) || 0,
    sistema_produccion: get("cfg_sistema_produccion") ?? "",
  }
  if (tipo === "apicola") return {
    cantidad_colmenas: Number(get("cfg_cantidad_colmenas")) || 0,
    tipo_colmena: get("cfg_tipo_colmena") ?? "",
  }
  if (tipo === "huerta") return {
    superficie_m2: Number(get("cfg_superficie_m2")) || 0,
    sistema_produccion: get("cfg_sistema_produccion") ?? "",
    cultivos: get("cfg_cultivos")?.split(",").map(s => s.trim()).filter(Boolean) ?? [],
  }
  return {}
}

export function NuevoEntornoDialog() {
  const [open, setOpen] = useState(false)
  const [tipo, setTipo] = useState<EntornoTipo | "">("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)

    if (tipo) {
      const config = buildConfig(tipo as EntornoTipo, formData)
      formData.set("config", JSON.stringify(config))
    }

    startTransition(async () => {
      const result = await crearEntorno(formData)
      if ("error" in result) {
        setError(result.error ?? "Error desconocido")
      } else {
        setOpen(false)
        setTipo("")
        router.refresh()
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" />
          Nuevo entorno
        </Button>
      } />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nuevo entorno formativo</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-foreground">Tipo de entorno</Label>
            <Select name="tipo" value={tipo} onValueChange={(v) => setTipo((v ?? "") as EntornoTipo | "")} required>
              <SelectTrigger className="border-border">
                <SelectValue placeholder="Seleccionar tipo..." />
              </SelectTrigger>
              <SelectContent>
                {TIPOS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    <span className="flex items-center gap-2">
                      <span>{t.emoji}</span>
                      {t.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="nombre" className="text-xs font-medium text-foreground">Nombre</Label>
            <Input id="nombre" name="nombre" required placeholder="Ej: Tambo Principal" className="border-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="hectareas" className="text-xs font-medium text-foreground">Hectáreas</Label>
              <Input id="hectareas" name="hectareas" type="number" min="0" step="0.01" placeholder="0.00" className="border-border" />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="descripcion" className="text-xs font-medium text-foreground">Descripción</Label>
            <Textarea id="descripcion" name="descripcion" rows={2} placeholder="Descripción breve..." className="border-border resize-none" />
          </div>

          <ConfigFields tipo={tipo} />

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="border-border">
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !tipo} className="bg-primary hover:bg-primary text-white">
              {pending ? "Guardando..." : "Crear entorno"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
