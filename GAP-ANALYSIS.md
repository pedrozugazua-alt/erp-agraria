# Gap Analysis — Sistema de Gestión Académica (Escuela Agraria)

> Comparación entre el **spec pedagógico** solicitado y el **código actual** del proyecto `erp-agraria`.
> Fecha: 2026-06-05 · Sin cambios de código (solo análisis).
> Cada hallazgo cita el archivo que lo respalda.

---

## 0. Resumen ejecutivo

El proyecto **no es un punto de partida en blanco**: es un ERP agrario maduro y amplio que ya
cubre buena parte del spec administrativo-académico y, además, mucho más (entornos formativos
productivos: tambo, porcinos, apícola, huerta, parrillero, postura, agrícola; finanzas; stock;
ventas/kiosco; pasantías).

El **núcleo que el spec enfatiza** — *seguimiento pedagógico de trayectorias* — está **parcialmente
presente a nivel de datos pero ausente a nivel de producto**:

- ✅ Existe estructura académica (cursos, divisiones, materias, docentes, ciclos, inscripciones).
- ✅ Existe estado de materia por alumno con estados `recursada`/`previa`/`pendiente` ([alumno-academico.ts](src/lib/queries/alumno-academico.ts)) → hay **sustrato de datos** para recursantes/pendientes.
- ✅ Existe línea de tiempo de trayectoria por alumno (`alumnos_eventos`) y módulo de actas con plantillas.
- 🟡 Calificaciones existen pero **solo numéricas y por trimestre**, no el modelo cuatrimestre + nota de avance del régimen bonaerense.
- ❌ **No existe** panel macro de seguimiento académico (el dashboard es de producción/finanzas).
- ❌ **No existe** nota de avance conceptual (sostenida / en proceso / discontinua).
- ❌ **No existe** módulo de intensificación (diciembre/febrero, instancias, resultados).
- ❌ **No existe** vista/lógica dedicada de recursantes ni cálculo de condición de promoción.
- ❌ **No existe** módulo REEB.
- ❌ **No existen** alertas pedagógicas automáticas.

### ⚠️ Hallazgo crítico transversal: drift entre código y SQL versionado

Las tablas académicas que el código consulta **no están definidas en ningún `.sql` del repo**.
[schema.sql](supabase/schema.sql) define `cursos`, `alumnos`, `inscripciones`, `materias`,
`docente_materia`, entornos, producción y finanzas — pero **no** define:

| Tabla usada por el código | Dónde se usa | ¿En SQL del repo? |
|---|---|---|
| `calificaciones` | [calificaciones.ts](src/lib/queries/calificaciones.ts), [actions/calificaciones.ts](src/lib/actions/calificaciones.ts) | ❌ No |
| `periodos_evaluacion` | [calificaciones.ts](src/lib/queries/calificaciones.ts) | ❌ No |
| `alumnos_materias_estado` | [alumno-academico.ts](src/lib/queries/alumno-academico.ts) | ❌ No |
| `alumnos_eventos` | [alumno-eventos.ts](src/lib/queries/alumno-eventos.ts) | ❌ No |
| `asistencia` | [asistencia.ts](src/lib/queries/asistencia.ts) | ❌ No |
| `actas` | [actas.ts](src/lib/queries/actas.ts) | ❌ No |
| `asignacion_docentes` | [academico.ts:338](src/lib/queries/academico.ts) | ❌ No (schema tiene `docente_materia`) |
| columnas extra en `inscripciones` (`condicion`,`promedio`,`estado`,`fecha_inicio`,`fecha_fin`) | [alumno-academico.ts:124](src/lib/queries/alumno-academico.ts) | ❌ No (schema solo tiene 4 columnas) |
| columna `materias.campo` | [academico.ts:315](src/lib/queries/academico.ts) | ❌ No |

**Implicación:** el esquema de base se administró a mano en Supabase y no está reproducible
desde el repo. Antes (o como parte) de construir cualquier módulo nuevo conviene **consolidar
una migración que refleje el estado real de la DB**, o cada feature nueva arrastrará incertidumbre
sobre qué columnas existen realmente. Esto es deuda técnica que recomiendo saldar pronto.

