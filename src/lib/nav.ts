import type { AppRole } from "@/types/database"

export interface NavItem {
  label: string
  href: string
  icon: string
  roles: AppRole[]  // roles que pueden ver este ítem; vacío = todos
  /** Módulo de permisos cuando no coincide con el href (atajos como /asistencia/lista). */
  modulo?: string
  /** No se muestra en el menú (se entra por pestañas), pero sigue en la matriz de permisos. */
  oculto?: boolean
  /** Roles que pueden entrar pero NO lo ven en el menú (llegan por otro lado). */
  ocultoPara?: AppRole[]
  /** Solo en el celular (la carga diaria se hace en el campo, no en la compu). */
  soloMovil?: boolean
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

const ALL_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora",
  "jefe_area", "maestro_seccion", "docente",
  "preceptora", "equipo_orientacion",
  "administrativo", "presidente_cooperadora", "auxiliar_campo", "panolero", "auxiliar",
]

// Pañol: lo administran pañoleros, jefes de área y dirección; el resto de
// producción entra a hacer pedidos.
export const PANOL_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora",
  "jefe_area", "maestro_seccion", "auxiliar_campo", "panolero",
]
export const PANOL_ADMIN_POR_DEFECTO: AppRole[] = ["directora", "director_provincial", "inspector", "jefe_area", "panolero"]

const SCHOOL_MANAGEMENT: AppRole[] = [
  "director_provincial", "inspector", "directora", "jefe_area", "administrativo",
]

const PRODUCTION_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora",
  "jefe_area", "maestro_seccion", "auxiliar_campo",
]

const ACADEMIC_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora",
  "jefe_area", "maestro_seccion", "docente",
  "preceptora", "equipo_orientacion",
]

// Flota: vehículos y combustibles (dirección, administración y campo)
export const FLOTA_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora", "administrativo",
  "jefe_area", "maestro_seccion", "auxiliar_campo",
]

// Quiénes ven el módulo de Control de Plagas (admins + campo + el operador dedicado)
export const PLAGAS_ROLES: AppRole[] = [
  "director_provincial", "inspector", "directora", "administrativo",
  "jefe_area", "maestro_seccion", "auxiliar_campo", "operador_plagas",
]

