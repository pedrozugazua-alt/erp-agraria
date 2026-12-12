// Carga académica idempotente a Supabase desde scripts/data.json
// Uso: node scripts/seed-academico.mjs
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

// ── env ──
const env = {}
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})
const data = JSON.parse(readFileSync("scripts/data.json", "utf8"))

const tally = {}
const bump = (k, n = 1) => { tally[k] = (tally[k] ?? 0) + n }
const warn = []

const VAL = { "trayectoria en proceso": "en_proceso", "trayectoria sostenida": "sostenida", "trayectoria discontinua": "discontinua" }
const EST = { "aprobada": "aprobada", "aprobada por intensificación": "aprobada", "desaprobada": "desaprobada", "previa": "previa", "pendiente": "pendiente", "recursa": "recursada", "recursada": "recursada", "cursando": "cursando" }
const INST = { "diciembre": "diciembre", "febrero": "febrero", "marzo": "marzo" }
const RES = { "aprobó": "aprobada", "aprobado": "aprobada", "no aprobó": "desaprobada", "desaprobó": "desaprobada", "ausente": "ausente", "pendiente": "pendiente" }
const lc = (s) => (s ?? "").toString().trim().toLowerCase()

// ── 1. escuela + ciclo ──
const { data: esc } = await sb.from("escuelas").select("id, nombre").limit(1).single()
const escuelaId = esc.id
const anio = data.institucion?.ciclo_lectivo ?? 2026
let { data: ciclo } = await sb.from("ciclos_lectivos").select("id, anio").eq("escuela_id", escuelaId).eq("anio", anio).maybeSingle()
if (!ciclo) {
  const r = await sb.from("ciclos_lectivos").insert({ escuela_id: escuelaId, anio, activo: true }).select("id, anio").single()
  ciclo = r.data; bump("ciclos")
}
const cicloId = ciclo.id
console.log(`Escuela: ${esc.nombre} · Ciclo ${ciclo.anio} (${cicloId})`)

// ── 2. cursos ──
const ckey = (a, d) => `${a}-${d}`
const { data: cursosEx } = await sb.from("cursos").select("id, anio_cursada, division").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId)
const cursoMap = new Map((cursosEx ?? []).map((c) => [ckey(c.anio_cursada, String(c.division)), c.id]))
const jsonCurso = new Map()
for (const c of data.cursos ?? []) {
  const division = c.division == null ? "Única" : String(c.division)
  const key = ckey(c.anio, division)
  if (!cursoMap.has(key)) {
    const { data: row, error } = await sb.from("cursos").insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, anio_cursada: c.anio, division, turno: c.turno ?? null }).select("id").single()
    if (error) { warn.push(`curso ${c.nombre}: ${error.message}`); continue }
    cursoMap.set(key, row.id); bump("cursos")
  }
  jsonCurso.set(c.id, cursoMap.get(key))
}

// ── 3. materias (con fallback si no existe columna campo) ──
const { data: matEx } = await sb.from("materias").select("id, nombre").eq("escuela_id", escuelaId)
const matMap = new Map((matEx ?? []).map((m) => [lc(m.nombre), m.id]))
const jsonMat = new Map()
for (const m of data.materias ?? []) {
  let id = matMap.get(lc(m.nombre))
  if (!id) {
    let r = await sb.from("materias").insert({ escuela_id: escuelaId, nombre: m.nombre, campo: m.campo ?? null }).select("id").single()
    if (r.error) r = await sb.from("materias").insert({ escuela_id: escuelaId, nombre: m.nombre }).select("id").single()
    if (r.error) { warn.push(`materia ${m.nombre}: ${r.error.message}`); continue }
    id = r.data.id; matMap.set(lc(m.nombre), id); bump("materias")
  }
  jsonMat.set(m.id, id)
}

// ── periodos (cuatrimestres) find-or-create por numero ──
const { data: perEx } = await sb.from("periodos_evaluacion").select("id, numero").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId)
const perByNum = new Map((perEx ?? []).map((p) => [p.numero, p.id]))
async function periodo(numero, nombre) {
  if (perByNum.has(numero)) return perByNum.get(numero)
  const { data: row, error } = await sb.from("periodos_evaluacion").insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, nombre, numero }).select("id").single()
  if (error) { warn.push(`periodo ${nombre}: ${error.message}`); return null }
  perByNum.set(numero, row.id); bump("periodos"); return row.id
}