> Nota: no tengo acceso a la base Supabase en vivo, así que la lista anterior se infiere del código.
> Verificar contra la DB real es el primer paso del roadmap.

---

## 1. Tabla maestra spec → estado

| # | Sección del spec | Estado | Resumen |
|---|---|---|---|
| 1 | Panel general institucional (macro) | ✅ Hecho (v1) | Construido en `/panel-academico` — KPIs por situación + rankings + filtros |
| 2 | Estructura académica (cursos/materias/docentes) | ✅ Hecho | Completo en configuración |
| 3 | Perfil del alumno + trayectoria | 🟡 Parcial | Perfil y timeline existen; faltan piezas (intensificación, alertas) |
| 4 | Sistema de calificaciones (cuatri + avance) | 🟡 Parcial | Hay notas numéricas por **trimestre**, no el modelo cuatrimestre+avance |
| 5 | Notas de avance (conceptual) | ❌ Falta | Calificaciones solo numéricas; sin valoración conceptual ni colores |
| 6 | Intensificación | ✅ Hecho (v1) | `/intensificacion` — alta, instancias dic/feb/mar, resultado/nota, stats; requiere SQL |
| 7 | Recursantes | ✅ Hecho (v1) | Vista `/recursantes` — detección automática, materias adeudadas, color, filtros, stats |
| 8 | REEB | ✅ Hecho (v1) | `/reeb` — sugerencias por desaprobación, casos, reuniones/acuerdos; requiere SQL |
| 9 | Actas y reuniones | ✅ Hecho (casi) | 8 plantillas, tipos, historial; falta firma digital |
| 10 | Movimientos de alumnos (alta/baja) | ✅ Hecho (v1) | Perfil → Datos: baja/pase (motivo+destino), alta/reactivación, eliminar; registra evento en trayectoria |
| 11 | Navegación jerárquica | 🟡 Parcial | Panel→curso→alumno existe; falta alumno→materia→docente→trayectoria completo |
| 12 | Interfaz visual / colores pedagógicos | 🟡 Parcial | Estética dashboard verde ya aplicada; faltan colores por riesgo sistematizados |
| 13 | Reportes + export PDF/Excel | 🟡 Parcial | Hay reportes de producción/finanzas; faltan boletines y export PDF/Excel |
| 14 | Roles y permisos | ✅ Hecho | 10 roles, filtrado de nav, RLS por escuela |
| 15 | Tecnología (Next.js + Supabase) | ✅ Hecho | Next 16, React 19, Supabase SSR |
| 16 | Objetivo: plataforma pedagógica integral | 🟡 En camino | Base sólida; falta justamente la capa de seguimiento/alertas |

---

## 2. Detalle por sección

### 1. Panel general institucional — ✅ HECHO v1 (2026-06-05)
**Construido** en [`/panel-academico`](src/app/(app)/panel-academico/page.tsx) con
[panel-academico.ts](src/lib/queries/panel-academico.ts) y filtros en
[filtros.tsx](src/components/panel-academico/filtros.tsx). Incluye: KPIs por situación
(alumnos, sin adeudadas, con pendientes, recursantes, inasistencias críticas, alertas; +
Intensificación/REEB como "próximamente"), aprobación por curso (barras), rankings de materias y
docentes con mayor desaprobación, y filtros por alcance (escuela / ciclo básico / superior / año /
curso) y umbral de faltas (15/20/25%). Nota de aprobación fija en 7. Pendiente a futuro: filtros por
materia/docente, export, y alimentar Intensificación/REEB cuando esos módulos existan.

