"use client"

import { useState, useActionState, useTransition } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Plus, ChevronRight, ChevronLeft } from "lucide-react"
import { crearMovimiento } from "@/lib/actions/entornos"
import type { MovimientoTipo, UnidadMedida } from "@/types/database"

interface Entorno { id: string; nombre: string; tipo: string }
interface Producto { id: string; nombre: string; unidad_medida: string }
interface StockItem { producto_id: string; nombre: string; unidad_medida: string; cantidad: number; entorno_id: string }
interface RecursoItem { id: string; nombre: string; tipo: string | null; cantidad: number; entorno_id: string | null }

const DESTINOS_ESPECIALES = [
  { id: "kiosco",       nombre: "🏪 Kiosco escolar" },
  { id: "comedor",      nombre: "🍽 Comedor escolar" },
  { id: "cooperadora",  nombre: "🤝 Cooperadora" },
  { id: "externo",      nombre: "📦 Externo / Venta directa" },
]

interface Props {
  entornos: Entorno[]
  productos: Producto[]
  entornoPreseleccionado?: string
  stock?: StockItem[]
  recursos?: RecursoItem[]
}

const TIPOS_MOV: { value: MovimientoTipo; label: string; desc: string }[] = [
  { value: "produccion",      label: "Producción",     desc: "Registro de producción propia del entorno" },
  { value: "traslado",        label: "Traslado",       desc: "Mover producto entre entornos" },
  { value: "consumo",         label: "Consumo",        desc: "Consumo interno (alimento animal, insumos)" },
  { value: "venta",           label: "Venta",          desc: "Salida por venta o transferencia" },
  { value: "ingreso_externo", label: "Ingreso externo", desc: "Ingreso de producto externo a la escuela" },
]

const UNIDADES: UnidadMedida[] = ["kg", "litros", "unidades", "cajones", "bolsas", "docenas", "metros", "horas", "jornales"]

type Step = 1 | 2 | 3

