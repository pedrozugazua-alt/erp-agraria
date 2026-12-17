"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getSession } from "@/lib/auth/actions"
import type { AppRole } from "@/types/database"
import { getPermisosRol } from "@/lib/queries/permisos"
import { editarModulo } from "@/lib/permisos"

const ADMINISTRAN_USUARIOS = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]
/** Dirección/secretaría crean cualquier usuario; jefes de área, solo docentes. */
function puedeCrear(rolSesion: string, rolNuevo: string) {
  return ADMINISTRAN_USUARIOS.includes(rolSesion) || (rolSesion === "jefe_area" && rolNuevo === "docente")
}

export async function crearUsuarioConRol(
  _prev: { error: string; password?: string } | null,
  formData: FormData
): Promise<{ error: string; password?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()
  const admin = createAdminClient()

  const nombre   = (formData.get("nombre")   as string).trim()
  const apellido = (formData.get("apellido") as string).trim()
  const dni      = (formData.get("dni")      as string).trim()
  const telefono = ((formData.get("telefono") as string) ?? "").trim()
  const email    = (formData.get("email")    as string).trim()
  if (!puedeCrear(session.roles[0].rol, formData.get("rol") as string)) return { error: "Tu rol solo puede dar de alta docentes" }
  const password = (formData.get("password") as string).trim()
  const rol      = formData.get("rol") as AppRole

  if (!nombre || !apellido || !email || !rol) return { error: "Completá los campos obligatorios" }
  if (password.length < 6) return { error: "La contraseña debe tener al menos 6 caracteres" }

  if (dni) {
    const { data: exists } = await supabase.from("profiles").select("id").eq("dni", dni).maybeSingle()
    if (exists) return { error: `Ya existe un usuario con DNI ${dni}. Usá "Asignar por DNI" en cambio.` }
  }

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nombre, apellido, dni: dni || null },
  })
  if (authError) return { error: authError.message }

  const userId = authData.user.id

  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId,
    nombre,
    apellido,
    dni: dni || null,
    telefono: telefono || null,
  })
  if (profileError) {
    await admin.auth.admin.deleteUser(userId)
    return { error: profileError.message }
  }

  const { error: roleError } = await admin.from("user_roles").insert({
    user_id: userId,
    escuela_id: escuelaId,
    rol,
    activo: true,
  })
  if (roleError) {
    await admin.auth.admin.deleteUser(userId)
    return { error: roleError.message }
  }

  revalidatePath("/configuracion", "layout")
  return null
}

export async function resetearPassword(
  _prev: { error?: string; ok?: boolean; password?: string } | null,
  formData: FormData
): Promise<{ error?: string; ok?: boolean; password?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }

  const userId = formData.get("user_id") as string
  const password = (formData.get("password") as string).trim()
  if (!userId) return { error: "Falta el usuario" }
  if (password.length < 6) return { error: "La contraseña debe tener al menos 6 caracteres" }

  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(userId, { password })
  if (error) return { error: error.message }

  return { ok: true, password }
}

