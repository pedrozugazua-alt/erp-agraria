// Encuadra el catálogo a la lista oficial por año. DRY-RUN por defecto; --run ejecuta.
// SOLO renombra / ajusta años / agrega. Único borrado: duplicado con 0 notas.
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"
const RUN = process.argv.includes("--run")
const env = {}
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "") }
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// currentName -> { nombre?, anios? } (mantiene notas)
const RENAMES = {
  // 1°: componentes a nombre completo + año 1
  "Inv. del Medio":  { nombre: "Investigación del Medio", anios: [1] },
  "Prod. Vegetal":   { nombre: "Producción Vegetal", anios: [1] },
  "Prod. Animal":    { nombre: "Producción Animal", anios: [1] },
  "Ciencias Sociales":  { anios: [1] },
  "Ciencias Naturales": { anios: [1] },
  "Proyecto Socio Comunitario": { anios: [1] },
  // 2°
  "Granja": { nombre: "Granja II", anios: [2] },
  // 3°
  "FORRAJES":         { nombre: "Forraje", anios: [3] },
  "MECANICA AGRICOLA":{ nombre: "Mecánica Agrícola", anios: [3] },
  "GANADERIA":        { nombre: "Ganadería", anios: [3, 4] },
  // 4°
  "NTICX":            { nombre: "NTICx", anios: [4] },
  "MAQ. E INSTAL":    { nombre: "Maquinaria e Instalaciones", anios: [4] },
  "SALUD Y ADOLESCENCIA": { nombre: "Salud y Adolescencia", anios: [4] },
  "CEREALES":         { nombre: "Cereales", anios: [4] },
  "FISICA":           { nombre: "Física", anios: [4, 5, 6] },
  // 5°
  "GAN. DE LA LECHE": { nombre: "Ganadería de la Leche", anios: [5] },
  "POLITICA Y CIUD.": { nombre: "Política y Ciudadanía", anios: [5] },
  "MAQUINAS Y EQUIPOS": { nombre: "Maquinaria y Equipos", anios: [5] },
  "CS DE LA TIERRA":  { nombre: "Ciencias de la Tierra", anios: [5] },
  "OLEAGINOSAS Y CULTIVOS INDUSTRIALES": { nombre: "Oleaginosas y Cultivos Industriales", anios: [5] },
  "QUIMICA DEL CARBONO": { nombre: "Química del Carbono", anios: [5] },
  // 6°
  "GESTION DE PROYECTO":   { nombre: "Gestión de Proyecto", anios: [6] },
  "INTENSIF. AGROPECUARIA":{ nombre: "Introducción Agropecuaria", anios: [6] },
  "PROD. Y UTILIZ. FORRAJES": { nombre: "Producción y Utilización de Forrajes", anios: [6] },
  "BIOLOGIA, GEN. Y SOC.": { nombre: "Biología, Genética y Sociedad", anios: [6] },
  "QUIMICA":               { nombre: "Química Aplicada", anios: [6] },
  "PRACT. PROFESIONALIZANTES": { nombre: "Prácticas Profesionalizantes", anios: [6, 7] },
}
// Nuevas (faltantes)
const NUEVAS = [
  { nombre: "Investigación del Medio II", anios: [2], diseno: "vigente", padre: "Agrosistemas" },
  { nombre: "Agrosistemas – Área Vegetal", anios: [2], diseno: "vigente", padre: "Agrosistemas" },
  { nombre: "Química", anios: [4], diseno: "anterior" },
]
// Borrar SOLO duplicados con 0 notas
const BORRAR_SI_VACIO = ["Cs. Naturales"]

const { data: escuela } = await sb.from("escuelas").select("id").limit(1).single()
const { data: materias } = await sb.from("materias").select("id, nombre, anios, anio, es_global, diseno").eq("escuela_id", escuela.id)
const byNombre = new Map(materias.map((m) => [m.nombre, m]))
const cnt = async (id) => { let t = 0; for (const tb of ["notas_avance","calificaciones","alumnos_materias_estado","intensificaciones","reeb_casos","asignacion_docentes","grupos","integracion_materias"]) { const { count } = await sb.from(tb).select("*", { head: true, count: "exact" }).eq("materia_id", id); t += count ?? 0 } return t }

console.log(RUN ? "══ EJECUTANDO ══\n" : "══ DRY-RUN ══\n")

console.log("── RENOMBRES / AÑOS ──")
for (const [actual, c] of Object.entries(RENAMES)) {
  const m = byNombre.get(actual); if (!m) { console.log(`  (no existe: ${actual})`); continue }
  const upd = {}
  if (c.nombre && c.nombre !== m.nombre) upd.nombre = c.nombre
  if (c.anios) { upd.anios = c.anios; upd.anio = c.anios[0] ?? null }
  console.log(`  "${actual}"${upd.nombre ? ` → "${upd.nombre}"` : ""}${c.anios ? ` años=[${c.anios}]` : ""}`)
  if (RUN && Object.keys(upd).length) await sb.from("materias").update(upd).eq("id", m.id)
}

console.log("\n── NUEVAS ──")
for (const n of NUEVAS) {
  if (byNombre.has(n.nombre)) { console.log(`  (ya existe: ${n.nombre})`); continue }
  const padreId = n.padre ? byNombre.get(n.padre)?.id ?? null : null
  console.log(`  + ${n.nombre} años=[${n.anios}] diseño=${n.diseno}${n.padre ? ` padre=${n.padre}` : ""}`)
  if (RUN) await sb.from("materias").insert({ escuela_id: escuela.id, nombre: n.nombre, anio: n.anios[0] ?? null, anios: n.anios, diseno: n.diseno, es_global: false, materia_padre_id: padreId })
}

console.log("\n── BORRADO SEGURO (solo si 0 notas) ──")
for (const nombre of BORRAR_SI_VACIO) {
  const m = byNombre.get(nombre); if (!m) { console.log(`  (no existe: ${nombre})`); continue }
  const n = await cnt(m.id)
  if (n === 0) { console.log(`  borrar "${nombre}" (0 notas)`); if (RUN) await sb.from("materias").delete().eq("id", m.id) }
  else console.log(`  ⚠ NO borro "${nombre}": tiene ${n} registros`)
}

console.log(RUN ? "\n✓ Ejecutado." : "\n(dry-run)")