export const NAV: NavSection[] = [
  {
    items: [
      { label: "Inicio", href: "/dashboard", icon: "home", roles: ALL_ROLES },
    ],
  },
  {
    title: "Producción",
    items: [
      { label: "Cargar", href: "/cargar", icon: "plus-circle", roles: PRODUCTION_ROLES, soloMovil: true },
      { label: "Entornos", href: "/entornos", icon: "sprout", roles: PRODUCTION_ROLES },
      // Secretaría no ve producción por defecto (se habilita en Configuración → Permisos)
      { label: "Ventas y salidas", href: "/salidas", icon: "shopping-cart", roles: [...PRODUCTION_ROLES, "presidente_cooperadora"] },
      // Flota = Vehículos + Combustibles (pestañas dentro de la página)
      { label: "Flota", href: "/vehiculos", icon: "truck", roles: FLOTA_ROLES },
      // El pañol vive dentro de Entornos; acceso directo solo para quien no ve Entornos (pañolero)
      // (los roles de producción entran igual: ocultoPara solo lo saca del menú)
      { label: "Pañol", href: "/panol", icon: "wrench", roles: PANOL_ROLES, ocultoPara: PRODUCTION_ROLES },
      { label: "Combustibles", href: "/combustibles", icon: "fuel", roles: FLOTA_ROLES, oculto: true },
      { label: "Control de Plagas", href: "/plagas", icon: "bug", roles: PLAGAS_ROLES, oculto: true },
      // Viven dentro de cada entorno (Stock, Recursos, Canjes en Agricultura). Fuera del menú.
      { label: "Movimientos", href: "/movimientos", icon: "arrow-right-left", roles: PRODUCTION_ROLES, oculto: true },
      { label: "Stock", href: "/stock", icon: "package", roles: PRODUCTION_ROLES, oculto: true },
      { label: "Lotes", href: "/lotes", icon: "layers", roles: PRODUCTION_ROLES, oculto: true },
      { label: "Alimento", href: "/alimento", icon: "repeat", roles: PRODUCTION_ROLES, oculto: true },
      { label: "Recursos", href: "/recursos", icon: "wrench", roles: PRODUCTION_ROLES, oculto: true },
      { label: "Ventas de mostrador", href: "/ventas", icon: "shopping-cart", roles: PRODUCTION_ROLES, oculto: true },
    ],
  },
  {
    title: "Estudiantes",
    items: [
      { label: "Nómina", href: "/alumnos", icon: "users", roles: ACADEMIC_ROLES },
      // Asistencia = Tomar lista + Planilla mensual
      { label: "Asistencia", href: "/asistencia/lista", icon: "clipboard-check", roles: ACADEMIC_ROLES, modulo: "asistencia" },
      // Seguimiento = Alertas + Recursantes + Intensificación
      { label: "Seguimiento", href: "/alertas", icon: "alert-triangle", roles: ACADEMIC_ROLES },
      // Notas = Notas de avance + Calificaciones
      { label: "Notas", href: "/notas-avance", icon: "trending-up", roles: ACADEMIC_ROLES },
      { label: "Actas", href: "/actas", icon: "file-text", roles: ACADEMIC_ROLES },
      { label: "REEB", href: "/reeb", icon: "shield-alert", roles: ["director_provincial", "inspector", "directora", "jefe_area", "preceptora", "equipo_orientacion"] },
      { label: "Resumen académico", href: "/panel-academico", icon: "gauge", roles: ACADEMIC_ROLES, oculto: true },
      { label: "Recursantes", href: "/recursantes", icon: "refresh-cw", roles: ACADEMIC_ROLES, oculto: true },
      { label: "Intensificación", href: "/intensificacion", icon: "layers", roles: ACADEMIC_ROLES, oculto: true },
      // Comparte el permiso de "Notas" (no aparece aparte en la matriz)
      { label: "Calificaciones", href: "/calificaciones", icon: "graduation-cap", roles: ACADEMIC_ROLES, oculto: true, modulo: "notas-avance" },
      { label: "Planilla de asistencia", href: "/asistencia", icon: "clipboard-check", roles: ACADEMIC_ROLES, oculto: true },
    ],
  },
  {
    title: "Proyectos",
    items: [
      // Pasantías + Actividades + Integraciones
      { label: "Pasantías y actividades", href: "/pasantias", icon: "calendar-days", roles: ACADEMIC_ROLES },
      { label: "Actividades", href: "/actividades", icon: "book-open", roles: ACADEMIC_ROLES, oculto: true },
      { label: "Integraciones", href: "/integraciones", icon: "link", roles: ACADEMIC_ROLES, oculto: true },
    ],
  },
  {
    title: "Gestión",
    items: [
      { label: "Cooperadora", href: "/cooperadora", icon: "shopping-cart", roles: ["directora", "jefe_area", "administrativo", "presidente_cooperadora", "director_provincial", "inspector"] },
      { label: "Comedor", href: "/comedor", icon: "utensils", roles: ["directora", "administrativo", "jefe_area", "maestro_seccion", "director_provincial", "inspector"] },
      { label: "Finanzas", href: "/finanzas", icon: "landmark", roles: ["directora", "jefe_area", "administrativo", "presidente_cooperadora", "director_provincial", "inspector"] },
      { label: "Reportes", href: "/reportes", icon: "bar-chart-2", roles: ["directora", "jefe_area", "director_provincial", "inspector", "administrativo"] },
      { label: "Configuración", href: "/configuracion", icon: "settings", roles: [...SCHOOL_MANAGEMENT, "jefe_area"] },
    ],
  },
]

