import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/actions"
import { Topbar } from "@/components/shell/topbar"
import { PerfilForm } from "@/components/perfil/perfil-form"
import { ROL_LABELS } from "@/lib/nav"
import { User } from "lucide-react"

export default async function PerfilPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const profile = session.profile

  const iniciales = profile
    ? `${profile.nombre?.[0] ?? ""}${profile.apellido?.[0] ?? ""}`.toUpperCase()
    : "??"

  return (
    <>
      <Topbar
        titulo="Mi perfil"
        subtitulo="Editá tus datos personales"
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6 max-w-3xl space-y-4">
        {/* Hero del perfil */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="bg-gradient-to-br from-success-muted to-success-muted px-5 py-5 flex items-center gap-4">
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" className="w-16 h-16 rounded-full object-cover border-4 border-white shadow-md" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-card border-4 border-white shadow-md flex items-center justify-center">
                <span className="text-xl font-bold text-success">{iniciales}</span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-semibold text-foreground truncate">
                {profile ? `${profile.apellido}, ${profile.nombre}` : "Sin nombre"}
              </h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-label font-semibold px-2 py-0.5 rounded bg-card/70 text-success">
                  {ROL_LABELS[activeRole.rol]}
                </span>
                <span className="text-xs text-foreground">
                  {activeRole.escuelas?.nombre}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{session.user.email}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Editar mis datos</h2>
          </div>
          <PerfilForm
            nombre={profile?.nombre ?? ""}
            apellido={profile?.apellido ?? ""}
            dni={profile?.dni ?? null}
            telefono={profile?.telefono ?? null}
            avatar_url={profile?.avatar_url ?? null}
          />
        </div>

        {/* Roles activos */}
        {session.roles.length > 1 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <h2 className="text-sm font-semibold text-foreground mb-3">Mis roles</h2>
            <div className="space-y-1">
              {session.roles.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-1.5 text-sm border-b border-border last:border-0">
                  <span className="text-foreground">{ROL_LABELS[r.rol]}</span>
                  <span className="text-xs text-muted-foreground">{r.escuelas?.nombre}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </>
  )
}