El dashboard original ([dashboard/page.tsx](src/app/(app)/dashboard/page.tsx)) carga
`getResumenGeneral`, `getResumenDistribucionesMes`, `getDashboardResumenEntornos`,
`getBalanceResumen`, `getTareasProximas/Vencidas` ([reportes.ts](src/lib/queries/reportes.ts)).
El único KPI académico es el **conteo de alumnos**. No hay:
- alumnos por estado (aprobados / pendientes / intensificación / recursantes / inasistencias críticas / REEB / alertas)
- % aprobación por curso
- materias con mayor desaprobación
- docentes con mayor desaprobación
- evolución de trayectorias
- filtros académicos (ciclo básico/superior, materia, docente, situación)

→ **Hay que construirlo de cero** (queries de agregación + UI + filtros).

### 2. Estructura académica — ✅ HECHO
Cursos (año/división/turno), materias, docentes y asignaciones docente↔materia↔curso ya existen
en [configuracion/](src/app/(app)/configuracion/) y [academico.ts](src/lib/queries/academico.ts).
Falta sólo: **carga horaria** y **campo formativo** de materia (el código lee `materias.campo`
pero no está claro que la columna exista; ver drift §0). Orientación agraria de la escuela: no
hay campo de orientación a nivel curso/escuela.

### 3. Perfil del alumno — 🟡 PARCIAL
Existe perfil con datos básicos ([alumnos/[id]/page.tsx](src/app/(app)/alumnos/[id]/page.tsx)),
trayectoria por materia (`alumnos_materias_estado`), inscripciones con condición/promedio, y
timeline de eventos (`alumnos_eventos`). **Faltan datos del spec**: teléfono/dirección/familiares
responsables (schema `alumnos` no los tiene), estados `egresado/pase/abandono` explícitos a nivel
alumno, y la integración de intensificaciones/alertas en el perfil.

### 4. Sistema de calificaciones — 🟡 PARCIAL (modelo distinto)
Hoy el modelo es **3 trimestres numéricos** (`crearPeriodosDefault` crea "1°/2°/3° Trimestre"
en [actions/calificaciones.ts:80](src/lib/actions/calificaciones.ts)). El spec pide el modelo
**bonaerense por cuatrimestres con notas de avance intermedias**:
- 1er período → nota de avance
- 1er cuatrimestre → nota numérica
- 2do período → nota de avance
- 2do cuatrimestre → nota final
- + intensificación diciembre / febrero-marzo

→ Requiere **rediseñar `periodos_evaluacion`** (tipos de período: avance vs cuatrimestral vs
intensificación) y permitir notas no numéricas. Fechas institucionales configurables: parcialmente
soportado (`fecha_inicio`/`fecha_fin` por período).

### 5. Notas de avance conceptuales — ✅ HECHO v1 (2026-06-05) · requiere correr SQL
**Construido** en [`/notas-avance`](src/app/(app)/notas-avance/page.tsx): planilla de carga rápida
por docente (curso → materia → instancia), valoración conceptual **Sostenida / En proceso /
Discontinua** con colores (verde/amarillo/rojo) + observación por alumno, guardado inmediato.
Archivos: [notas-avance-config.ts](src/lib/notas-avance-config.ts),
[queries/notas-avance.ts](src/lib/queries/notas-avance.ts),
[actions/notas-avance.ts](src/lib/actions/notas-avance.ts),
[components/notas-avance/](src/components/notas-avance/).
⚠️ **Necesita crear la tabla** una sola vez: correr [supabase/notas-avance.sql](supabase/notas-avance.sql)
en el SQL Editor de Supabase (yo no tengo acceso DDL — ver §0). Hasta entonces la planilla se ve pero
no guarda (avisa con un toast). **Pendiente a futuro:** alimentar estas valoraciones al panel macro y
a las alertas pedagógicas.

