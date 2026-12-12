import { redirect } from "next/navigation"
import Link from "next/link"
import { Bug, LogOut, ArrowLeft } from "lucide-react"
import { getSession, signOut } from "@/lib/auth/actions"
import { getEscuelaCentro } from "@/lib/queries/escuela"
import { getTrampas, getCuevas, getHallazgos, getInspeccionesEscuela } from "@/lib/queries/plagas"
import { PlagasCliente } from "@/components/plagas/plagas-cliente"

export default async function PlagasPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")
  const escuelaId = session.roles[0].escuela_id

  // El operador dedicado solo ve plagas; los demás roles también llegan a este módulo.
  const soloPlagas = session.roles.every((r) => r.rol === "operador_plagas")

  const [trampas, cuevas, hallazgos, inspecciones, escuelaCentro] = await Promise.all([
    getTrampas(escuelaId).catch(() => []),
    getCuevas(escuelaId).catch(() => []),
    getHallazgos(escuelaId).catch(() => []),
    getInspeccionesEscuela(escuelaId).catch(() => []),
    getEscuelaCentro(escuelaId).catch(() => null),
  ])

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-6">
      {/* Encabezado del módulo */}
      <header className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#ea580c] text-white flex items-center justify-center">
            <Bug className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-semibold text-foreground">Control de Plagas</h1>
            <p className="text-xs text-muted-foreground">{session.roles[0].escuelas?.nombre ?? "Mi Escuela"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!soloPlagas && (
            <Link href="/dashboard" className="text-xs text-foreground border border-border bg-card px-3 py-1.5 rounded-lg hover:bg-card inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Volver al sistema
            </Link>
          )}
          <form action={signOut}>
            <button type="submit" className="text-xs text-muted-foreground border border-border bg-card px-3 py-1.5 rounded-lg hover:bg-card inline-flex items-center gap-1">
              <LogOut className="w-3.5 h-3.5" /> Salir
            </button>
          </form>
        </div>
      </header>

      <PlagasCliente
        trampas={trampas}
        cuevas={cuevas}
        hallazgos={hallazgos}
        inspecciones={inspecciones}
        escuelaCentro={escuelaCentro}
      />
    </div>
  )
}
