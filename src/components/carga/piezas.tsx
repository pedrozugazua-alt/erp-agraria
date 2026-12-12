"use client"

import { useState } from "react"
import { Check, Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"

// Piezas de formulario del rediseño mobile: grandes, claras, iguales en todo el sistema.

export const hoyISO = () => new Date().toLocaleDateString("en-CA")
export const ayerISO = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString("en-CA") }

export function Pregunta({ children }: { children: React.ReactNode }) {
  return <p className="text-base font-extrabold text-foreground">{children}</p>
}

export function Opcion({ activo, onClick, children, className }: { activo: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activo}
      className={cn("flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-[15px] font-bold leading-tight transition-colors",
        activo ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:bg-muted", className)}>
      {activo && <Check className="size-4 shrink-0" strokeWidth={3} />}{children}
    </button>
  )
}

/** ¿Qué día? Hoy (por defecto) · Ayer · Otro día */
export function Fecha({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [otra, setOtra] = useState(value !== hoyISO() && value !== ayerISO())
  return (
    <div className="flex flex-col gap-2">
      <Pregunta>¿Qué día?</Pregunta>
      <div className="grid grid-cols-3 gap-2">
        <Opcion activo={!otra && value === hoyISO()} onClick={() => { setOtra(false); onChange(hoyISO()) }}>Hoy</Opcion>
        <Opcion activo={!otra && value === ayerISO()} onClick={() => { setOtra(false); onChange(ayerISO()) }}>Ayer</Opcion>
        <Opcion activo={otra} onClick={() => setOtra(true)}>Otro día</Opcion>
      </div>
      {otra && <input type="date" max={hoyISO()} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-12 rounded-xl border-2 border-border bg-card px-3 text-base" aria-label="Día" />}
    </div>
  )
}

/** Número grande con − y + */
export function Contador({ label, value, onChange, min = 0, paso = 1, unidad }: { label: string; value: number; onChange: (n: number) => void; min?: number; paso?: number; unidad?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Pregunta>{label}</Pregunta>
      <div className="flex items-center gap-2 rounded-2xl border-2 border-border bg-card p-2">
        <button type="button" aria-label="Restar" onClick={() => onChange(Math.max(min, value - paso))} className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted active:bg-border"><Minus className="size-6" /></button>
        <div className="min-w-0 flex-1 text-center">
          <input inputMode="decimal" value={value} onChange={(e) => onChange(Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, "")) || 0)} className="w-full bg-transparent text-center font-mono text-3xl font-semibold outline-none" aria-label={label} />
          {unidad && <p className="text-xs text-muted-foreground">{unidad}</p>}
        </div>
        <button type="button" aria-label="Sumar" onClick={() => onChange(Math.round((value + paso) * 100) / 100)} className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary text-white active:opacity-90"><Plus className="size-6" /></button>
      </div>
    </div>
  )
}

export function Guardar({ pending, onClick, children, peligro }: { pending: boolean; onClick: () => void; children: React.ReactNode; peligro?: boolean }) {
  return (
    <button type="button" disabled={pending} onClick={onClick}
      className={cn("min-h-14 w-full rounded-2xl text-lg font-extrabold text-white disabled:opacity-60", peligro ? "bg-danger" : "bg-primary")}>
      {pending ? "Guardando…" : children}
    </button>
  )
}

export function Campo({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm font-bold text-foreground">
      {label}
      <input {...props} className={cn("min-h-12 rounded-xl border-2 border-border bg-card px-3 text-base font-normal", props.className)} />
    </label>
  )
}