### 6. Intensificación — ✅ HECHO v1 (2026-06-05) · requiere correr SQL
**Construido** en [`/intensificacion`](src/app/(app)/intensificacion/page.tsx): alta de
intensificaciones (alumno + materia + instancia dic/feb/mar + docente + fecha + obs.), edición
inline de **resultado** (pendiente/aprobada/desaprobada/ausente) y **nota**, baja, filtros
(instancia/curso/resultado/búsqueda) y stats (alumnos intensificando, pendientes, aprobadas,
materias más intensificadas, por curso). El KPI "Intensificación" del panel ahora cuenta real y
enlaza acá. Archivos: [intensificacion-config.ts](src/lib/intensificacion-config.ts),
[queries](src/lib/queries/intensificacion.ts), [actions](src/lib/actions/intensificacion.ts),
[view](src/components/intensificacion/intensificacion-view.tsx).
⚠️ **Necesita** correr [supabase/intensificacion.sql](supabase/intensificacion.sql) una vez.

### 7. Recursantes — ✅ HECHO v1 (2026-06-05)
**Construido** en [`/recursantes`](src/app/(app)/recursantes/page.tsx) con
[recursantes.ts](src/lib/queries/recursantes.ts) y [filtros.tsx](src/components/recursantes/filtros.tsx).
Detección automática (alumno con ≥1 materia en estado `recursada`), chips de materias recursadas
(rojo) y adeudadas/previas (amarillo), color distintivo por fila, filtros por curso y búsqueda,
stats (total recursantes, materias en recursada, cursos afectados, ranking de materias más
recursadas, recursantes por curso) y link al perfil del alumno. El KPI "Recursantes" del panel
ahora enlaza a esta vista. Pendiente a futuro: cálculo formal de **condición de promoción**.

### 8. REEB — ✅ HECHO v1 (2026-06-05) · requiere correr SQL
**Construido** en [`/reeb`](src/app/(app)/reeb/page.tsx): **sugerencias automáticas** (materias y
docentes con mayor desaprobación, reusando los rankings del panel) con botón "marcar para REEB",
alta manual de casos, estados (abierto / en seguimiento / cerrado), y **seguimiento** por caso
(reuniones / acuerdos / observaciones) con alta y baja. El KPI "REEB" del panel cuenta casos
activos y enlaza acá. Modelo: `reeb_casos` + `reeb_seguimientos`
([supabase/reeb.sql](supabase/reeb.sql)). Archivos: [config](src/lib/reeb-config.ts),
[queries](src/lib/queries/reeb.ts), [actions](src/lib/actions/reeb.ts),
[view](src/components/reeb/reeb-view.tsx). ⚠️ **Necesita** correr el SQL una vez. **Falta a futuro:**
adjuntar actas formales (módulo Actas) a un caso.

### 9. Actas y reuniones — ✅ HECHO (casi)
[actas-templates.ts](src/lib/actas-templates.ts) define 8 plantillas (reunión familia, accidente,
convivencia, seguimiento pedagógico, reunión docente, observación institucional, general,
felicitación) con fecha/hora, participantes, alumno/docente relacionados y adjuntos. Las actas
quedan en historial del alumno vía `alumnos_eventos`. **Falta**: tipo de acta específico REEB y
**firma digital** (el spec lo pide; hoy no existe).

### 10. Movimientos de alumnos — 🟡 PARCIAL
`inscripciones.estado` y `alumnos_eventos` permiten registrar cambios, y existe módulo
[movimientos/](src/app/(app)/movimientos/) — **pero ese módulo es de producción** (stock), no de
altas/bajas de alumnos. Falta el flujo dedicado: baja con motivo (pase/abandono/cambio/egreso) +
institución destino; alta a mitad de año con escuela de origen, equivalencias y materias pendientes
previas.

### 11. Navegación jerárquica — 🟡 PARCIAL
Panel → curso → alumno existe. Falta cerrar el circuito alumno → materia → docente → trayectoria
específica (perfil docente con su historial pedagógico y desaprobación, navegable desde la materia).

### 12. Interfaz visual — 🟡 PARCIAL
La estética dashboard (verde institucional, KPIs, cards) ya está aplicada de forma consistente.
Los colores pedagógicos del spec (verde aprobado / amarillo seguimiento / rojo riesgo / azul
intensificación / violeta REEB) **no están sistematizados** como tokens reutilizables.

