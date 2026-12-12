# Plan de reconciliación de materias (PDF horarios → catálogo)

Leyenda: `ACTUAL [años actuales]` → **Nombre oficial** [años nuevos]

## A. Renombres (mantienen sus notas, solo cambia nombre/años)

| Actual | → Oficial | Años |
|---|---|---|
| AGROALIMENTOS | Agroalimento | 6 |
| AMBIENTE Y SOCIEDAD | Ambiente | 6 |
| AREA DE LA PRODUCCION | Producción | 7 |
| AREA DE LA TECNOLOGIA | Tecnología | 7 |
| AREA DE MANEJO Y GESTION | Manejo y Gestión | 7 |
| BIOLOGIA | Biología | 2,3,4,5 |
| BIOLOGIA, GEN. Y SOC. | Biología, Genética y Sociedad | 6 |
| CEREALES | Cereales | 4 |
| CIUDADANIA Y TRABAJO | Ciudadanía y Trabajo | 6 |
| Const. de la Ciudadania | Construcción de la Ciudadanía | 1,2,3 |
| CS DE LA TIERRA | Ciencias de la Tierra | 5 |
| CS. NATURALES | Ciencias Naturales | 1,2 |
| CS. SOCIALES | Ciencias Sociales | 1,2 |
| ED. FISICA | Educación Física | 1,2,3,4,5,6 |
| FILOS. E HIST. CS Y TECN. | Filosofía | 6 |
| FISICA | Física | 4,5,6 |
| FISICO QUIMICA | Físico-Química | 2,3 |
| FORRAJES | Forrajes | 3,4 |
| GAN. DE LA LECHE | Ganadería de la Leche | 5 |
| GANADERIA | Ganadería | 3,4 |
| GEOGRAFIA | Geografía | 2,3,4,5 |
| GESTION DE PROYECTO | Gestión de Proyecto | 6 |
| GRANJA | Granja | 2 |
| HISTORIA | Historia | 2,3,4,5 |
| INGLES | Inglés | 1,2,3,4,5,6 |
| INTENSIF. AGROPECUARIA | Intensificación Agropecuaria | 6 |
| Literatura | Literatura | 4,5,6 |
| MAQ. E INSTAL | Maquinaria e Instalaciones | 4 |
| MAQUINAS Y EQUIPOS | Máquinas y Equipos | 5 |
| MECANICA AGRICOLA | Mecánica Agrícola | 3 |
| NTICX | NTICX | 4 |
| OLEAGINOSAS | Oleaginosas y Cultivos Industriales | 5 |
| ORG. Y GESTION | Organización y Gestión del Trabajo y la Producción | 3,4 |
| POLITICA Y CIUD. | Política y Ciudadanía | 5 |
| PRACT. FORM. COMPLEM. | Prácticas Formativas Complementarias | 1,2 |
| PRACT. PROFESIONALIZANTES | Prácticas Profesionalizantes | 6,7 |
| PROD. Y UTILIZ. FORRAJES | Producción y Utilización de Forrajes | 6 |
| PROY. SOC. COMUNITARIO | Proyecto Socio Comunitario | 1,2 |
| QUIMICA | Química Aplicada | 6 |
| QUIMICA DEL CARBONO | Química del Carbono | 5 |
| SALUD Y ADOLESCENCIA | Salud y Adolescencia | 4 |
| TALLER RURAL | Taller Rural | 2 |
| VIVERO | Vivero | 2 |

## B. Fusiones (mover notas del duplicado → canónico, luego borrar el duplicado)

| Se elimina | Se mueve a (canónico) |
|---|---|
| Matemática [1] | MATEMATICA → **Matemática** [1,2,3,4,5,6] |
| Educación Artística [1] | ED. ARTISTICA → **Educación Artística** [1,2,3] |
| P. DEL LENGUAJE [1] | PRACT. DEL LENGUAJE → **Prácticas del Lenguaje** [1,2,3] |
| INV. DEL MEDIO [2] | AGRO. INV. DEL MEDIO → **Inv. del Medio** [1,2] (componente) |

## C. Agrosistemas (global + componentes)

- Crear **Agrosistemas** como materia GLOBAL en años 1,2 (es_global=true).
- Marcar como componentes (materia_padre_id = Agrosistemas):
  - AGRO. INV. DEL MEDIO → **Inv. del Medio** [1,2]
  - AGRO. PROD. VEGETAL → **Prod. Vegetal** [1,2]
  - AGRO. PROD ANIMAL → **Prod. Animal** [1,2]
  - (a confirmar: ¿Granja y Vivero de 2° también cuelgan de Agrosistemas?)

## D. Materias nuevas a agregar (están en el PDF y no en el catálogo)

- Biblioteca [1]
- Proyecto [2] (aparece como espacio en 2°)
- Arte [5]
- Agrosistemas [1,2] (global, ver C)

## E. AMBIGUAS — necesito tu confirmación (no las toco hasta que decidas)

1. **FISICA CLASICA Y MOD** [6] — el PDF de 6° dice solo "FÍSICA". ¿La fusiono con **Física** o la dejo?
2. **GANAD. DE LA CARNE** [sin año] — no aparece con ese nombre en el PDF. ¿Existe en algún año o la borro?
3. **IN. QUIMICA** [sin año] — no aparece. ¿Borrar?
4. **INT. FISICA** [sin año] — no aparece. ¿Borrar?
5. **PP** [2] — ¿qué es? ¿Prácticas Profesionalizantes (no va en 2°), Proyecto, u otra? 
6. **Producción Porcina** [sin año] — no aparece con ese nombre. ¿Borrar o mapear a un componente?
7. **ORG. Y GESTION** — en 5° el PDF dice "Org. Gestión" y en 7° "Manejo y Gestión": ¿son la misma familia o materias distintas por año?
8. **Vivero / Granja** de 2° — ¿son componentes de Agrosistemas o materias sueltas?
