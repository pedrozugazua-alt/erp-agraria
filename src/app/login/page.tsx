"use client"

import { use, useActionState } from "react"
import { signIn, signOut } from "@/lib/auth/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function LoginPage({ searchParams }: { searchParams: Promise<{ sin_rol?: string }> }) {
  const [state, action, pending] = useActionState(signIn, null)
  const sinRol = use(searchParams).sin_rol === "1"

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="inline-flex flex-col items-center mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-escuela.png" alt="Escuela Agraria Bernardo Yraizoz" className="w-28 h-28 mb-2 object-contain drop-shadow-md" />
            <span className="font-semibold text-foreground text-base">Escuela Agraria Bernardo Yraizoz</span>
          </div>
          <h1 className="text-xl font-semibold text-foreground">Ingresar al sistema</h1>
          <p className="text-sm text-muted-foreground mt-1">Sistema de Gestión Agropecuaria</p>
        </div>

        {sinRol && (
          <div className="mb-4 rounded-lg border border-warning/30 bg-warning-muted p-4 text-sm">
            <p className="font-semibold text-warning">Tu usuario no tiene acceso activo</p>
            <p className="mt-1 text-foreground/80">
              Iniciaste sesión, pero tu rol en la escuela está desactivado. Pedile a dirección que lo reactive
              desde Configuración → Usuarios.
            </p>
            <form action={signOut} className="mt-3">
              <Button type="submit" variant="outline" className="w-full border-border">Salir e ingresar con otra cuenta</Button>
            </form>
          </div>
        )}

        <div className="bg-card rounded-lg border border-border p-6 shadow-sm">
          <form action={action} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-foreground">
                Correo electrónico
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="usuario@escuela.edu.ar"
                required
                className="border-border"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium text-foreground">
                Contraseña
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                className="border-border"
              />
            </div>

            {state?.error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded border border-red-200">
                {state.error}
              </p>
            )}

            <Button
              type="submit"
              disabled={pending}
              className="w-full bg-primary hover:bg-primary text-white"
            >
              {pending ? "Ingresando..." : "Ingresar"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