export function filterNav(rol: AppRole): NavSection[] {
  return NAV.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => item.roles.length === 0 || item.roles.includes(rol)
    ),
  })).filter((section) => section.items.length > 0)
}

export const ROL_LABELS: Record<AppRole, string> = {
  director_provincial: "Director/a Provincial",
  inspector:           "Inspector/a",
  directora:           "Directora / Director",
  jefe_area:           "Jefe/a de Área",
  maestro_seccion:     "Maestro/a de Sección",
  docente:             "Docente",
  preceptora:          "Preceptor/a",
  equipo_orientacion:  "EOE · Equipo de Orientación",
  administrativo:      "Secretaría",
  presidente_cooperadora: "Pte. Cooperadora",
  auxiliar_campo:      "Auxiliar de Campo",
  auxiliar:            "Auxiliar",
  operador_plagas:     "Operador/a de Plagas",
  panolero:            "Pañolero/a",
}

// Roles que se pueden asignar a un usuario de la escuela (excluye los provinciales,
// que no se cargan a nivel escuela). Lista única para todos los diálogos de usuarios.
export const ROLES_ASIGNABLES: AppRole[] = [
  "directora", "jefe_area", "maestro_seccion", "auxiliar_campo", "docente",
  "preceptora", "equipo_orientacion", "administrativo", "presidente_cooperadora",
  "panolero", "operador_plagas", "auxiliar",
]

// ────────────────────────────────────────────────────────────────
// Destinos rápidos de la barra inferior (mobile)
// ────────────────────────────────────────────────────────────────
// Los 26 ítems del menú no caben en un celular: hay que scrollear dentro del
// drawer para llegar a lo que se usa todos los días. Acá se declara, por rol,
// qué 4 pantallas van al alcance del pulgar; el 5º lugar lo ocupa siempre
// "Más", que abre el menú completo (ningún ítem se pierde).
//
// El orden importa: primero lo que ese rol abre para CARGAR datos, no para
// consultarlos.
export const QUICK_NAV: Partial<Record<AppRole, string[]>> = {
  // Campo: carga de producción y control de stock.
  auxiliar_campo:  ["/dashboard", "/cargar", "/entornos", "/salidas"],
  jefe_area:       ["/dashboard", "/cargar", "/entornos", "/alumnos"],
  maestro_seccion: ["/dashboard", "/cargar", "/entornos", "/alumnos"],
  // Aula: asistencia y notas.
  docente:         ["/dashboard", "/alumnos", "/asistencia", "/notas-avance"],
  preceptora:      ["/dashboard", "/alumnos", "/asistencia/lista", "/alertas"],
  equipo_orientacion: ["/dashboard", "/alumnos", "/alertas", "/reeb"],
  // Gestión: plata y papeles.
  administrativo:  ["/dashboard", "/cooperadora", "/finanzas", "/alumnos"],
  presidente_cooperadora: ["/dashboard", "/cooperadora", "/finanzas", "/salidas"],
  // Dirección: mirada macro.
  directora:           ["/dashboard", "/alumnos", "/entornos", "/cooperadora"],
  director_provincial: ["/dashboard", "/alumnos", "/entornos", "/reportes"],
  inspector:           ["/dashboard", "/alumnos", "/entornos", "/reportes"],
  operador_plagas:     ["/plagas"],
  panolero:            ["/dashboard", "/panol", "/vehiculos", "/entornos"],
}

/** Ítems de la barra inferior para un rol, ya resueltos contra el NAV. */
export function quickNavItems(rol: AppRole): NavItem[] {
  const hrefs = QUICK_NAV[rol] ?? ["/dashboard", "/entornos", "/alumnos", "/cooperadora"]
  const todos = NAV.flatMap((s) => s.items)
  return hrefs
    .map((h) => todos.find((i) => i.href === h))
    .filter((i): i is NavItem => Boolean(i))
}