export async function asignarResponsableEntorno(
  _prev: { error?: string; ok?: boolean; password?: string } | null,
  formData: FormData
): Promise<{ error?: string; ok?: boolean; password?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  const entornoId = formData.get("entorno_id") as string
  const rol = formData.get("rol") as AppRole
  const modo = (formData.get("modo") as string) || "existente"
  if (!entornoId || !rol) return { error: "Faltan datos" }

  let userId: string
  let nuevaPassword: string | undefined

  if (modo === "nueva") {
    const nombre = (formData.get("nombre") as string).trim()
    const apellido = (formData.get("apellido") as string).trim()
    const email = (formData.get("email") as string).trim()
    const password = (formData.get("password") as string).trim()
    if (!nombre || !apellido || !email) return { error: "Completá nombre, apellido y email" }
    if (password.length < 6) return { error: "La contraseña debe tener al menos 6 caracteres" }

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { nombre, apellido },
    })
    if (authError) return { error: authError.message }
    userId = authData.user.id
    nuevaPassword = password

    const { error: pErr } = await admin.from("profiles").upsert({ id: userId, nombre, apellido })
    if (pErr) { await admin.auth.admin.deleteUser(userId); return { error: pErr.message } }

    const { error: rErr } = await admin.from("user_roles").insert({ user_id: userId, escuela_id: escuelaId, rol, activo: true })
    if (rErr) { await admin.auth.admin.deleteUser(userId); return { error: rErr.message } }
  } else {
    userId = formData.get("user_id") as string
    if (!userId) return { error: "Elegí una persona" }
  }

  // Evitar duplicar el mismo responsable en el entorno
  const { data: yaExiste } = await admin
    .from("entorno_responsables")
    .select("id")
    .eq("entorno_id", entornoId)
    .eq("user_id", userId)
    .maybeSingle()

  if (!yaExiste) {
    const { error } = await admin.from("entorno_responsables").insert({ entorno_id: entornoId, user_id: userId, rol })
    if (error) return { error: error.message }
  }

  revalidatePath("/entornos")
  revalidatePath(`/entornos/${entornoId}`)
  return { ok: true, password: nuevaPassword }
}

/** Saca a una persona de los responsables de un entorno (no borra su usuario). */
export async function quitarResponsableEntorno(responsableId: string, entornoId: string): Promise<{ error?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const rol = session.roles[0].rol as AppRole
  const permisos = await getPermisosRol(session.roles[0].escuela_id, rol).catch(() => ({}))
  if (!editarModulo("entornos", rol, permisos, ["directora", "jefe_area", "director_provincial", "inspector"])) return { error: "Tu rol no puede cambiar responsables" }
  const admin = createAdminClient()
  const { error } = await admin.from("entorno_responsables").delete().eq("id", responsableId).eq("entorno_id", entornoId)
  if (error) return { error: error.message }
  revalidatePath("/entornos")
  revalidatePath(`/entornos/${entornoId}`)
  return {}
}

