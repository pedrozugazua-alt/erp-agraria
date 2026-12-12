import { redirect } from "next/navigation"
import { requireVer } from "@/lib/auth/gate"
import { getLotes } from "@/lib/queries/entornos"
import { getParcelasAgricolasMapeadas } from "@/lib/queries/agricola"
import { Topbar } from "@/components/shell/topbar"
import { SearchBar } from "@/components/ui/search-bar"
import { LotesPageContent } from "@/components/lotes/lotes-page-content"

export default async function LotesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const session = (await requireVer("lotes")).session
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const { q } = await searchParams
  const query = q?.toLowerCase().trim() ?? ""

  const [lotes, parcelas] = await Promise.all([
    getLotes(activeRole.escuela_id).catch(() => []),
    getParcelasAgricolasMapeadas(activeRole.escuela_id).catch(() => []),
  ])

  const lotesFiltrados = query
    ? lotes.filter((l) => {
        const prod = (l.productos as { nombre: string } | null)?.nombre?.toLowerCase() ?? ""
        const entorno = (l.entornos as { nombre: string } | null)?.nombre?.toLowerCase() ?? ""
        return l.codigo.toLowerCase().includes(query) || prod.includes(query) || entorno.includes(query)
      })
    : lotes

  return (
    <>
      <Topbar
        titulo="Lotes"
        subtitulo="Trazabilidad de producción"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? "Mi Escuela"}
      />

      <main className="p-3 sm:p-6 space-y-4">
        {lotes.length === 0 && parcelas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">🗂️</div>
            <h3 className="text-base font-semibold text-foreground mb-1">Sin lotes registrados</h3>
            <p className="text-sm text-muted-foreground">
              Los lotes permiten rastrear la producción desde su origen hasta la venta o consumo.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <SearchBar placeholder="Buscar código, producto, entorno..." className="flex-1 sm:flex-none" />
              {query && (
                <span className="text-xs text-muted-foreground">{lotesFiltrados.length} de {lotes.length} lotes</span>
              )}
            </div>

            <LotesPageContent
              lotes={lotes}
              lotesFiltrados={lotesFiltrados}
              query={query}
              parcelas={parcelas}
            />
          </>
        )}
      </main>
    </>
  )
}