// ── 4. alumnos ──
for (const a of data.alumnos ?? []) {
  // upsert alumno por dni (o nombre+apellido)
  let q = sb.from("alumnos").select("id").eq("escuela_id", escuelaId)
  q = a.dni ? q.eq("dni", a.dni) : q.eq("nombre", a.nombre).eq("apellido", a.apellido)
  const { data: ex } = await q.maybeSingle()
  const estado = lc(a.estado) || "activo"
  const payload = { escuela_id: escuelaId, nombre: a.nombre, apellido: a.apellido, dni: a.dni ?? null, fecha_nacimiento: a.fecha_nacimiento ?? null, activo: estado === "activo", estado }
  let alumnoId
  if (ex) { alumnoId = ex.id; await sb.from("alumnos").update(payload).eq("id", alumnoId) }
  else {
    const { data: row, error } = await sb.from("alumnos").insert(payload).select("id").single()
    if (error) { warn.push(`alumno ${a.apellido}: ${error.message}`); continue }
    alumnoId = row.id; bump("alumnos")
  }

  // curso db
  const cursoDbId = a.curso_actual?.curso_id ? jsonCurso.get(a.curso_actual.curso_id)
    : cursoMap.get(ckey(a.curso_actual?.anio, String(a.curso_actual?.division)))

  // inscripcion (con fallback minimal)
  if (cursoDbId) {
    const full = { alumno_id: alumnoId, curso_id: cursoDbId, ciclo_lectivo_id: cicloId, estado, condicion: a.matricula?.recursante ? "recursante" : "regular", fecha_inicio: a.matricula?.fecha_ingreso ?? null }
    let r = await sb.from("inscripciones").upsert(full, { onConflict: "alumno_id,ciclo_lectivo_id" })
    if (r.error) r = await sb.from("inscripciones").upsert({ alumno_id: alumnoId, curso_id: cursoDbId, ciclo_lectivo_id: cicloId }, { onConflict: "alumno_id,ciclo_lectivo_id" })
    if (r.error) warn.push(`inscripcion ${a.apellido}: ${r.error.message}`); else bump("inscripciones")
  }

  // materias del alumno
  for (const m of a.materias ?? []) {
    const matId = m.materia_id ? jsonMat.get(m.materia_id) : matMap.get(lc(m.materia))
    if (!matId || !cursoDbId) continue
    const notas = m.notas ?? {}

    // calificaciones
    for (const [k, num] of [["cuatrimestre_1", 1], ["cuatrimestre_2", 2]]) {
      const nota = notas[k]?.nota
      if (nota == null) continue
      const pid = await periodo(num, `${num}° Cuatrimestre`)
      if (!pid) continue
      const r = await sb.from("calificaciones").upsert(
        { escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoDbId, alumno_id: alumnoId, materia_id: matId, periodo_id: pid, nota, updated_at: new Date().toISOString() },
        { onConflict: "curso_id,alumno_id,materia_id,periodo_id" })
      if (r.error) warn.push(`calif ${a.apellido}/${m.materia}: ${r.error.message}`); else bump("calificaciones")
    }

    // notas de avance
    for (const [k, inst] of [["avance_1", "1er_avance"], ["avance_2", "2do_avance"]]) {
      const av = notas[k]
      if (!av?.tipo) continue
      const val = VAL[lc(av.tipo)]
      if (!val) continue
      const r = await sb.from("notas_avance").upsert(
        { escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoDbId, materia_id: matId, alumno_id: alumnoId, instancia: inst, valoracion: val, observaciones: av.observacion || null, updated_at: new Date().toISOString() },
        { onConflict: "curso_id,materia_id,alumno_id,instancia" })
      if (r.error) warn.push(`avance ${a.apellido}/${m.materia}: ${r.error.message}`); else bump("notas_avance")
    }

    // estado de materia
    const ef = m.estado_final ? EST[lc(m.estado_final)] : null
    if (ef) {
      const nota_final = notas.cuatrimestre_2?.nota ?? notas.cuatrimestre_1?.nota ?? null
      const { data: e2 } = await sb.from("alumnos_materias_estado").select("id").eq("alumno_id", alumnoId).eq("materia_id", matId).eq("ciclo_lectivo_id", cicloId).maybeSingle()
      const p = { escuela_id: escuelaId, alumno_id: alumnoId, materia_id: matId, ciclo_lectivo_id: cicloId, estado: ef, nota_final, updated_at: new Date().toISOString() }
      const r = e2 ? await sb.from("alumnos_materias_estado").update(p).eq("id", e2.id) : await sb.from("alumnos_materias_estado").insert(p)
      if (r.error) warn.push(`estado ${a.apellido}/${m.materia}: ${r.error.message}`); else bump("estados_materia")
    }

    // intensificaciones
    if (m.intensificacion?.requiere) {
      for (const it of m.intensificacion.instancias ?? []) {
        const inst = INST[lc(it.periodo)]
        if (!inst) continue
        const r = await sb.from("intensificaciones").upsert(
          { escuela_id: escuelaId, ciclo_lectivo_id: cicloId, alumno_id: alumnoId, materia_id: matId, curso_id: cursoDbId, instancia: inst, docente_id: null, fecha: it.fecha || null, resultado: RES[lc(it.resultado)] || "pendiente", nota: it.nota ?? null, observaciones: it.observaciones || null },
          { onConflict: "alumno_id,materia_id,ciclo_lectivo_id,instancia" })
        if (r.error) warn.push(`intensif ${a.apellido}/${m.materia}: ${r.error.message}`); else bump("intensificaciones")
      }
    }
  }

  // asistencia sintetizada desde inasistencias (idempotente: borra y recarga)
  const ina = a.inasistencias
  if (ina && cursoDbId) {
    await sb.from("asistencia").delete().eq("alumno_id", alumnoId).eq("ciclo_lectivo_id", cicloId)
    const just = ina.justificadas ?? 0, inj = ina.injustificadas ?? 0, aus = just + inj
    const pct = ina.porcentaje ?? null
    let pres = pct != null && pct < 100 ? Math.round((aus * pct) / (100 - pct)) : 30
    pres = Math.min(pres, 80)
    const rows = []
    let d = new Date("2026-03-02T12:00:00Z")
    const push = (presente, justificado) => {
      rows.push({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, curso_id: cursoDbId, alumno_id: alumnoId, fecha: d.toISOString().slice(0, 10), presente, justificado })
      d = new Date(d.getTime() + 86400000)
    }
    for (let i = 0; i < pres; i++) push(true, false)
    for (let i = 0; i < just; i++) push(false, true)
    for (let i = 0; i < inj; i++) push(false, false)
    if (rows.length) {
      const r = await sb.from("asistencia").insert(rows)
      if (r.error) warn.push(`asistencia ${a.apellido}: ${r.error.message}`); else bump("asistencia", rows.length)
    }
  }
}