export async function crearMateria(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const anios = [...new Set(formData.getAll("anios").map(Number).filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b)

  const esGlobal = (formData.get("es_global") as string) === "true"
  const materiaPadreId = esGlobal ? null : ((formData.get("materia_padre_id") as string) || null)
  const diseno = (formData.get("diseno") as string) || null
  const base = {
    escuela_id: escuelaId,
    nombre: formData.get("nombre") as string,
    codigo: (formData.get("codigo") as string) || null,
    anio: anios[0] ?? null,
    anios,
    campo: (formData.get("campo") as string) || null,
  }

  let res = await supabase.from("materias").insert({ ...base, es_global: esGlobal, materia_padre_id: materiaPadreId, diseno })
  if (res.error && /es_global|materia_padre_id|diseno|column/i.test(res.error.message)) {
    res = await supabase.from("materias").insert(base) // fallback si la migración no está corrida
  }
  if (res.error) return { error: res.error.message }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function editarMateria(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const materiaId = formData.get("materia_id") as string
  if (!materiaId) return { error: "Falta la materia" }
  const nombre = (formData.get("nombre") as string)?.trim()
  if (!nombre) return { error: "El nombre es obligatorio" }

  const anios = [...new Set(formData.getAll("anios").map(Number).filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b)

  const esGlobal = (formData.get("es_global") as string) === "true"
  const materiaPadreId = esGlobal ? null : ((formData.get("materia_padre_id") as string) || null)
  const diseno = (formData.get("diseno") as string) || null
  const base = {
    nombre,
    codigo: (formData.get("codigo") as string)?.trim() || null,
    anio: anios[0] ?? null,
    anios,
    campo: (formData.get("campo") as string) || null,
  }

  let res = await supabase.from("materias")
    .update({ ...base, es_global: esGlobal, materia_padre_id: materiaPadreId, diseno })
    .eq("id", materiaId).eq("escuela_id", escuelaId).select("id")
  if (res.error && /es_global|materia_padre_id|diseno|column/i.test(res.error.message)) {
    res = await supabase.from("materias").update(base).eq("id", materiaId).eq("escuela_id", escuelaId).select("id") // fallback pre-migración
  }
  if (res.error) return { error: res.error.message }
  if (!res.data?.length) return { error: "No se pudo guardar (sin permisos de edición). Revisá las políticas RLS." }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarMateria(materiaId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  // No borrar si tiene docentes asignados (la asignación quedaría huérfana)
  const { count } = await supabase
    .from("asignacion_docentes")
    .select("*", { count: "exact", head: true })
    .eq("materia_id", materiaId)
  if (count) return { error: `La materia tiene ${count} asignación(es) de docente. Quitalas antes de borrar.` }

  const { data, error } = await supabase.from("materias").delete().eq("id", materiaId).eq("escuela_id", escuelaId).select("id")
  if (error) {
    // Probablemente tenga notas/calificaciones u otra referencia
    return { error: "No se pudo borrar: la materia tiene datos asociados (notas, intensificaciones, etc.)." }
  }
  if (!data?.length) return { error: "No se pudo borrar (sin permisos). Revisá las políticas RLS." }
  revalidatePath("/configuracion", "layout")
  return null
}

interface MateriaDependencias {
  asignaciones: number
  notas_avance: number
  calificaciones: number
  estados: number
  intensificaciones: number
  reeb: number
  grupos: number
  integraciones: number
  actas: number
  total: number
  alumnos: string[]     // nombres de alumnos afectados (capado)
  alumnosTotal: number
}

/** Cuenta los datos asociados a una materia y lista los alumnos afectados. */
export async function getMateriaDependencias(materiaId: string): Promise<MateriaDependencias> {
  const admin = createAdminClient()
  const cuenta = async (tabla: string) => {
    const { count } = await admin.from(tabla).select("*", { count: "exact", head: true }).eq("materia_id", materiaId)
    return count ?? 0
  }
  const [asignaciones, notas_avance, calificaciones, estados, intensificaciones, reeb, grupos, integraciones, actas] = await Promise.all([
    cuenta("asignacion_docentes"),
    cuenta("notas_avance"),
    cuenta("calificaciones"),
    cuenta("alumnos_materias_estado"),
    cuenta("intensificaciones"),
    cuenta("reeb_casos"),
    cuenta("grupos"),
    cuenta("integracion_materias"),
    cuenta("actas"),
  ])
  const total = asignaciones + notas_avance + calificaciones + estados + intensificaciones + reeb + grupos + integraciones + actas

  // Alumnos afectados (distintos) de las tablas por-alumno
  const alumnoIds = new Set<string>()
  for (const tabla of ["notas_avance", "calificaciones", "alumnos_materias_estado", "intensificaciones"]) {
    const { data } = await admin.from(tabla).select("alumno_id").eq("materia_id", materiaId)
    for (const r of (data ?? []) as { alumno_id: string | null }[]) if (r.alumno_id) alumnoIds.add(r.alumno_id)
  }
  let alumnos: string[] = []
  if (alumnoIds.size) {
    const { data } = await admin.from("alumnos").select("apellido, nombre").in("id", [...alumnoIds]).order("apellido")
    alumnos = ((data ?? []) as { apellido: string; nombre: string }[]).map((a) => `${a.apellido}, ${a.nombre}`)
  }

  return { asignaciones, notas_avance, calificaciones, estados, intensificaciones, reeb, grupos, integraciones, actas, total, alumnos, alumnosTotal: alumnoIds.size }
}

/**
 * Borra una materia junto con TODOS sus datos asociados (cascada manual en orden
 * de dependencias). Destructivo — se confirma en el popup. Solo dirección/admin.
 */
export async function eliminarMateriaForzado(materiaId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  // La materia debe pertenecer a la escuela del usuario (seguridad, admin bypassa RLS)
  const { data: mat } = await admin.from("materias").select("id, escuela_id").eq("id", materiaId).maybeSingle()
  if (!mat) return { error: "Materia no encontrada" }
  if ((mat as { escuela_id: string }).escuela_id !== escuelaId) return { error: "Sin autorización sobre esta materia" }

  // 1) Hijos de asignaciones (horarios) y de grupos (integrantes)
  const { data: asigs } = await admin.from("asignacion_docentes").select("id").eq("materia_id", materiaId)
  const asigIds = ((asigs ?? []) as { id: string }[]).map((a) => a.id)
  if (asigIds.length) await admin.from("horarios").delete().in("asignacion_id", asigIds)

  const { data: grps } = await admin.from("grupos").select("id").eq("materia_id", materiaId)
  const grpIds = ((grps ?? []) as { id: string }[]).map((g) => g.id)
  if (grpIds.length) await admin.from("grupo_integrantes").delete().in("grupo_id", grpIds)

  // 2) Tablas que pertenecen a la materia → se borran
  for (const tabla of ["asignacion_docentes", "grupos", "notas_avance", "calificaciones", "alumnos_materias_estado", "intensificaciones", "reeb_casos", "integracion_materias"]) {
    const { error } = await admin.from(tabla).delete().eq("materia_id", materiaId)
    if (error) return { error: `No se pudo borrar ${tabla}: ${error.message}` }
  }

  // 3) Registros propios que solo la mencionan → se les quita la materia (no se borran)
  for (const tabla of ["actas", "ef_planificacion"]) {
    const { error } = await admin.from(tabla).update({ materia_id: null }).eq("materia_id", materiaId)
    if (error) return { error: `No se pudo desvincular ${tabla}: ${error.message}` }
  }

  // 4) La materia
  const { error } = await admin.from("materias").delete().eq("id", materiaId)
  if (error) return { error: error.message }

  revalidatePath("/configuracion", "layout")
  return null
}

export async function asignarRolPorDni(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  const dni = formData.get("dni") as string
  const rol = formData.get("rol") as AppRole

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("dni", dni)
    .single()

  if (!profile) return { error: `No se encontró ningún usuario con DNI ${dni}` }

  const profileId = (profile as { id: string }).id

  const { data: existing } = await supabase
    .from("user_roles")
    .select("id, activo")
    .eq("user_id", profileId)
    .eq("escuela_id", escuelaId)
    .maybeSingle()

  if (existing) {
    if ((existing as { activo: boolean }).activo) {
      return { error: "El usuario ya tiene un rol activo en esta escuela" }
    }
    const { error } = await supabase
      .from("user_roles")
      .update({ rol, activo: true })
      .eq("id", (existing as { id: string }).id)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase
      .from("user_roles")
      .insert({ user_id: profileId, escuela_id: escuelaId, rol, activo: true })
    if (error) return { error: error.message }
  }

  revalidatePath("/configuracion", "layout")
  return null
}

export async function asignarDocente(
  cicloId: string,
  cursoId: string,
  materiaId: string,
  docenteId: string | null,
  grupoId: string | null = null
): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  // Buscar la asignación existente para (curso, materia, grupo)
  let q = supabase
    .from("asignacion_docentes")
    .select("id")
    .eq("curso_id", cursoId)
    .eq("materia_id", materiaId)
  q = grupoId ? q.eq("grupo_id", grupoId) : q.is("grupo_id", null)
  const { data: existente } = await q.maybeSingle()

  if (!docenteId) {
    // Sin docente → borrar la asignación (sus horarios caen en cascada)
    if (existente) await supabase.from("asignacion_docentes").delete().eq("id", (existente as { id: string }).id)
    revalidatePath("/configuracion", "layout")
    return null
  }

  if (existente) {
    // Cambiar docente conservando los horarios ya cargados
    const { error } = await supabase
      .from("asignacion_docentes")
      .update({ docente_id: docenteId })
      .eq("id", (existente as { id: string }).id)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from("asignacion_docentes").insert({
      escuela_id: escuelaId,
      ciclo_lectivo_id: cicloId,
      curso_id: cursoId,
      materia_id: materiaId,
      docente_id: docenteId,
      grupo_id: grupoId,
    })
    if (error) return { error: error.message }
  }

  revalidatePath("/configuracion", "layout")
  return null
}

// ── Grupos (subdivisiones de un curso) ────────────────────────────────
export async function crearGrupo(
  cicloId: string,
  cursoId: string,
  materiaId: string,
  nombre: string
): Promise<{ error?: string; id?: string }> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()
  const nom = nombre.trim()
  if (!nom) return { error: "Poné un nombre de grupo" }

  const { data, error } = await supabase
    .from("grupos")
    .insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoId, materia_id: materiaId, nombre: nom })
    .select("id")
    .single()
  if (error) return { error: error.message }
  revalidatePath("/configuracion", "layout")
  return { id: (data as { id: string }).id }
}

