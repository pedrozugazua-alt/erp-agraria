import Link from "next/link"
import { ChevronRight, ClipboardCheck, HandHeart, Moon, Sun } from "lucide-react"
import { NAV, ROL_LABELS } from "@/lib/nav"
import { puedeVer, moduloDeItem, type PermisoMap } from "@/lib/permisos"
import { navIcon } from "@/components/shell/nav-icons"
import { getCicloActivo, getCursos } from "@/lib/queries/academico"
import { getNomina } from "@/lib/queries/nomina"
import { getComensalesDia } from "@/lib/queries/comensales"
import { getAlertasPedagogicas } from "@/lib/queries/alertas"
import { KpiStrip, KpiCell } from "@/components/estudiantes/piezas"
import { hoyISO } from "@/lib/utils"
import type { AppRole } from "@/types/database"

// ────────────────────────────────────────────────────────────────────────
// Inicio para los roles que NO son dirección / jefatura: sin producción ni
// caja. Muestra lo de hoy que le sirve a ese rol y los accesos que tiene
// habilitados en la matriz de permisos.
// ────────────────────────────────────────────────────────────────────────

const VE_LISTA: AppRole[] = ["preceptora", "administrativo", "equipo_orientacion"]
const VE_SEGUIMIENTO: AppRole[] = ["preceptora", "equipo_orientacion"]

export async function InicioRol({ rol, escuelaId, nombre, permisos }: {
  rol: AppRole
  escuelaId: string
  nombre: string
  permisos: PermisoMap
}) {
  const hoyLabel = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" })
  const ciclo = VE_LISTA.includes(rol) ? await getCicloActivo(escuelaId).catch(() => null) : null

  let hoy: React.ReactNode = null
  if (ciclo) {
    const cursos = await getCursos(escuelaId, ciclo.id).catch(() => [])
    const [nomina, alertas] = await Promise.all([
      getNomina(escuelaId, ciclo, cursos),
      VE_SEGUIMIENTO.includes(rol) ? getAlertasPedagogicas(escuelaId, ciclo.id).catch(() => null) : Promise.resolve(null),
    ])
    const c = await getComensalesDia(ciclo.id, hoyISO(), nomina.cursos)
    hoy = (
      <KpiStrip>
        <KpiCell label="Listas tomadas hoy" valor={`${c.cursosTomados}/${c.cursos.length}`} href="/asistencia/lista"
          tono={c.cursosTomados === c.cursos.length ? "exito" : "atencion"}
          sub={<span className="inline-flex items-center gap-1 font-semibold text-primary"><ClipboardCheck className="size-3.5" /> Tomar lista →</span>} />
        <KpiCell label="Comedor hoy" href="/asistencia/lista"
          sub={c.estimado ? <span className="text-warning">estimado hasta completar las listas</span> : "con todas las listas tomadas"}>
          <div className="mt-1 flex gap-5">
            <div><p className="font-mono text-[28px] font-semibold leading-none tabular">{c.mediodia}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground"><Sun className="size-3" /> mediodía</p></div>
            <div><p className="font-mono text-[28px] font-semibold leading-none tabular">{c.noche}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground"><Moon className="size-3" /> noche</p></div>
          </div>
        </KpiCell>
        <KpiCell label="Matrícula actual" valor={nomina.matricula.actual} unidad={`de ${nomina.matricula.inicial}`} href="/alumnos"
          sub={`${nomina.matricula.residentes} residentes`} />
        {alertas ? (
          <KpiCell label="Necesitan intervención" valor={alertas.alto} tono="riesgo" href="/alertas?nivel=alto"
            sub={<span className="inline-flex items-center gap-1 font-semibold text-primary"><HandHeart className="size-3.5" /> Ir a Seguimiento →</span>} />
        ) : (
          <KpiCell label="Bajas en el año" valor={nomina.matricula.bajas} href="/alumnos?estado=bajas" sub="pases y abandonos" />
        )}
      </KpiStrip>
    )
  }

  // Accesos: lo que este rol ve en el menú, agrupado igual que el menú
  const secciones = NAV.map((s) => ({
    titulo: s.title,
    items: s.items.filter((i) => i.href !== "/dashboard" && !i.oculto && puedeVer(moduloDeItem(i), rol, permisos)),
  })).filter((s) => s.items.length)

  return (
    <main className="mx-auto max-w-[1280px] space-y-6 p-3 sm:p-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Hola, {nombre}</h2>
        <p className="text-sm capitalize text-muted-foreground">{hoyLabel} · {ROL_LABELS[rol] ?? rol}</p>
      </div>

      {hoy}

      {secciones.map((s) => (
        <section key={s.titulo ?? "inicio"}>
          {s.titulo && <h3 className="mb-2 text-sm font-semibold text-foreground">{s.titulo}</h3>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
            {s.items.map((i) => {
              const Icon = navIcon(i.icon)
              return (
                <Link key={i.href} href={i.href}
                  className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success-muted text-primary"><Icon className="size-5" /></span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{i.label}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              )
            })}
          </div>
        </section>
      ))}

      {secciones.length === 0 && (
        <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Tu rol todavía no tiene módulos habilitados. Pedile a dirección que los active en Configuración → Permisos.
        </p>
      )}
    </main>
  )
}
