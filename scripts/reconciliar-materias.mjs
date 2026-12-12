// Reconciliación de materias contra el diseño (1°/2° vigente, 3°-7° anterior).
// DRY-RUN por defecto: imprime el plan sin tocar nada. Con `--run` ejecuta.
//   node scripts/reconciliar-materias.mjs          → dry-run
//   node scripts/reconciliar-materias.mjs --run     → ejecuta
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const RUN = process.argv.includes("--run")
const env = {}
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// ── Fusiones: mover notas del duplicado (from) al canónico (into), borrar el from ──
const MERGES = [
  { from: "Matemática", into: "MATEMATICA" },
  { from: "Educación Artística", into: "ED. ARTISTICA" },
  { from: "P. DEL LENGUAJE", into: "PRACT. DEL LENGUAJE" },
  { from: "INV. DEL MEDIO", into: "AGRO. INV. DEL MEDIO" },
]

// ── Renombres/retags: nombreActual → { nombre, anios, diseno, global?, padre? } ──
// Solo lo que cambia. padre = nombre de la materia global (Agrosistemas).
const PLAN = {
  // 1°/2° diseño NUEVO (vigente)
  "CS. SOCIALES":            { nombre: "Ciencias Sociales", anios: [1, 2], diseno: "vigente" },
  "CS. NATURALES":           { nombre: "Ciencias Naturales", anios: [1, 2], diseno: "vigente" },
  "PROY. SOC. COMUNITARIO":  { nombre: "Proyecto Socio Comunitario", anios: [1, 2], diseno: "vigente" },
  "PRACT. FORM. COMPLEM.":   { nombre: "Prácticas Formativas Complementarias", anios: [1, 2], diseno: "vigente" },
  "TALLER RURAL":            { nombre: "Taller Rural", anios: [2], diseno: "vigente" },
  // Agrosistemas componentes (vigente, cuelgan de la global)
  "AGRO. INV. DEL MEDIO":    { nombre: "Inv. del Medio", anios: [1, 2], diseno: "vigente", padre: "Agrosistemas" },
  "AGRO. PROD. VEGETAL":     { nombre: "Prod. Vegetal", anios: [1, 2], diseno: "vigente", padre: "Agrosistemas" },
  "AGRO. PROD ANIMAL":       { nombre: "Prod. Animal", anios: [1, 2], diseno: "vigente", padre: "Agrosistemas" },
  "GRANJA":                  { nombre: "Granja", anios: [2], diseno: "vigente", padre: "Agrosistemas" },
  "VIVERO":                  { nombre: "Vivero", anios: [2], diseno: "vigente", padre: "Agrosistemas" },
  // Compartidas (mismo nombre en ambos diseños) → común
  "MATEMATICA":              { nombre: "Matemática", anios: [1, 2, 3, 4, 5, 6], diseno: "comun" },
  "INGLES":                  { nombre: "Inglés", anios: [1, 2, 3, 4, 5, 6], diseno: "comun" },
  "ED. FISICA":              { nombre: "Educación Física", anios: [1, 2, 3, 4, 5, 6], diseno: "comun" },
  "ED. ARTISTICA":           { nombre: "Educación Artística", anios: [1, 2, 3], diseno: "comun" },
  "PRACT. DEL LENGUAJE":     { nombre: "Prácticas del Lenguaje", anios: [1, 2, 3], diseno: "comun" },
  "Const. de la Ciudadania": { nombre: "Construcción de la Ciudadanía", anios: [1, 2, 3], diseno: "comun" },
  "BIOLOGIA":                { nombre: "Biología", anios: [2, 3, 4, 5], diseno: "comun" },
  "GEOGRAFIA":               { nombre: "Geografía", anios: [2, 3, 4, 5], diseno: "comun" },
  "HISTORIA":                { nombre: "Historia", anios: [2, 3, 4, 5], diseno: "comun" },
  "FISICO QUIMICA":          { nombre: "Físico-Química", anios: [2, 3], diseno: "comun" },
  // 3°-7° diseño ANTERIOR: NO se renombra, solo se etiqueta (y se saca 1° de Literatura)
  "AGROALIMENTOS":           { diseno: "anterior" },
  "AMBIENTE Y SOCIEDAD":     { diseno: "anterior" },
  "AREA DE LA PRODUCCION":   { diseno: "anterior" },
  "AREA DE LA TECNOLOGIA":   { diseno: "anterior" },
  "AREA DE MANEJO Y GESTION":{ diseno: "anterior" },
  "BIOLOGIA, GEN. Y SOC.":   { diseno: "anterior" },
  "CEREALES":                { diseno: "anterior" },
  "CIUDADANIA Y TRABAJO":    { diseno: "anterior" },
  "CS DE LA TIERRA":         { diseno: "anterior" },
  "FILOS. E HIST. CS Y TECN.": { diseno: "anterior" },
  "FISICA":                  { diseno: "anterior" },
  "FISICA CLASICA Y MOD":    { diseno: "anterior" },
  "FORRAJES":                { diseno: "anterior" },
  "GAN. DE LA LECHE":        { diseno: "anterior" },
  "GANAD. DE LA CARNE":      { diseno: "anterior" },
  "GANADERIA":               { diseno: "anterior" },
  "GESTION DE PROYECTO":     { diseno: "anterior" },
  "IN. QUIMICA":             { diseno: "anterior" },
  "INT. FISICA":             { diseno: "anterior" },
  "INTENSIF. AGROPECUARIA":  { diseno: "anterior" },
  "Literatura":              { anios: [4, 5, 6], diseno: "anterior" },
  "MAQ. E INSTAL":           { diseno: "anterior" },
  "MAQUINAS Y EQUIPOS":      { diseno: "anterior" },
  "MECANICA AGRICOLA":       { diseno: "anterior" },
  "NTICX":                   { diseno: "anterior" },
  "OLEAGINOSAS":             { diseno: "anterior" },
  "ORG. Y GESTION":          { diseno: "anterior" },
  "POLITICA Y CIUD.":        { diseno: "anterior" },
  "PP":                      { diseno: "anterior" },
  "PROD. Y UTILIZ. FORRAJES":{ diseno: "anterior" },
  "PRACT. PROFESIONALIZANTES": { anios: [6, 7], diseno: "anterior" },
  "Producción Porcina":      { diseno: "anterior" },
  "QUIMICA":                 { diseno: "anterior" },
  "QUIMICA DEL CARBONO":     { diseno: "anterior" },
  "SALUD Y ADOLESCENCIA":    { diseno: "anterior" },
}