// Mete o saca un alumno de un grupo
export async function setIntegrante(
  grupoId: string,
  alumnoId: string,
  incluir: boolean
): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  if (incluir) {
    const { error } = await supabase
      .from("grupo_integrantes")
      .upsert({ escuela_id: escuelaId, grupo_id: grupoId, alumno_id: alumnoId }, { onConflict: "grupo_id,alumno_id" })
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase
      .from("grupo_integrantes")
      .delete()
      .eq("grupo_id", grupoId)
      .eq("alumno_id", alumnoId)
    if (error) return { error: error.message }
  }
  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarGrupo(grupoId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const supabase = await createClient()
  // Borra el grupo; sus asignaciones (y horarios) caen en cascada.
  const { error } = await supabase.from("grupos").delete().eq("id", grupoId)
  if (error) return { error: error.message }
  revalidatePath("/configuracion", "layout")
  return null
}

// ── Clases / horarios ─────────────────────────────────────────────────
// Una "clase" = un bloque día+hora con SU docente. Se modela como un
// horario colgado de la asignación (curso, materia, grupo, docente),
// que se crea al vuelo si no existe. Así un mismo curso+materia puede
// tener clases con docentes distintos.
export async function agregarClase(
  cicloId: string,
  cursoId: string,
  materiaId: string,
  docenteId: string,
  grupoId: string | null,
  grupoNuevo: string | null,
  diaSemana: number,
  horaInicio: string,
  horaFin: string,
  aula: string | null
): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const supabase = await createClient()

  if (!docenteId) return { error: "Elegí un docente" }
  if (!horaInicio || !horaFin) return { error: "Completá hora de inicio y de fin" }
  if (horaFin <= horaInicio) return { error: "La hora de fin debe ser posterior al inicio" }

  // Resolver grupo (crear si es nuevo)
  let gid = grupoId
  if (grupoNuevo && grupoNuevo.trim()) {
    const { data, error } = await supabase
      .from("grupos")
      .insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoId, materia_id: materiaId, nombre: grupoNuevo.trim() })
      .select("id").single()
    if (error) return { error: error.message }
    gid = (data as { id: string }).id
  }

  // Buscar/crear la asignación (curso, materia, grupo, docente)
  let q = supabase
    .from("asignacion_docentes")
    .select("id")
    .eq("curso_id", cursoId)
    .eq("materia_id", materiaId)
    .eq("docente_id", docenteId)
  q = gid ? q.eq("grupo_id", gid) : q.is("grupo_id", null)
  const { data: asig } = await q.maybeSingle()

  let asignacionId: string
  if (asig) {
    asignacionId = (asig as { id: string }).id
  } else {
    const { data, error } = await supabase
      .from("asignacion_docentes")
      .insert({
        escuela_id: escuelaId,
        ciclo_lectivo_id: cicloId,
        curso_id: cursoId,
        materia_id: materiaId,
        docente_id: docenteId,
        grupo_id: gid,
      })
      .select("id").single()
    if (error) {
      if (error.code === "23505")
        return { error: "Ese docente ya está asignado en este ámbito. Si querés dos docentes distintos para el mismo curso, dividí la materia en grupos." }
      return { error: error.message }
    }
    asignacionId = (data as { id: string }).id
  }

  const { error: hErr } = await supabase.from("horarios").insert({
    escuela_id: escuelaId,
    asignacion_id: asignacionId,
    dia_semana: diaSemana,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    aula: aula?.trim() || null,
  })
  if (hErr) return { error: hErr.message }

  revalidatePath("/configuracion", "layout")
  return null
}

