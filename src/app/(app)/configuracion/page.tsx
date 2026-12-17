import { redirect } from "next/navigation"
import Link from "next/link"
import { getSession } from "@/lib/auth/actions"
import { getUsuariosEscuela } from "@/lib/queries/configuracion"
import { getCiclos, getCicloActivo, getCursos, getMaterias, getAsignaciones } from "@/lib/queries/academico"
import { getCuentas } from "@/lib/queries/finanzas"
import { getClientes } from "@/lib/queries/clientes"
import { Topbar } from "@/components/shell/topbar"
import {
  Users,
  CalendarDays,
  BookOpen,
  GraduationCap,
  Wallet,
  Building2,
  ShieldCheck,
  LockKeyhole,
  ChevronRight,
} from "lucide-react"

// Jefes de área también entran (Permisos por rol queda solo para dirección/secretaría)
const PUEDE_CONFIGURAR = ["directora", "administrativo", "director_provincial", "inspector", "jefe_area"]

interface HubCard {
  href: string
  icon: typeof Users
  titulo: string
  descripcion: string
  kpi: string
  iconBg: string
  iconColor: string
}

export default async function ConfiguracionPage() {
  const session = await getSession()
  if (!session?.roles.length) redirect("/login")

  const activeRole = session.roles[0]
  const escuelaId = activeRole.escuela_id

  if (!PUEDE_CONFIGURAR.includes(activeRole.rol)) redirect("/dashboard")
  const esJefe = activeRole.rol === "jefe_area"

  const [usuarios, ciclos, cicloActivo, materias, cuentas, clientes] = await Promise.all([
    getUsuariosEscuela(escuelaId).catch(() => []),
    getCiclos(escuelaId).catch(() => []),
    getCicloActivo(escuelaId).catch(() => null),
    getMaterias(escuelaId).catch(() => []),
    getCuentas(escuelaId).catch(() => []),
    getClientes(escuelaId).catch(() => []),
  ])

  const cursosActivoCiclo = cicloActivo
    ? await getCursos(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const asignaciones = cicloActivo
    ? await getAsignaciones(escuelaId, cicloActivo.id).catch(() => [])
    : []

  const clientesActivos = clientes.filter((c) => c.activo).length

  const cards: HubCard[] = ([
    {
      href: "/configuracion/usuarios",
      icon: Users,
      titulo: esJefe ? "Docentes" : "Usuarios y roles",
      descripcion: esJefe ? "Dar de alta docentes (de a uno o con planilla)" : "Crear cuentas, asignar roles, dar de baja",
      kpi: `${usuarios.length} usuario${usuarios.length !== 1 ? "s" : ""} activo${usuarios.length !== 1 ? "s" : ""}`,
      iconBg: "bg-success-muted",
      iconColor: "text-success",
    },
    {
      href: "/configuracion/ciclos",
      icon: CalendarDays,
      titulo: "Ciclos y cursos",
      descripcion: "Ciclos lectivos, cursos y divisiones",
      kpi: cicloActivo
        ? `Ciclo ${cicloActivo.anio} · ${cursosActivoCiclo.length} curso${cursosActivoCiclo.length !== 1 ? "s" : ""}`
        : `${ciclos.length} ciclo${ciclos.length !== 1 ? "s" : ""} · sin activo`,
      iconBg: "bg-info-muted",
      iconColor: "text-info",
    },
    {
      href: "/configuracion/materias",
      icon: BookOpen,
      titulo: "Materias",
      descripcion: "Catálogo curricular por año y campo",
      kpi: `${materias.length} materia${materias.length !== 1 ? "s" : ""}`,
      iconBg: "bg-warning-muted",
      iconColor: "text-warning",
    },
    {
      href: "/configuracion/asignaciones",
      icon: GraduationCap,
      titulo: "Asignaciones docentes",
      descripcion: "Quién da cada materia en cada curso",
      kpi: cicloActivo
        ? `${asignaciones.length} asignación${asignaciones.length !== 1 ? "es" : ""} · ciclo ${cicloActivo.anio}`
        : "Requiere ciclo activo",
      iconBg: "bg-info-muted",
      iconColor: "text-info",
    },
    {
      href: "/configuracion/cuentas",
      icon: Wallet,
      titulo: "Cuentas contables",
      descripcion: "Categorías de ingresos y egresos",
      kpi: `${cuentas.length} cuenta${cuentas.length !== 1 ? "s" : ""}`,
      iconBg: "bg-warning-muted",
      iconColor: "text-warning",
    },
    {
      href: "/configuracion/clientes",
      icon: Building2,
      titulo: "Clientes / Destinos",
      descripcion: "Comedor, kiosco, asilos y compradores externos",
      kpi: `${clientesActivos} activo${clientesActivos !== 1 ? "s" : ""}${clientes.length - clientesActivos > 0 ? ` · ${clientes.length - clientesActivos} inactivo${clientes.length - clientesActivos !== 1 ? "s" : ""}` : ""}`,
      iconBg: "bg-success-muted",
      iconColor: "text-success",
    },
    {
      href: "/configuracion/permisos",
      icon: ShieldCheck,
      titulo: "Permisos por rol",
      descripcion: "Qué ve y qué edita cada rol en el sistema",
      kpi: "Visibilidad y edición por módulo",
      iconBg: "bg-[#fde8e8]",
      iconColor: "text-danger",
    },
    {
      href: "/configuracion/ventanas-carga",
      icon: LockKeyhole,
      titulo: "Ventanas de carga",
      descripcion: "Qué instancia de notas pueden cargar los docentes",
      kpi: "Abrir/cerrar avances y cuatrimestres",
      iconBg: "bg-info-muted",
      iconColor: "text-info",
    },
  ] as HubCard[]).filter((c) => !(esJefe && c.href === "/configuracion/permisos"))

  return (
    <>
      <Topbar
        titulo="Configuración"
        subtitulo={activeRole.escuelas?.nombre ?? ""}
        rol={activeRole.rol}
        escuelaNombre={activeRole.escuelas?.nombre ?? ""}
      />

      <main className="p-3 sm:p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">Administración de la escuela</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Gestioná usuarios, ciclos, materias y catálogos institucionales.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {cards.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group bg-card border border-border rounded-lg p-5 hover:border-primary hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-10 h-10 rounded-lg ${card.iconBg} flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <h3 className="text-sm font-semibold text-foreground mb-1">{card.titulo}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed mb-3">{card.descripcion}</p>
                <p className="text-xs font-medium text-foreground bg-background inline-block px-2 py-1 rounded">
                  {card.kpi}
                </p>
              </Link>
            )
          })}
        </div>
      </main>
    </>
  )
}