export function NuevoMovimientoDialog({ entornos, productos, entornoPreseleccionado, stock = [], recursos = [] }: Props) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>(1)
  const [tipo, setTipo] = useState<MovimientoTipo | "">("")
  const [entornoOrigen, setEntornoOrigen] = useState(entornoPreseleccionado ?? "")
  const [entornoDestino, setEntornoDestino] = useState("")
  const [selectedKey, setSelectedKey] = useState("") // "P::id", "R::id" o "__nuevo__"
  const [productoId, setProductoId] = useState("")
  const [recursoId, setRecursoId] = useState("")
  const [nuevoNombre, setNuevoNombre] = useState("")
  const [unidad, setUnidad] = useState<UnidadMedida>("kg")
  const [, startTransition] = useTransition()

  const [error, formAction, pending] = useActionState(crearMovimiento, null)

  function reset() {
    setStep(1)
    setTipo("")
    setEntornoOrigen(entornoPreseleccionado ?? "")
    setEntornoDestino("")
    setSelectedKey("")
    setProductoId("")
    setRecursoId("")
    setNuevoNombre("")
    setUnidad("kg")
  }

  function handleOpenChange(v: boolean) {
    setOpen(v)
    if (!v) reset()
  }

  function handleProductoChange(v: string | null) {
    setSelectedKey(v ?? "")
    if (v?.startsWith("R::")) {
      setRecursoId(v.slice(3))
      setProductoId("")
      setNuevoNombre("")
    } else if (v?.startsWith("P::")) {
      setProductoId(v.slice(3))
      setRecursoId("")
      setNuevoNombre("")
    } else {
      setProductoId("")
      setRecursoId("")
    }
  }

  const esNuevo = selectedKey === "__nuevo__"

  const productoSeleccionado = productos.find((p) => p.id === productoId)

  const usaStock = (tipo === "traslado" || tipo === "venta" || tipo === "consumo") && entornoOrigen
  const stockOrigen = usaStock ? stock.filter((s) => s.entorno_id === entornoOrigen) : []
  const recursosOrigen = entornoOrigen ? recursos.filter((r) => r.entorno_id === entornoOrigen) : []

  const opcionesStock: { key: string; nombre: string; unidad_medida: string; cantidad?: number }[] =
    stockOrigen.map((s) => ({ key: `P::${s.producto_id}`, nombre: s.nombre, unidad_medida: s.unidad_medida, cantidad: s.cantidad }))

  const opcionesCatalogo: { key: string; nombre: string; unidad_medida: string }[] =
    productos.map((p) => ({ key: `P::${p.id}`, nombre: p.nombre, unidad_medida: p.unidad_medida }))

  const opcionesRecurso: { key: string; nombre: string; tipo: string | null; cantidad: number }[] =
    recursosOrigen.map((r) => ({ key: `R::${r.id}`, nombre: r.nombre, tipo: r.tipo, cantidad: r.cantidad }))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={
        <Button className="bg-primary hover:bg-primary text-white gap-2">
          <Plus className="w-4 h-4" />
          Nuevo movimiento
        </Button>
      } />
      <DialogContent className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Nuevo movimiento
            <span className="text-xs text-muted-foreground font-normal ml-2">Paso {step} de 3</span>
          </DialogTitle>
        </DialogHeader>

        {/* Indicador de pasos */}
        <div className="flex gap-1 mb-2">
          {([1, 2, 3] as Step[]).map((s) => (
            <div
              key={s}
              className={`h-1 flex-1 rounded-full transition-colors ${
                s <= step ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>

        <form action={formAction}>
          {/* Paso 1: Tipo */}
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">¿Qué tipo de movimiento querés registrar?</p>
              <div className="space-y-2">
                {TIPOS_MOV.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTipo(t.value)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${
                      tipo === t.value
                        ? "border-primary bg-success-muted"
                        : "border-border hover:border-primary/40 hover:bg-background"
                    }`}
                  >
                    <p className={`text-sm font-medium ${tipo === t.value ? "text-primary" : "text-foreground"}`}>
                      {t.label}
                    </p>
                    <p className="text-xs text-muted-foreground">{t.desc}</p>
                  </button>
                ))}
              </div>
              <input type="hidden" name="tipo" value={tipo} />
            </div>
          )}

          {/* Paso 2: Origen / Destino */}
          {step === 2 && (
            <div className="space-y-4">
              <input type="hidden" name="tipo" value={tipo} />

              {(tipo === "produccion" || tipo === "consumo" || tipo === "venta") && (
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Entorno origen</Label>
                  <Select name="entorno_origen" value={entornoOrigen} onValueChange={(v) => setEntornoOrigen(v ?? "")} required>
                    <SelectTrigger className="border-border">
                      <SelectValue placeholder="Seleccionar entorno..." />
                    </SelectTrigger>
                    <SelectContent>
                      {entornos.map((e) => (
                        <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {tipo === "venta" && (
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Destino <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                  <Select name="entorno_destino" value={entornoDestino} onValueChange={(v) => setEntornoDestino(v ?? "")}>
                    <SelectTrigger className="border-border">
                      <SelectValue placeholder="¿A quién se vende?" />
                    </SelectTrigger>
                    <SelectContent>
                      {entornos.filter((e) => e.id !== entornoOrigen).length > 0 && (
                        <SelectGroup>
                          <SelectLabel>Entornos formativos</SelectLabel>
                          {entornos.filter((e) => e.id !== entornoOrigen).map((e) => (
                            <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                          ))}
                        </SelectGroup>
                      )}
                      <SelectGroup>
                        <SelectLabel>Destinos internos</SelectLabel>
                        {DESTINOS_ESPECIALES.map((d) => (
                          <SelectItem key={d.id} value={d.id} label={d.nombre}>{d.nombre}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {tipo === "traslado" && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-foreground">Entorno origen</Label>
                    <Select name="entorno_origen" value={entornoOrigen} onValueChange={(v) => setEntornoOrigen(v ?? "")} required>
                      <SelectTrigger className="border-border">
                        <SelectValue placeholder="Desde..." />
                      </SelectTrigger>
                      <SelectContent>
                        {entornos.map((e) => (
                          <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-foreground">Destino</Label>
                    <Select name="entorno_destino" value={entornoDestino} onValueChange={(v) => setEntornoDestino(v ?? "")} required>
                      <SelectTrigger className="border-border">
                        <SelectValue placeholder="Hacia..." />
                      </SelectTrigger>
                      <SelectContent>
                        {entornos.filter((e) => e.id !== entornoOrigen).length > 0 && (
                          <SelectGroup>
                            <SelectLabel>Entornos formativos</SelectLabel>
                            {entornos.filter((e) => e.id !== entornoOrigen).map((e) => (
                              <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                        <SelectGroup>
                          <SelectLabel>Destinos internos</SelectLabel>
                          {DESTINOS_ESPECIALES.map((d) => (
                            <SelectItem key={d.id} value={d.id} label={d.nombre}>{d.nombre}</SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {tipo === "ingreso_externo" && (
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Entorno destino</Label>
                  <Select name="entorno_destino" value={entornoDestino} onValueChange={(v) => setEntornoDestino(v ?? "")} required>
                    <SelectTrigger className="border-border">
                      <SelectValue placeholder="Seleccionar entorno..." />
                    </SelectTrigger>
                    <SelectContent>
                      {entornos.map((e) => (
                        <SelectItem key={e.id} value={e.id} label={e.nombre}>{e.nombre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* Paso 3: Producto/Recurso, cantidad, fecha */}
          {step === 3 && (
            <div className="space-y-4">
              <input type="hidden" name="tipo" value={tipo} />
              {entornoOrigen && <input type="hidden" name="entorno_origen" value={entornoOrigen} />}
              {entornoDestino && <input type="hidden" name="entorno_destino" value={entornoDestino} />}
              <input type="hidden" name="producto_id" value={productoId} />
              <input type="hidden" name="recurso_id" value={recursoId} />
              <input type="hidden" name="producto_nombre" value={nuevoNombre} />

              {(() => {
                const hayOpciones = opcionesStock.length > 0 || opcionesRecurso.length > 0 || opcionesCatalogo.length > 0
                return (
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-foreground">
                      {recursoId ? "Recurso" : "Producto"}
                      {opcionesStock.length > 0 && <span className="text-[10px] text-muted-foreground font-normal ml-1">· stock del entorno</span>}
                    </Label>

                    {hayOpciones && !esNuevo && (
                      <Select value={selectedKey} onValueChange={handleProductoChange}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Seleccionar..." />
                        </SelectTrigger>
                        <SelectContent>
                          {opcionesStock.length > 0 && (
                            <>
                              <SelectItem value="__sep_stock__" disabled label="── Productos en stock ──">── Productos en stock ──</SelectItem>
                              {opcionesStock.map((p) => (
                                <SelectItem key={p.key} value={p.key} label={p.nombre}>
                                  {p.nombre}
                                  {p.cantidad != null && (
                                    <span className="text-muted-foreground ml-1">— {p.cantidad.toLocaleString("es-AR", { maximumFractionDigits: 2 })} {p.unidad_medida} disp.</span>
                                  )}
                                </SelectItem>
                              ))}
                            </>
                          )}
                          {opcionesRecurso.length > 0 && (
                            <>
                              <SelectItem value="__sep_rec__" disabled label="── Recursos / Equipos ──">── Recursos / Equipos ──</SelectItem>
                              {opcionesRecurso.map((r) => (
                                <SelectItem key={r.key} value={r.key} label={r.nombre}>
                                  {r.nombre}
                                  {r.tipo && <span className="text-muted-foreground ml-1">({r.tipo})</span>}
                                </SelectItem>
                              ))}
                            </>
                          )}
                          {opcionesStock.length === 0 && opcionesRecurso.length === 0 && (
                            <>
                              <SelectItem value="__sep_cat__" disabled label="── Catálogo ──">── Catálogo ──</SelectItem>
                              {opcionesCatalogo.map((p) => (
                                <SelectItem key={p.key} value={p.key} label={p.nombre}>
                                  {p.nombre}
                                  <span className="text-muted-foreground ml-1">({p.unidad_medida})</span>
                                </SelectItem>
                              ))}
                            </>
                          )}
                          <SelectItem value="__sep_nuevo__" disabled label="──────────────">──────────────</SelectItem>
                          <SelectItem value="__nuevo__" label="✏ Escribir nombre...">✏ Escribir nombre...</SelectItem>
                        </SelectContent>
                      </Select>
                    )}

                    {(!hayOpciones || esNuevo) && (
                      <>
                        <div className="flex gap-2 items-center">
                          <Input
                            autoFocus
                            list="catalogo-productos-mov"
                            value={nuevoNombre}
                            onChange={(e) => setNuevoNombre(e.target.value)}
                            placeholder="Ej: Capón, Novillo, Lechón..."
                            className="border-border flex-1"
                          />
                          {esNuevo && (
                            <button type="button" onClick={() => { setSelectedKey(""); setNuevoNombre("") }} className="text-xs text-muted-foreground hover:text-foreground underline whitespace-nowrap">
                              ← volver
                            </button>
                          )}
                        </div>
                        <datalist id="catalogo-productos-mov">
                          {productos.map((p) => (
                            <option key={p.id} value={p.nombre}>{p.unidad_medida}</option>
                          ))}
                        </datalist>
                        <p className="text-[10px] text-muted-foreground">Si no existe en el catálogo, se crea automáticamente.</p>
                      </>
                    )}
                  </div>
                )
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Cantidad</Label>
                  <Input name="cantidad" type="number" min="0.001" step="0.001" required className="border-border" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-foreground">Unidad</Label>
                  <Select name="unidad_medida" value={productoSeleccionado?.unidad_medida ?? unidad} onValueChange={(v) => setUnidad((v ?? "kg") as UnidadMedida)}>
                    <SelectTrigger className="border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIDADES.map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">
                  Precio unitario <span className="text-muted-foreground font-normal">(opcional)</span>
                </Label>
                <Input name="precio_unitario" type="number" min="0" step="0.01" placeholder="$/unidad" className="border-border" />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Fecha</Label>
                <Input
                  name="fecha"
                  type="date"
                  defaultValue={new Date().toISOString().split("T")[0]}
                  required
                  className="border-border"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-foreground">Observaciones</Label>
                <Textarea name="observaciones" rows={2} placeholder="Observaciones opcionales..." className="border-border resize-none" />
              </div>

              {error?.error && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">
                  {error.error}
                </p>
              )}
            </div>
          )}

          {/* Navegación */}
          <div className="flex justify-between mt-6 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              className="border-border gap-1"
              onClick={() => step === 1 ? handleOpenChange(false) : setStep((s) => (s - 1) as Step)}
            >
              {step === 1 ? "Cancelar" : <><ChevronLeft className="w-4 h-4" /> Atrás</>}
            </Button>

            {step < 3 ? (
              <Button
                type="button"
                disabled={step === 1 && !tipo}
                onClick={() => setStep((s) => (s + 1) as Step)}
                className="bg-primary hover:bg-primary text-white gap-1"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={pending || (esNuevo && !nuevoNombre.trim())}
                onClick={() => {
                  startTransition(() => {
                    setTimeout(() => {
                      if (!error?.error) handleOpenChange(false)
                    }, 500)
                  })
                }}
                className="bg-primary hover:bg-primary text-white"
              >
                {pending ? "Guardando..." : "Registrar movimiento"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