export async function eliminarHorario(horarioId: string): Promise<{ error?: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const supabase = await createClient()

  // Recordar de qué asignación cuelga para limpiarla si queda vacía
  const { data: h } = await supabase
    .from("horarios")
    .select("asignacion_id")
    .eq("id", horarioId)
    .maybeSingle()

  const { error } = await supabase.from("horarios").delete().eq("id", horarioId)
  if (error) return { error: error.message }

  const asignacionId = (h as { asignacion_id: string } | null)?.asignacion_id
  if (asignacionId) {
    const { count } = await supabase
      .from("horarios")
      .select("*", { count: "exact", head: true })
      .eq("asignacion_id", asignacionId)
    if (!count) await supabase.from("asignacion_docentes").delete().eq("id", asignacionId)
  }

  revalidatePath("/configuracion", "layout")
  return null
}

// Solo dirección y secretaría gestionan accesos (antes la acción no chequeaba
// nada: cualquier usuario logueado podía revocar a otro).
const GESTIONAN_ACCESOS: AppRole[] = ["directora", "jefe_area", "administrativo", "director_provincial", "inspector"]

async function cambiarAccesoRol(userRolId: string, activo: boolean): Promise<void> {
  const session = await getSession()
  const rol = session?.roles[0]
  if (!rol || !GESTIONAN_ACCESOS.includes(rol.rol as AppRole)) return
  if (!activo && session!.roles.some((r) => r.id === userRolId)) return // nadie se revoca a sí mismo
  const supabase = await createClient()
  const base = supabase.from("user_roles")
  const filtro = <T extends { eq: (c: string, v: string) => T }>(q: T) => q.eq("id", userRolId).eq("escuela_id", rol.escuela_id)
  // Registro de quién y cuándo (columnas de 20261015_user_roles_auditoria.sql);
  // si todavía no existen, se hace el cambio igual sin registro.
  const { error } = await filtro(base.update({ activo, actualizado_at: new Date().toISOString(), actualizado_por: session!.user.id }))
  if (error) await filtro(supabase.from("user_roles").update({ activo }))
  revalidatePath("/configuracion", "layout")
}

