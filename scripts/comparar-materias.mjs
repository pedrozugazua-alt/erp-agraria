// Compara el catálogo actual contra la lista oficial por año (solo lectura).
import { createClient } from "@supabase/supabase-js"
import { readFileSync } from "node:fs"

const env = {}
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([^#=]+)=(.*)$/); if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, "")
}
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const norm = (s) => s.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z0-9]/g, "")

// Sinónimos: normalizado actual → normalizado canónico (para que matcheen)
const SIN = {
  INVDELMEDIO: "INVESTIGACIONDELMEDIO",
  PRODVEGETAL: "PRODUCCIONVEGETAL",
  PRODANIMAL: "PRODUCCIONANIMAL",
  FISICOQUIMICO: "FISICOQUIMICA",
  NTICX: "NTICX",
  INTENSIFAGROPECUARIA: "INTRODUCCIONAGROPECUARIA",
  BIOLOGIAGENYSOC: "BIOLOGIAGENETICAYSOCIEDAD",
  MAQEINSTAL: "MAQUINARIAEINSTALACIONES",
  MAQUINASYEQUIPOS: "MAQUINARIAYEQUIPOS",
  QUIMICA: "QUIMICAAPLICADA",
}
const canon = (s) => { const n = norm(s); return SIN[n] ?? n }

const CANON = {
  1: ["Prácticas del Lenguaje","Matemática","Ciencias Sociales","Ciencias Naturales","Inglés","Construcción de la Ciudadanía","Educación Artística","Educación Física","Proyecto Socio Comunitario","Prácticas Formativas Complementarias","Agrosistemas","Investigación del Medio","Producción Vegetal","Producción Animal"],
  2: ["Prácticas del Lenguaje","Matemática","Biología","Geografía","Historia","Físico-Química","Inglés","Construcción de la Ciudadanía","Educación Artística","Educación Física","Prácticas Formativas Complementarias","Proyecto","Taller Rural","Investigación del Medio II","Granja II","Vivero","Agrosistemas – Área Vegetal"],
  3: ["Prácticas del Lenguaje","Matemática","Biología","Historia","Geografía","Físico-Químico","Inglés","Construcción de la Ciudadanía","Educación Artística","Educación Física","Mecánica Agrícola","Forraje","Ganadería","Organización y Gestión del Trabajo Productivo"],
  4: ["Historia","NTICx","Física","Biología","Matemática","Química","Geografía","Salud y Adolescencia","Inglés","Literatura","Educación Física","Cereales","Organización y Gestión","Maquinaria e Instalaciones","Ganadería"],
  5: ["Matemática","Física","Geografía","Historia","Química del Carbono","Ciencias de la Tierra","Biología","Literatura","Inglés","Política y Ciudadanía","Arte","Educación Física","Organización y Gestión","Ganadería de la Leche","Oleaginosas y Cultivos Industriales","Maquinaria y Equipos"],
  6: ["Gestión de Proyecto","Matemática","Física","Inglés","Introducción Agropecuaria","Producción y Utilización de Forrajes","Biología, Genética y Sociedad","Química Aplicada","Prácticas Profesionalizantes"],
}

const { data: escuela } = await sb.from("escuelas").select("id").limit(1).single()
const { data: materias } = await sb.from("materias").select("nombre, anios, anio, diseno").eq("escuela_id", escuela.id)
const aniosDe = (m) => (m.anios?.length ? m.anios : (m.anio != null ? [m.anio] : []))

for (let y = 1; y <= 6; y++) {
  const actual = materias.filter((m) => aniosDe(m).includes(y))
  const actualNorm = new Set(actual.map((m) => canon(m.nombre)))
  const canonNorm = CANON[y].map((c) => ({ nombre: c, n: canon(c) }))

  console.log(`\n═══ ${y}° AÑO ═══`)
  const falta = canonNorm.filter((c) => !actualNorm.has(c.n))
  const canonSet = new Set(canonNorm.map((c) => c.n))
  const sobra = actual.filter((m) => !canonSet.has(canon(m.nombre)))

  console.log(`  FALTAN (${falta.length}): ` + (falta.map((c) => c.nombre).join(" · ") || "—"))
  console.log(`  SOBRAN en ${y}° (${sobra.length}): ` + (sobra.map((m) => m.nombre).join(" · ") || "—"))
}