// ── Nuevas materias a crear ──
const NUEVAS = [
  { nombre: "Agrosistemas", anios: [1, 2], diseno: "vigente", es_global: true },
  { nombre: "Biblioteca", anios: [1], diseno: "vigente" },
  { nombre: "Proyecto", anios: [2], diseno: "vigente" },
  { nombre: "Arte", anios: [5], diseno: "anterior" },
]

const TABLAS_NOTAS = ["notas_avance", "calificaciones", "alumnos_materias_estado", "intensificaciones", "reeb_casos", "asignacion_docentes", "grupos", "integracion_materias", "actas"]

const { data: escuela } = await sb.from("escuelas").select("id").limit(1).single()
const escuelaId = escuela.id
const { data: materias } = await sb.from("materias").select("*").eq("escuela_id", escuelaId)
const byNombre = new Map(materias.map((m) => [m.nombre, m]))

async function contarNotas(materiaId) {
  let total = 0
  for (const t of TABLAS_NOTAS) {
    const { count } = await sb.from(t).select("*", { head: true, count: "exact" }).eq("materia_id", materiaId)
    total += count ?? 0
  }
  return total
}

console.log(RUN ? "══ EJECUTANDO ══\n" : "══ DRY-RUN (no toca nada) ══\n")

// 1) FUSIONES
console.log("── FUSIONES (mover notas + borrar duplicado) ──")
for (const { from, into } of MERGES) {
  const mFrom = byNombre.get(from), mInto = byNombre.get(into)
  if (!mFrom) { console.log(`  (omito: no existe "${from}")`); continue }
  if (!mInto) { console.log(`  ⚠ no existe canónico "${into}" para "${from}"`); continue }
  const n = await contarNotas(mFrom.id)
  console.log(`  "${from}" → "${into}"  (mueve ${n} registros, luego borra "${from}")`)
  if (RUN) {
    for (const t of TABLAS_NOTAS) await sb.from(t).update({ materia_id: mInto.id }).eq("materia_id", mFrom.id)
    await sb.from("materias").delete().eq("id", mFrom.id)
    byNombre.delete(from)
  }
}

// 2) Crear globales primero (para poder colgar componentes)
console.log("\n── NUEVAS MATERIAS ──")
for (const nueva of NUEVAS) {
  if (byNombre.has(nueva.nombre)) { console.log(`  (ya existe: ${nueva.nombre})`); continue }
  console.log(`  + ${nueva.nombre}  años=[${nueva.anios}] diseño=${nueva.diseno}${nueva.es_global ? " *GLOBAL*" : ""}`)
  if (RUN) {
    const { data } = await sb.from("materias").insert({ escuela_id: escuelaId, nombre: nueva.nombre, anio: nueva.anios[0] ?? null, anios: nueva.anios, diseno: nueva.diseno, es_global: !!nueva.es_global }).select("*").single()
    if (data) byNombre.set(data.nombre, data)
  }
}

// 3) RENOMBRES / RETAGS
console.log("\n── RENOMBRES Y ETIQUETAS ──")
for (const [actual, cambio] of Object.entries(PLAN)) {
  const m = byNombre.get(actual)
  if (!m) { console.log(`  (omito: no existe "${actual}")`); continue }
  const padreId = cambio.padre ? (byNombre.get(cambio.padre)?.id ?? null) : undefined
  const upd = {}
  if (cambio.nombre && cambio.nombre !== m.nombre) upd.nombre = cambio.nombre
  if (cambio.anios) { upd.anios = cambio.anios; upd.anio = cambio.anios[0] ?? null }
  if (cambio.diseno) upd.diseno = cambio.diseno
  if (padreId !== undefined) upd.materia_padre_id = padreId
  const desc = [
    cambio.nombre && cambio.nombre !== m.nombre ? `"${actual}" → "${cambio.nombre}"` : `"${actual}"`,
    cambio.anios ? `años=[${cambio.anios}]` : null,
    cambio.diseno ? `diseño=${cambio.diseno}` : null,
    cambio.padre ? `padre=${cambio.padre}` : null,
  ].filter(Boolean).join("  ")
  console.log(`  ${desc}`)
  if (RUN) await sb.from("materias").update(upd).eq("id", m.id)
}

// Materias del catálogo que NO están en el plan (para no olvidar ninguna)
console.log("\n── NO CONTEMPLADAS (revisar) ──")
for (const m of materias) {
  if (!PLAN[m.nombre] && !MERGES.some((x) => x.from === m.nombre)) console.log(`  ? ${m.nombre}`)
}

console.log(RUN ? "\n✓ Ejecutado." : "\n(dry-run: nada cambió; corré con --run para aplicar)")