export async function reactivarRol(formData: FormData): Promise<void> {
  await cambiarAccesoRol(formData.get("user_rol_id") as string, true)
}

export async function revocarRol(formData: FormData): Promise<void> {
  await cambiarAccesoRol(formData.get("user_rol_id") as string, false)
}

export async function editarUsuario(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  const admin = createAdminClient()

  const userId    = formData.get("user_id")    as string
  const userRolId = formData.get("user_rol_id") as string
  const nombre    = (formData.get("nombre")    as string).trim()
  const apellido  = (formData.get("apellido")  as string).trim()
  const dni       = (formData.get("dni")       as string).trim()
  const telefono  = (formData.get("telefono")  as string).trim()
  const rol       = formData.get("rol") as AppRole

  if (!nombre || !apellido) return { error: "Nombre y apellido son obligatorios" }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ nombre, apellido, dni: dni || null, telefono: telefono || null })
    .eq("id", userId)
  if (profileError) return { error: profileError.message }

  const { error: rolError } = await admin
    .from("user_roles")
    .update({ rol })
    .eq("id", userRolId)
  if (rolError) return { error: rolError.message }

  revalidatePath("/configuracion", "layout")
  return null
}

// ── Carga masiva de docentes ──────────────────────────────────────────
// Crea muchos usuarios con rol "docente" de una, a partir de una lista
// pegada "Apellido, Nombre" (una por línea). Genera email y contraseña
// placeholder (se pueden editar luego). Sólo sirve para que el docente
// exista y aparezca en la grilla de asignaciones / rankings.

const slug = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "")

export interface CargaDocentesResult {
  error?: string
  creados?: number
  omitidos?: number
  detalles?: string[]
  credenciales?: { nombre: string; apellido: string; email: string; password: string }[]
}