### 13. Reportes — 🟡 PARCIAL
Hay reportes de producción/finanzas/distribuciones ([reportes.ts](src/lib/queries/reportes.ts),
[reportes/page.tsx](src/app/(app)/reportes/page.tsx)). **Faltan**: boletines, informes pedagógicos,
alumnos en riesgo, evolución histórica, y **exportación a PDF/Excel** (no veo dependencias de
export instaladas en [package.json](package.json)).

### 14. Roles y permisos — ✅ HECHO
10 roles ([nav.ts](src/lib/nav.ts)), filtrado de navegación por rol, RLS por escuela
([schema.sql:466+](supabase/schema.sql)). Nota: el enum `app_role` en schema.sql **no incluye**
`equipo_orientacion` aunque `nav.ts` y queries sí lo usan → otro síntoma del drift §0.

### 15. Tecnología — ✅ HECHO
Next.js 16.2.6, React 19, Supabase SSR, Tailwind 4, shadcn/base-ui. Coincide con el spec.

### 16. Objetivo (plataforma pedagógica) — 🟡 EN CAMINO
La base administrativa está; falta la capa de *inteligencia pedagógica* (seguimiento, alertas,
intensificación, REEB) que es el corazón del pedido.

---

## 3. Roadmap recomendado (por dependencia y valor)

1. **Saldar el drift de schema** (§0): generar migración que refleje la DB real + verificar contra
   Supabase. Sin esto, todo lo demás se construye a ciegas. *(Habilitador)*
2. **Panel macro institucional** (sección 1) — *priorizado por vos*. Se puede construir ya con los
   datos existentes (`calificaciones`, `alumnos_materias_estado`, `asistencia`, `inscripciones`).
3. **Alertas pedagógicas** ✅ HECHO v1 (`/alertas`, [alertas.ts](src/lib/queries/alertas.ts)): alumnos en
   riesgo (alto/medio) por desaprobadas + inasistencias + recursadas + adeudadas, con filtros y resumen;
   sin schema nuevo. El KPI "Alumnos con alertas" del panel enlaza acá. **Falta** aún la parte de
   **notas de avance conceptuales** (sostenida/en proceso/discontinua), que sí requiere tabla nueva.
4. **Recursantes** (7): mayormente lógica/vista sobre datos existentes.
5. **Intensificación** (6): nuevo modelo + UI.
6. **REEB** (8): nuevo modelo + UI; se apoya en datos de desaprobación del panel.
7. **Movimientos de alumnos** (10) y **boletines/export** (13).

---

## 4. Propuesta concreta — Panel macro institucional (siguiente paso sugerido)

Construible **sin esperar** los otros módulos, usando datos ya presentes:

**Queries nuevas** (`src/lib/queries/panel-academico.ts`):
- `getResumenAcademico(escuelaId, cicloId, filtros)` → conteos por situación: total, aprobados,
  con pendientes (`alumnos_materias_estado.estado in pendiente/previa`), recursantes (`recursada`),
  inasistencias críticas (derivado de `asistencia`, umbral configurable), (intensificación/REEB
  quedan en 0 hasta construir esos módulos — se muestran como "próximamente").
- `getAprobacionPorCurso(...)` → % de notas ≥ aprobación por curso.
- `getMateriasMasDesaprobadas(...)` y `getDocentesMasDesaprobacion(...)` → ranking vía
  `calificaciones` + `asignacion_docentes`.

**UI** (`/dashboard` con pestaña académica o nueva ruta `/panel-academico`):
- Fila de KPI cards (reutilizando `KpiCard` del dashboard) con colores pedagógicos.
- Gráfico de % aprobación por curso y tablas de rankings.
- Barra de filtros: ciclo, año/curso, ciclo básico vs superior, materia, docente, situación.

**Decisiones abiertas para cuando arranquemos** (no necesito respuesta ahora):
- ¿Pestaña dentro de `/dashboard` o ruta nueva `/panel-academico`?
- ¿Umbral de "inasistencia crítica"? (sugiero 15% o 20% configurable)
- ¿Nota de aprobación = 7 (régimen bonaerense) o configurable por escuela?