// ── 5. REEB desde docentes marcados ──
for (const d of data.docentes ?? []) {
  if (!d.reeb) continue
  const estadoMap = { "pendiente reunión": "abierto", "en seguimiento": "en_seguimiento", "cerrado": "cerrado" }
  for (const mid of d.materias ?? []) {
    const matId = jsonMat.get(mid)
    if (!matId) continue
    const { data: ex } = await sb.from("reeb_casos").select("id").eq("escuela_id", escuelaId).eq("ciclo_lectivo_id", cicloId).eq("materia_id", matId).maybeSingle()
    if (ex) continue
    const r = await sb.from("reeb_casos").insert({ escuela_id: escuelaId, ciclo_lectivo_id: cicloId, materia_id: matId, docente_id: null, motivo: `${d.motivo_reeb || "REEB"} — Docente: ${d.nombre}`, estado: estadoMap[lc(d.estado_revision)] || "abierto" })
    if (r.error) warn.push(`reeb ${d.nombre}: ${r.error.message}`); else bump("reeb_casos")
  }
}

console.log("\n── Resumen de carga ──")
for (const [k, v] of Object.entries(tally)) console.log(`  ${k}: +${v}`)
if (warn.length) { console.log("\n── Avisos ──"); warn.forEach((w) => console.log(`  ⚠ ${w}`)) }
else console.log("\n✓ Sin errores.")