export async function crearDocentesMasivo(
  _prev: CargaDocentesResult | null,
  formData: FormData
): Promise<CargaDocentesResult | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  if (!puedeCrear(session.roles[0].rol, "docente")) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  const raw = (formData.get("lista") as string) ?? ""
  const lineas = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (!lineas.length) return { error: "Pegá al menos un docente (uno por línea)." }

  // Parseo + dedupe dentro del lote
  const vistos = new Set<string>()
  const docentes: { nombre: string; apellido: string }[] = []
  for (const linea of lineas) {
    let apellido: string, nombre: string
    if (linea.includes(",")) {
      const [ap, ...resto] = linea.split(",")
      apellido = ap.trim()
      nombre = resto.join(",").trim()
    } else {
      // "Nombre Apellido" → última palabra es apellido si hay más de una
      const partes = linea.split(/\s+/)
      if (partes.length > 1) {
        apellido = partes.slice(-1)[0]
        nombre = partes.slice(0, -1).join(" ")
      } else {
        apellido = linea
        nombre = ""
      }
    }
    if (!apellido) continue
    const key = `${slug(apellido)}|${slug(nombre)}`
    if (vistos.has(key)) continue
    vistos.add(key)
    docentes.push({ nombre, apellido })
  }

  let creados = 0
  let omitidos = 0
  const detalles: string[] = []
  const credenciales: { nombre: string; apellido: string; email: string; password: string }[] = []
  const emailsUsados = new Set<string>()

  for (const { nombre, apellido } of docentes) {
    const base = `${slug(nombre) || "doc"}.${slug(apellido) || "x"}`
    // email único dentro del lote
    let email = `${base}@docentes.local`
    let n = 1
    while (emailsUsados.has(email)) email = `${base}${++n}@docentes.local`
    emailsUsados.add(email)

    const password = `Doc-${slug(apellido).slice(0, 6) || "x"}-${Math.random().toString(36).slice(2, 7)}`

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre, apellido },
    })
    if (authError) {
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${authError.message}`)
      continue
    }
    const userId = authData.user.id

    const { error: profileError } = await admin.from("profiles").upsert({ id: userId, nombre, apellido })
    if (profileError) {
      await admin.auth.admin.deleteUser(userId)
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${profileError.message}`)
      continue
    }

    const { error: rolError } = await admin
      .from("user_roles")
      .insert({ user_id: userId, escuela_id: escuelaId, rol: "docente" as AppRole, activo: true })
    if (rolError) {
      await admin.auth.admin.deleteUser(userId)
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${rolError.message}`)
      continue
    }
    creados++
    credenciales.push({ nombre, apellido, email, password })
  }

  revalidatePath("/configuracion", "layout")
  return { creados, omitidos, detalles: detalles.slice(0, 10), credenciales }
}

// ── Importación de docentes desde Excel/CSV ───────────────────────────
// Lee un archivo .xlsx/.xls/.csv con columnas Apellido, Nombre,
// "Mail del abc", teléfono y DNI. Crea cada docente con su EMAIL REAL
// como usuario de login y su DNI como contraseña inicial (se cambia
// luego). Guarda dni y teléfono en el profile.

// Busca el índice de la columna cuyo encabezado normalizado matchea
function buscarCol(headers: string[], ...claves: string[]): number {
  return headers.findIndex((h) => {
    const norm = slug(h)
    return claves.some((c) => norm.includes(slug(c)))
  })
}

export async function importarDocentesArchivo(
  _prev: CargaDocentesResult | null,
  formData: FormData
): Promise<CargaDocentesResult | null> {
  const session = await getSession()
  if (!session?.roles.length) return { error: "Sin autorización" }
  if (!puedeCrear(session.roles[0].rol, "docente")) return { error: "Sin autorización" }
  const escuelaId = session.roles[0].escuela_id
  const admin = createAdminClient()

  const file = formData.get("archivo") as File | null
  if (!file || file.size === 0) return { error: "Subí un archivo .xlsx o .csv" }

  // Parseo del archivo (xlsx soporta también csv)
  const XLSX = await import("xlsx")
  let filas: (string | number)[][]
  try {
    const buf = Buffer.from(await file.arrayBuffer())
    const wb = XLSX.read(buf, { type: "buffer" })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    filas = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, blankrows: false })
  } catch (e) {
    return { error: `No se pudo leer el archivo: ${(e as Error).message}` }
  }
  if (filas.length < 2) return { error: "El archivo no tiene filas de datos." }

  // Encabezados (primera fila)
  const headers = (filas[0] ?? []).map((h) => String(h ?? ""))
  const iApellido = buscarCol(headers, "apellido")
  const iNombre = buscarCol(headers, "nombre")
  const iEmail = buscarCol(headers, "mail", "email", "correo")
  const iTel = buscarCol(headers, "telefono", "tel", "celular")
  const iDni = buscarCol(headers, "dni", "documento")
  if (iApellido === -1 || iNombre === -1) {
    return { error: "No encontré las columnas Apellido y Nombre en el encabezado." }
  }

  // Parseo + dedupe del lote
  const get = (fila: (string | number)[], i: number) =>
    i === -1 ? "" : String(fila[i] ?? "").trim()
  const vistos = new Set<string>()
  const docentes: { nombre: string; apellido: string; email: string; dni: string; telefono: string }[] = []
  for (const fila of filas.slice(1)) {
    const apellido = get(fila, iApellido)
    const nombre = get(fila, iNombre)
    if (!apellido && !nombre) continue
    const email = get(fila, iEmail).toLowerCase()
    const dni = get(fila, iDni).replace(/\D/g, "")
    const telefono = get(fila, iTel)
    const key = email || `${slug(apellido)}|${slug(nombre)}`
    if (vistos.has(key)) continue
    vistos.add(key)
    docentes.push({ nombre, apellido, email, dni, telefono })
  }
  if (!docentes.length) return { error: "No se encontraron docentes en el archivo." }

  let creados = 0
  let omitidos = 0
  const detalles: string[] = []
  const credenciales: { nombre: string; apellido: string; email: string; password: string }[] = []
  const emailsUsados = new Set<string>()

  for (const { nombre, apellido, dni, telefono, email: emailReal } of docentes) {
    // Email: real del abc, o generado si falta
    let email = emailReal
    if (!email) {
      const base = `${slug(nombre) || "doc"}.${slug(apellido) || "x"}`
      email = `${base}@docentes.local`
      let n = 1
      while (emailsUsados.has(email)) email = `${base}${++n}@docentes.local`
    }
    if (emailsUsados.has(email)) { omitidos++; detalles.push(`${apellido}, ${nombre}: email duplicado (${email})`); continue }
    emailsUsados.add(email)

    // Contraseña: el DNI (Supabase exige ≥6); si es corto/falta, generada
    const password = dni.length >= 6 ? dni : `Doc-${slug(apellido).slice(0, 6) || "x"}-${Math.random().toString(36).slice(2, 7)}`

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre, apellido, dni: dni || null },
    })
    if (authError) {
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${authError.message}`)
      continue
    }
    const userId = authData.user.id

    const { error: profileError } = await admin.from("profiles").upsert({
      id: userId, nombre, apellido, dni: dni || null, telefono: telefono || null,
    })
    if (profileError) {
      await admin.auth.admin.deleteUser(userId)
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${profileError.message}`)
      continue
    }

    const { error: rolError } = await admin
      .from("user_roles")
      .insert({ user_id: userId, escuela_id: escuelaId, rol: "docente" as AppRole, activo: true })
    if (rolError) {
      await admin.auth.admin.deleteUser(userId)
      omitidos++
      detalles.push(`${apellido}, ${nombre}: ${rolError.message}`)
      continue
    }
    creados++
    credenciales.push({ nombre, apellido, email, password })
  }

  revalidatePath("/configuracion", "layout")
  return { creados, omitidos, detalles: detalles.slice(0, 10), credenciales }
}
