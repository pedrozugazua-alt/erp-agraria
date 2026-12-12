# ERP Agraria — Especificación completa del sistema

> **Para la IA que recibe este documento.** Este es el prompt maestro de un sistema real que ya funciona en producción: el ERP de la **EESA N°1 "Bernardo Yraizoz" (Escuela Agraria de Miramar, provincia de Buenos Aires, Argentina)**. Describe qué hace el sistema, para quién, cómo se usa en el celular y en la compu, cómo se guarda cada dato y qué reglas del negocio no se pueden romper. Úsalo como especificación funcional y técnica: si vas a reconstruir el sistema (en Laravel u otra tecnología), tiene que hacer **todo lo que dice acá**, con los mismos nombres de dominio, las mismas reglas y la misma experiencia. Donde dice **REGLA**, es obligatoria. Donde dice **DEUDA**, es un problema conocido del sistema actual que conviene corregir, no copiar.

---

## 0. Cómo trabajar con este documento

1. Leé todo antes de escribir código. Las reglas de la sección 2 y de cada módulo afectan a todo el resto.
2. El idioma del dominio es **español rioplatense**: tablas, columnas, rutas, textos de pantalla y mensajes ("Cargá", "Tocá", "Guardar ordeñe"). Los términos de la escuela (entorno formativo, maple, ordeñe, preceptora, intensificación, REEB, TEA/TEP/TED) se usan tal cual.
3. El esquema de base de datos real está en el **Apéndice A** (119 tablas). Es la fuente de verdad de los nombres. Algunas tablas son históricas o están sin uso: se marcan en la sección 19.
4. Cuando una regla parezca rara (por ejemplo, que el stock de huevos sea un "saldo rodante", o que el comedor nunca pague), es una decisión tomada con la escuela. Respetala.
5. Prioridad si hay que elegir: **(1) que la carga diaria en el celular sea simple y rápida, (2) que los números cierren con las planillas de papel, (3) que dirección vea lo que tiene que atender, (4) lo visual.**

---

## 1. Contexto: la escuela y quién usa el sistema

- Escuela secundaria agraria pública, de 7 años, con unos **181 estudiantes activos** (ciclo 2026) repartidos en cursos 1° a 7° con divisiones (1°1, 1°2, etc.). Hay estudiantes **residentes** (duermen en la escuela) y no residentes.
- La escuela tiene **entornos formativos productivos**: tambo, gallinero de postura, pollos parrilleros, porcinos (chiquero), agricultura (campo), huerta, vivero, monte frutal, industria (sala de elaboración) e industria de dulces. Los estudiantes aprenden produciendo, y lo producido se vende (kiosco de la cooperadora, cliente externo "Agrícola"), se consume en el comedor escolar o pasa a otro entorno (leche del tambo a la industria).
- Hasta 2026 todo se llevaba en **planillas de papel**. Gran parte del uso del sistema es pasar esas planillas, muchas veces **con días o semanas de atraso**.
- **Quién usa qué:**
  - **Auxiliares de campo, maestros de sección, tamberos:** cargan la producción **desde el celular, en el campo**, a veces con guantes, con sol de frente y mala señal. Necesitan botones grandes, pocas preguntas y nada de tipeo libre.
  - **Preceptoras:** toman lista desde el celular en el aula y siguen la asistencia.
  - **Docentes:** cargan notas (desde la compu o el celular), solo de sus cursos y materias.
  - **Dirección, jefes de área, inspección:** consultan tableros, intervienen con estudiantes en riesgo y abren o cierran las instancias de carga de notas.
  - **Secretaría:** gestiona la nómina, los usuarios, las actas y corrige notas.
  - **EOE (equipo de orientación):** sigue trayectorias e intervenciones.
  - **Cooperadora:** lleva la caja (ventas, compras, gastos) y la rendición.
- Hay un solo establecimiento en uso, pero el modelo es **multi-escuela** (organización → escuelas). Todo dato lleva `escuela_id`.

---

## 2. Principios de producto (no negociables)

1. **REGLA — Celular para cargar, compu para consultar.** La carga diaria (ordeñe, huevos, combustible) vive en un flujo de celular paso a paso. En el menú de escritorio el ítem "Cargar" **no aparece** (`soloMovil`). La compu es para ver, filtrar, corregir y gestionar.
2. **REGLA — Carga con atraso.** Nunca se bloquean fechas pasadas. Solo se valida que la fecha **no sea futura** (es siempre un error de tipeo; por ejemplo, poner 12/12 en lugar de 12/09). En los campos de fecha: `max = hoy`, sin `min`.
3. **REGLA — Fechas sin corrimiento.** Las fechas son días calendario de Argentina (`America/Argentina/Buenos_Aires`). Nunca se construye `new Date("YYYY-MM-DD")`, porque corre un día por UTC. "Hoy" se calcula en la zona horaria de Argentina, aunque el servidor esté en UTC.
4. **REGLA — Una sola forma de ver cada cosa (molde de pantalla).** Toda pantalla de consulta tiene, en este orden:
   - un encabezado: título y bajada a la izquierda, con **una** acción principal a la derecha;
   - como máximo 4 números clave (franja de KPI);
   - una barra de filtros;
   - el contenido: lista o tabla, que en el celular se convierte en fichas;
   - un solo nivel de pestañas. Nunca pestañas dentro de pestañas.
5. **REGLA — Nada de pantallas vacías.** Nunca "Seleccioná un curso" con la pantalla en blanco. Si no hay filtro, se muestra el tablero de todos (por curso, por entorno). Cuando no hay datos, se muestra un estado vacío que explica qué cargar y dónde.
6. **REGLA — Deshacer y corregir siempre.** Todo lo que se carga se puede corregir con **el mismo formulario** con que se cargó, y borrar con confirmación. Borrar o editar revierte sus efectos: stock, salidas, animales.
7. **REGLA — Los números tienen que cerrar con el papel.** La escuela valida contra los totales de sus planillas. Ante la duda, se respeta el dato que cargó la escuela (los avisos no bloquean): por ejemplo, un saldo negativo se avisa pero se deja guardar.
8. **REGLA — Lo que se vende y lo que se regala, separado.** Una salida con precio es venta. El comedor **nunca** paga: sus salidas son sin cargo. Las transferencias a otro entorno no son ventas.
9. **REGLA — Celular primero en lo táctil.** Controles de al menos 44 px de alto en el celular, letra de 16 px en los campos (evita el zoom automático de iOS), popups que abren arriba y a todo el ancho en el celular, barra de guardar fija abajo con el resumen de lo que se va a guardar.
10. **REGLA — Permisos en 3 capas** (sección 5): módulo por rol, ver o editar por rol, y dueño del dato (responsable del entorno o docente asignado).

---

## 3. Stack actual (referencia) y lo que importa conservar

- **Actual:** Next.js 16 (App Router, server actions, `searchParams` asincrónicos), React 19, Tailwind 4, componentes propios estilo shadcn/Base UI, íconos lucide, Leaflet para mapas, `xlsx` para importar y exportar Excel, `qrcode` para los QR. Base de datos **Supabase (Postgres) con RLS** por escuela; el login es Supabase Auth con email y contraseña. Deploy en Vercel.
- Si se reconstruye, se puede cambiar el framework pero se conserva:
  - el modelo de datos del Apéndice A, o uno equivalente normalizado;
  - el aislamiento por escuela, sea con RLS o con un scope global obligatorio;
  - los archivos privados: documentos de alumnos, adjuntos de caja y documentos de vehículos, en buckets privados con URLs firmadas;
  - los documentos imprimibles: boletín por alumno y por curso, comprobante de caja, rendición de cooperadora, actas y reporte de lote;
  - la exportación a Excel de cada listado relevante;
  - la importación de Excel o CSV de docentes, notas e inasistencias (sección 17).
- **Límite técnico conocido:** Supabase devuelve como máximo 1000 filas por consulta. Toda consulta masiva (notas, asistencia, salidas del año) se pagina hasta traer todo.

---

## 4. Usuarios, login y alta de usuarios

### 4.1 Modelo
- `organizaciones` → `escuelas` (con nombre, CUE, localidad, director, `lat/lng` del establecimiento para centrar los mapas).
- Usuario = cuenta de autenticación (email y contraseña) + `profiles` (nombre, apellido, DNI, teléfono, avatar).
- Rol por escuela: `user_roles (user_id, escuela_id, rol, activo)`. Un usuario puede tener varios roles; se usa el primero activo como **rol activo**. Los roles provinciales también pueden colgar de la organización (`user_organizacion_roles`).
- Responsables de entorno: `usuario_entornos (user_id, entorno_id)` (el que manda para el scoping) y `entorno_responsables (entorno_id, user_id, rol)` (el que se muestra como "Responsable").

### 4.2 Login
- Pantalla `/login`: logo de la escuela, campos email y contraseña. Sin registro público.
- Sin sesión → toda ruta redirige a `/login`. Con sesión en `/login` → `/dashboard`.
- **REGLA — Usuario revocado:** si tiene sesión pero ningún rol activo, se queda en `/login?sin_rol=1` con el aviso "No tenés acceso activo" y un botón para salir. Nunca rebota entre pantallas (antes provocaba una pantalla blanca en bucle).
- Usuario con único rol `operador_plagas`: se lo encierra en `/plagas`.

### 4.3 Alta y gestión (Configuración → Usuarios)
- **Nuevo usuario** (dirección o secretaría): nombre, apellido, email, contraseña (mínimo 6 caracteres, con una sugerida generada), rol y escuela. El usuario se crea ya confirmado. Si falla la creación del perfil o del rol, se borra el usuario de autenticación (no quedan huérfanos). Al terminar se muestra la contraseña para copiarla y pasársela a la persona.
- **Importador de docentes** (Excel o CSV): una fila por docente, el email del dominio `abc.gob.ar` es el login y el **DNI es la contraseña inicial**. Crea perfil y rol `docente`.
- **Editar usuario:** datos del perfil y roles (agregar o quitar).
- **Resetear contraseña:** genera o define una nueva y la muestra.
- **Revocar acceso:** pide confirmación, no permite revocarse a uno mismo y solo lo puede hacer dirección o secretaría. Registra `actualizado_at/por`. Los usuarios revocados aparecen en una sección "Sin acceso" con el botón **Reactivar**.
- **Asignar entornos:** qué entornos tiene a cargo un usuario (scoping de producción).
- **Asignar responsable** también desde la lista de Entornos: elegir un usuario existente o crear uno nuevo en el momento.

---

## 5. Roles y permisos

### 5.1 Roles (enum `app_role`)
| Valor | Etiqueta | Qué hace |
|---|---|---|
| `director_provincial` | Director/a Provincial | Lectura total, supervisión. Superrol. |
| `inspector` | Inspector/a | Lectura total, supervisión. Superrol. |
| `directora` | Directora / Director | Todo. Superrol. Abre y cierra ventanas de carga, corrige notas. |
| `jefe_area` | Jefe/a de Área | Producción completa y académico. Ve el tablero completo. |
| `maestro_seccion` | Maestro/a de Sección | Carga y gestiona sus entornos y su parte académica. |
| `docente` | Docente | Carga notas **solo de sus cursos y materias** asignados. |
| `preceptora` | Preceptor/a | Asistencia, nómina, seguimiento. (Existe también el valor legado `preceptor`.) |
| `equipo_orientacion` | EOE · Equipo de Orientación | Seguimiento, intervenciones, REEB. |
| `administrativo` | **Secretaría** | Nómina, usuarios, actas, corrección de notas, caja. |
| `presidente_cooperadora` | Pte. Cooperadora | Caja de la cooperadora, finanzas, ventas. |
| `auxiliar_campo` | Auxiliar de Campo | Carga de producción de sus entornos. |
| `operador_plagas` | Operador/a de Plagas | Solo el módulo de control de plagas. |

### 5.2 Las 3 capas de permisos
1. **Módulo por rol (ver):** cada ítem del menú es un módulo (`modulo` = ruta sin barra, por ejemplo `entornos`, `alumnos`, `salidas`; algunos ítems declaran un módulo distinto, como "Asistencia" → `asistencia`). Tabla `rol_permisos (escuela_id, rol, modulo, puede_ver, puede_editar)`. **Si no hay fila, vale el default histórico**: los roles listados para ese ítem en el menú. **Superroles** (directora, director provincial, inspector) **nunca** se bloquean.
2. **Editar por rol:** el mismo registro tiene `puede_editar`. Si no hay fila, ver implica editar.
3. **Dueño del dato:**
   - **Entornos:** se edita solo si se tiene permiso de editar **y** se es responsable del entorno (`usuario_entornos`) o se tiene un rol de conducción (directora, director provincial, inspector, jefe de área, secretaría). Un usuario con entornos asignados **solo ve esos entornos**; si no tiene ninguno asignado, ve todos.
   - **Notas:** el `docente` solo ve y carga los cursos y materias de sus `asignacion_docentes` en el ciclo. La planilla general de notas de avance la ven solo los roles no limitados.
   - **Corrección de notas y carga fuera de ventana:** solo `directora`, `administrativo`, `director_provincial`, `inspector` (`ROLES_CARGA_SIN_RESTRICCION`).
- **Pantalla Configuración → Permisos:** matriz de roles configurables × módulos con dos casillas por celda (ver, editar). Los roles configurables son jefe_area, maestro_seccion, docente, preceptora, equipo_orientacion, administrativo, auxiliar_campo y presidente_cooperadora.
- **Protección de rutas:** cada página llama a `requireVer(modulo)`, que redirige a `/dashboard` si no puede ver. Los botones de alta, edición y borrado se muestran según `puedeEditar`. **Las acciones del servidor revalidan el permiso**: no alcanza con ocultar el botón.

---

## 6. Navegación

### 6.1 Escritorio
Menú lateral fijo, verde oscuro. Arriba lleva el **logo de la escuela** (emblema circular) con "Escuela Agraria" y el nombre de la escuela; abajo, el usuario (iniciales, nombre, rol) con un enlace a su perfil y el botón para salir. Los grupos se pueden plegar y se recuerda en el navegador. Hay **un solo ítem activo** (la ruta más larga que coincide); las páginas sin ítem propio iluminan a su ítem padre.

| Grupo | Ítem (ruta) | Notas |
|---|---|---|
| — | Inicio (`/dashboard`) | Tablero según el rol (sección 16). |
| Producción | Cargar (`/cargar`) | **Solo en el celular.** |
| | Entornos (`/entornos`) | Lista y detalle de cada entorno. |
| | Ventas y salidas (`/salidas`) | Todo lo que sale de los entornos. |
| | Flota (`/vehiculos`) | Pestañas: Vehículos · Combustibles. |
| Estudiantes | Nómina (`/alumnos`) | |
| | Asistencia (`/asistencia/lista`) | Pestañas: Tomar lista · Planilla mensual. |
| | Seguimiento (`/alertas`) | Pestañas: Alertas · Recursantes · Intensificación. |
| | Notas (`/notas-avance`) | Pestañas: Notas de avance · Calificaciones. |
| | Actas (`/actas`) | |
| | REEB (`/reeb`) | Dirección, jefes, preceptoras, EOE. |
| Proyectos | Pasantías y actividades (`/pasantias`) | Pestañas: Pasantías · Actividades · Integraciones. |
| Gestión | Cooperadora, Comedor, Finanzas, Reportes, Configuración | |

Rutas que existen pero no están en el menú (conservan sus permisos): `/stock`, `/movimientos`, `/lotes`, `/alimento`, `/recursos`, `/ventas` (POS viejo), `/plagas`, `/panel-academico` (resumen académico), `/recursantes`, `/intensificacion`, `/calificaciones`, `/asistencia`, `/actividades`, `/integraciones`, `/combustibles`.

### 6.2 Celular
- **Barra superior verde fija:** botón de menú (abre el menú lateral como panel), logo chico y título de la pantalla.
- **Barra inferior fija con 4 destinos según el rol, más "Más"** (abre el menú completo). Los primeros son los que ese rol usa para **cargar**:
  - auxiliar de campo: Inicio, Cargar, Entornos, Ventas y salidas;
  - jefe de área: Inicio, Cargar, Entornos, Nómina;
  - maestro de sección: Inicio, Cargar, Entornos, Nómina;
  - docente: Inicio, Nómina, Asistencia, Notas de avance;
  - preceptora: Inicio, Nómina, Tomar lista, Seguimiento;
  - EOE: Inicio, Nómina, Seguimiento, REEB;
  - secretaría: Inicio, Cooperadora, Ventas y salidas, Nómina;
  - presidente de cooperadora: Inicio, Cooperadora, Finanzas, Ventas y salidas;
  - dirección e inspección: Inicio, Nómina, Entornos, Cooperadora o Reportes;
  - operador de plagas: Plagas.
- Dentro del formulario de carga se oculta la barra inferior y también cuando el teclado está abierto.

---

## 7. Sistema de diseño

- **Tipografía:** Manrope (400 a 800) para todo; las cifras van con números tabulares.
- **Colores (tokens; nada de colores sueltos en las pantallas):**

| Token | Claro | Uso |
|---|---|---|
| background | `#f3f4ef` | Fondo de la app (arena verdoso). |
| card | `#ffffff` | Tarjetas, tablas, popups. |
| foreground | `#17201a` | Texto. |
| muted-foreground | `#5b675f` | Texto secundario. |
| border / input | `#e3e5dd` / `#d9dcd2` | Bordes de tarjeta y de campo. |
| primary | `#1d7a46` | Marca y acción principal (el verde es identidad, **no** significa "bien"). |
| sidebar | `#12301f` | Menú lateral y barra del celular. |
| success / -muted | `#237a46` / `#e6f3ea` | Estado bien. |
| warning / -muted | `#a8620a` / `#fbf1e1` | Atención ("Falta cargar"). |
| danger / -muted | `#b3372f` / `#fbeae8` | Riesgo, bajas, borrar. |
| info / -muted | `#2563a8` / `#e8f0fa` | Información. |

- Color por tipo de entorno (ícono y chip): tambo azul, gallinero ámbar, parrilleros rojo, porcinos violeta, agricultura, huerta y vivero verde, industria gris violáceo. Se define en un único lugar (`entornoVisual(tipo)` → ícono, chip, etiqueta, acento).
- **Piezas reutilizables:**
  - **Encabezado de pantalla:** título de 22 px y bajada a la izquierda, acciones a la derecha. En el celular el título va en la barra verde.
  - **KpiStrip / KpiCell:** una sola tarjeta con celdas iguales (2 columnas en el celular, 4 en la compu). Cada celda lleva etiqueta, cifra grande, unidad, una línea secundaria (por ejemplo "▲ 24% vs. mes anterior") y puede ser un enlace.
  - **FiltrosBar:** una fila que se reparte en varias en el celular. Incluye:
    - Segmented: selector de una sola opción con enlaces, como "Este mes · Mes pasado · Este año".
    - FiltroSelect: un `select` nativo que escribe un parámetro de la URL.
    - Buscador.
  - **DataList:** una definición de columnas que se dibuja como **tabla en la compu y fichas en el celular**. Cada columna declara su prioridad: `primary` (título de la ficha), `secondary`, `badge` (estado arriba a la derecha), `meta` (grilla del pie) o `desktop` (solo en la tabla). La misma definición alimenta la exportación a Excel.
  - **StatusChip:** chip de estado por tono (neutral, éxito, atención, riesgo, info). Hay variantes para trayectoria (TEA/TEP/TED) y para atraso.
  - **EmptyState:** distingue "no hay datos" de "el filtro los esconde".
  - **SubNav:** pestañas de un nivel para los ítems del menú que agrupan pantallas.
  - **Botones:** principal (verde, relleno) y secundario (blanco con borde), de 36 px en la compu y 44 px en el celular.
- **Planillas densas** (notas, asistencia): son matrices con la primera columna fija sobre fondo opaco y desplazamiento horizontal. **No** se convierten en fichas.
- **Popups:** un solo estilo. En el celular abren arriba y a todo el ancho; al abrirse reinician sus campos (salvo el precio, que se rellena con el último usado).
- **Documentos imprimibles:** paleta de papel propia (blanco y negro) y CSS de impresión.

---

## 8. Estructura académica base

- `ciclos_lectivos (anio, activo, fecha_inicio, fecha_fin)`: uno activo por escuela. Casi todo cuelga del ciclo activo; sin ciclo activo, las pantallas avisan "Activá un ciclo lectivo en Configuración".
- `cursos (ciclo_lectivo_id, anio_cursada 1..7, division, turno)`. Se muestran como `1°1`, o `7°` cuando la división es "Única".
- `materias`:
  - `nombre`, `anios` (**array** de años en que se dicta; se usa `anios` y no el campo `anio`), `campo`;
  - `diseno`: `vigente` (1° y 2° usan el diseño curricular nuevo), `anterior` (3° a 7°) o `comun`;
  - `es_global` y `materia_padre_id`: una materia **global** (por ejemplo "Agrosistemas") agrupa sub-materias que califica cada docente por su lado. La global no se carga: muestra el **promedio simple** de las notas cuatrimestrales de sus componentes, y en el legajo se ven ambas.
  - **REGLA — Materias homónimas:** hay nombres repetidos según el año (Inglés [1,2] e Inglés [3..6], Biología [2] y Biología [3,4,5], Historia, Geografía, Físico-Química). Cuando se busca una materia por nombre, se elige **la del año del curso** del estudiante.
- `periodos_evaluacion`: **2 cuatrimestres** por ciclo (1°: 01/03 al 15/07; 2°: 16/07 al 15/12).
- **Régimen de notas (REGLA):**
  - **2 notas de avance** conceptuales, bimestrales (`1er_avance`, `2do_avance`), con tres valores: `sostenida` = **TEA** (trayectoria educativa avanzada/sostenida), `en_proceso` = **TEP**, `discontinua` = **TED**.
  - **2 notas numéricas** cuatrimestrales, de 1 a 10 (`calificaciones`). Se aprueba con 7.
- **Ventanas de carga** (`ventanas_carga (ciclo, tipo avance|cuatrimestre, clave = instancia o periodo_id, abierta)`):
  - Si no hay fila, la instancia está **cerrada**. La dirección abre o cierra cada instancia en Configuración → Ventanas de carga.
  - Los docentes solo cargan la instancia abierta; con la ventana cerrada ven la grilla en solo lectura con el aviso "cerrado por dirección".
  - Dirección y secretaría cargan siempre.
- **Asignaciones docentes** (`asignacion_docentes (ciclo, curso, materia, docente, grupo_id?)`), con sus **horarios** (`horarios: dia_semana 1..7, hora_inicio, hora_fin, aula`) y **grupos** por materia y curso (`grupos` + `grupo_integrantes`).
  - Puede haber varios docentes en la misma materia y curso (pareja pedagógica).
  - Una asignación sin grupo vale para todo el curso; con grupo, solo para ese grupo.
  - Editor por celda: curso × materia → horarios (día, hora, docente) y grupos (crear grupos A, B, C y tildar estudiantes del curso).

---

## 9. Producción: modelo común a todos los entornos

### 9.1 Entornos
- `entornos (tipo, nombre, descripcion, hectareas, activo)`. Tipos (enum `entorno_tipo`): `tambo`, `avicola_postura` (gallinero), `avicola_parrillero` (pollos), `avicola` (legado), `porcinos`, `agricultura`, `huerta` (también se usa para vivero y monte frutal), `apicola`, `industria`.
- Los 10 entornos reales: Tambo, Gallinero, Parrilleros, Porcinos, Agricultura, Huerta, Vivero, Monte Frutal, Industria, Industria dulces.
- Configuración opcional por entorno: `entorno_config.config` (jsonb).
- **Lista de entornos (`/entornos`):**
  - **Una tabla agrupada** en Animales (tambo, gallinero, parrilleros, porcinos, apícola), Cultivos (agricultura, huerta) y Elaboración (industria).
  - Columnas: Entorno (ícono, nombre y tipo), Responsable (o el botón "Asignar responsable"), Último registro ("hoy", "ayer", "hace N días"), Indicador del mes (por ejemplo "1.744 L leche", "1.963 huevos", "40 animales") y Estado.
  - **Estado:** "Falta cargar" (ámbar) si el entorno es de carga diaria (tambo, gallinero, parrilleros) y pasó más de un día sin registros; "Al día" (verde) si cargó hoy o ayer; si no, "Sin novedades" (gris).
  - Arriba van los filtros por estado: Todos, Falta cargar, Al día y Sin novedades, cada uno con su cantidad.
  - Acción principal: "Nuevo entorno".
- **Detalle de entorno (`/entornos/[id]`):**
  - **Encabezado:** ruta "Entornos / Nombre", ícono, nombre, la línea "Tipo · ha · Responsable: … · Ciclo 2026", y los botones "Lo cargado", "+ Cargar …" (solo en el celular) y "Editar entorno".
  - **4 números clave:** dos propios del tipo (vacas activas y hembras; ponedoras y pollitas; camadas y aves; animales y madres; campañas y lotes; colmenas y revisiones), más **Salidas** del ciclo y **Vendido** del ciclo en pesos.
  - **Secciones** en pestañas horizontales de un nivel en la compu (con un separador entre grupos). En el celular, un botón con la sección actual abre una grilla para elegir. La sección queda en la URL (`?seccion=`).
    - **Producción:** las propias del tipo (sección 11).
    - **Circulación:** Salidas · Canje por alimento (solo Agricultura) · Stock · Recursos; "Movimientos (anterior)" y "Trazabilidad" aparecen solo si tienen datos viejos.
    - **Pedagógico:** Diagnóstico · Planificación · Operaciones · Tareas.

### 9.2 Productos y stock
- `productos (nombre, unidad_medida enum kg|litros|unidades|cajones|bolsas|docenas|metros|horas|jornales, categoria_id)`. Se crean solos cuando hace falta ("find or create" por nombre): Leche (L), Huevos (unidades), Pollo (**kg**), Cerdo (kg), Cerdos en pie (unidades), Miel (kg), la especie cosechada (kg), los insumos de industria.
- `stock (entorno_id, producto_id, cantidad)`: cantidad por entorno y producto. Se ajusta con un único helper (`ajustarStock(escuela, entorno, producto, delta)`), en estos casos:
  - la producción suma;
  - cada salida resta del entorno de origen;
  - una salida a otro entorno además suma al entorno receptor;
  - borrar o editar revierte o ajusta por diferencia.
- **REGLA — Saldo rodante (huevos y leche):** el gallinero junta huevos sueltos hasta completar maples de 30, y el tambo junta leche en el tanque. Por eso **lo entregado un día puede superar lo producido ese día**. El saldo es **derivado y nunca se guarda**: `saldo = Σ producción − Σ entregas hasta una fecha`. Al cargar un día viejo se muestra el saldo que había **en ese momento** (hasta el día anterior a la fecha cargada). Los ajustes de conteo se cargan como una salida o una producción de ajuste **fechada en el día del conteo** (no en la fecha de hoy), con una observación que diga "Ajuste…".
- **DEUDA:** la tabla `stock` quedó inconsistente (leche −315, novillos −110) porque durante un tiempo el RLS no dejaba escribir. Hay que recalcularla desde los eventos, o decidir qué productos llevan stock real: pollo faenado congelado, balanceado e insumos de industria sí; leche y huevos usan el saldo rodante.

### 9.3 Salidas (`distribuciones`) — el corazón de la circulación
Cada vez que algo sale de un entorno se crea una fila en `distribuciones` con estos campos:
- `fecha`, `producto` (texto), `cantidad`, `unidad`;
- `precio_unitario` (nulo si es sin cargo);
- el destino, codificado así (una sola opción por fila):

| Destino | Cómo se guarda | ¿Es venta? |
|---|---|---|
| Comedor | `es_comedor = true` | **Nunca** (sin cargo, aunque se haya puesto precio por error). |
| Kiosco (de la cooperadora) | `destino_especial = 'kiosco'` | Sí, con precio. |
| Cooperadora | `destino_especial = 'cooperadora'` | Sí, con precio. |
| Cliente externo (por ejemplo "Agrícola") | `cliente_id` → `clientes` | Sí, con precio. |
| Otro entorno (por ejemplo Tambo → Industria) | `entorno_destino_id` | No: transferencia; suma al stock del receptor. |
| Descarte | `es_descarte = true` | No. |
| Queda en el entorno | `es_stock = true` | **No es salida** (no cuenta en Ventas y salidas). |

- Clave de destino estable en los formularios: `comedor | kiosco | cooperadora | stock | descarte | cliente:<id> | entorno:<id> | nuevo` ("nuevo" crea el cliente en el momento).
- `clientes (nombre, tipo, entorno_ref_id, activo)`. Si alguien crea un cliente llamado "Kiosco", "Comedor" o "Cooperadora", se agrupa con el destino especial correspondiente; no se muestra duplicado.
- **Venta = salida con precio > 0** (`monto = precio_unitario × cantidad`). Las ventas **no** se cargan en otra pantalla: salen de acá.
- **Marca de grupo para deshacer:** cuando una acción crea varias filas juntas (una faena con destinos, una cosecha con destinos, una sanidad grupal), todas llevan en `observaciones` una marca `[g:xxxxxxxx]`. "Deshacer" borra el grupo entero y revierte el stock. La marca se oculta al mostrar las observaciones.
- **Precios de referencia actuales:** leche a Agrícola $500/L, al kiosco $1200/L; huevos $6000 el maple ($200 el huevo; en la base el precio va **por unidad**, aunque en papel se anote por maple). Los formularios **rellenan el último precio usado** para ese destino.
- Al editar la fecha de una producción diaria se mudan también sus salidas de ese día. Al borrar la producción se borran sus salidas y se revierte el stock.

### 9.4 Tareas programadas
- `tareas_programadas`: título, tipo, fecha prevista, prioridad, si está completada, fecha en que se realizó, origen, individuo (animal) y producto o dosis sugeridos y aplicados.
- Se generan **solas** a partir de eventos: servicio de una cerda (tacto, parto probable), parto (destete), protocolo IATF del tambo (días 0, 7, 9 con producto y dosis: Estradiol Benzoato 2 mg, PGF2α + eCG 400 UI, Estradiol 1 mg, IA), ingreso de un lote de parrilleros, sanidad con próxima fecha. También se crean a mano.
- En el entorno se ven las pendientes y las vencidas, y se marcan como hechas cargando el producto y la dosis aplicados.

### 9.5 Lo pedagógico del entorno
- **Diagnóstico** (`ef_diagnostico`): texto de diagnóstico y fundamentación por ciclo; lista los recursos del entorno.
- **Planificación** (`ef_planificacion`): fecha, módulo, turno, curso, materia, contenidos, maestro, actividad, materiales solicitados, si se ejecutó.
- **Operaciones** (`ef_operaciones`): registro contable simple del entorno (fecha, tipo, categoría, artículo, cantidad, costo, total).
- **Recursos** (`recursos`): inventario de herramientas, maquinaria e insumos del entorno (nombre, tipo, cantidad, estado: bueno, regular, deteriorado, fuera de servicio).

---

## 10. Carga diaria en el celular (`/cargar`)

### 10.1 Pantalla inicial "Cargar"
- Encabezado verde con el logo y la pregunta "¿Qué pasó hoy?".
- **"Todos los días":** una tarjeta por entorno con planilla diaria (hoy, Tambo → **Ordeñe** y Gallinero → **Huevos**). Cada tarjeta muestra ícono, qué se carga, el entorno y su estado del día: "Falta cargar hoy" (ámbar, con borde marcado) o "✓ Hoy ya cargado: 64 L". Tiene el botón "Lo cargado" (historial).
- **"Cuando pasa":** Combustible ("Gasoil y nafta"), con el estado de cargas de hoy y litros.
- **"Otros entornos":** grilla de los demás entornos, que lleva a su detalle (chiquero, galpón, campo), donde la carga es por eventos (sección 11).
- Un usuario con entornos asignados ve solo los suyos.
- En la compu esta pantalla existe pero no está en el menú.

### 10.2 Formulario de carga (`/cargar/[entorno]`, también para corregir con `?editar=<id>`)
Una sola columna de preguntas numeradas, con botones grandes:
1. **¿Qué día?** Botones Hoy, Ayer y Otro día (este abre un selector de fecha con `max = hoy`). Debajo muestra el día escrito ("viernes 30 de octubre"). Si ese día ya está cargado (en el gallinero, que es uno por día), avisa "Ese día ya está cargado. Si querés corregirlo, abrilo desde Lo cargado".
2. **¿Qué turno?** (solo tambo) Mañana o Tarde. El tambo puede tener dos registros el mismo día.
3. **¿Cuántos litros? / ¿Cuántos huevos se juntaron?** Cifra grande con − y + (de a 5 litros o de a 1 huevo) y teclado numérico.
4. **¿Cuántas vacas se ordeñaron? / ¿Cuántas gallinas en postura?** Por defecto, el plantel activo o el último valor cargado.
5. Solo gallinero: un banner con el saldo rodante: "Venían de antes N + juntados hoy M = disponibles X".
6. **¿A dónde fue?** Lista de destinos, cada uno con cantidad y precio (o "sin cargo"):
   - aparecen primero los más usados, con el último precio ya puesto;
   - atajo "1 maple" = 30 huevos;
   - "+ Otro destino" agrega uno (comedor, kiosco, cooperadora, un cliente, otro entorno, descarte o un cliente nuevo).
7. **Barra fija abajo** con "Vas a guardar: 64 L · mañana · 3 destinos" y el botón grande **"Guardar ordeñe"** ("Guardar corrección" si se está editando). En la cabecera, "Cancelar".

**Reglas al guardar:**
- La fecha no puede ser futura y la cantidad no puede ser negativa.
- Se crea el registro del día (`tambo_produccion` o `postura_produccion`, con el ciclo activo) y una fila de `distribuciones` por destino. Stock: se suma la producción menos lo que salió afuera; las transferencias suman al receptor.
- Tambo **sin destinos** → se registra como "queda en el entorno". Gallinero sin destinos → queda como saldo (no crea filas).
- **Editar:** revierte por completo lo del día y vuelve a aplicar. En el tambo con dos turnos el mismo día, los destinos son compartidos y no se editan desde un turno.
- **Borrar** (desde el historial, con confirmación): borra el registro, sus salidas y revierte el stock.
- Días sin ordeñe (por ejemplo, un corte de luz) se cargan con **0 litros** y la observación del motivo, para distinguirlos de un olvido.

### 10.3 Historial "Lo cargado" (`/cargar/[entorno]/historial`)
Lista por fecha de lo cargado, con los destinos de cada día y los botones **Corregir** (abre el mismo formulario) y **Borrar**.

### 10.4 Combustible (`/cargar/combustible`, `?editar=<id>`)
Mismo estilo:
- día;
- uno o varios destinos (vehículo o máquina, texto libre con sugerencias), cada uno con tipo **gasoil o nafta** y litros ("+ También nafta" = mismo destino con los dos tipos);
- precio por litro, uno por tipo, relleno con el último usado;
- responsable y observaciones.
- **REGLA:** una sola carga por **día + destino + tipo**. Para comparar el destino se normaliza el texto (minúsculas, sin tildes, espacios colapsados: "Ford " y "ford" son lo mismo). Si ya existe, el formulario manda a corregir esa carga.

---

## 11. Cada entorno en detalle

### 11.1 Tambo (`tambo`)
- **Producción** (`tambo_produccion`): fecha, turno (mañana o tarde), litros, vacas en ordeñe, observaciones. Se carga por el flujo del celular (sección 10). En el detalle se ve la tabla por día, con sus destinos como sub-filas editables y totales.
- **Hacienda** (`tambo_animales`): caravana, id oficial, nombre, sexo, categoría (vaca, vaquillona, ternera, toro, etc.), raza, nacimiento, ingreso, procedencia, biotipo, activo o baja (con motivo y fecha). Las pesadas se guardan en `tambo_pesadas`.
- **Reproducción** (`tambo_reproduccion`):
  - campos: madre, toro o pajuela (`tambo_pajuelas`: padre, código, raza, sexado, laboratorio, dosis en stock), tipo de servicio (natural o IA), fecha de servicio, tacto (fecha y resultado), parto esperado y real, cantidad y sexo de crías, destete;
  - **Protocolos IATF** (`tambo_iatf_protocolos` + `tambo_iatf_animales`): fechas D0, D8 e IA; animales incluidos con toro, semen y tacto. Generan las tareas del protocolo.
- **Sanidad** (`tambo_sanidad`): tipo (vacunación, tratamiento, diagnóstico, otro), fecha, descripción, producto veterinario, dosis, resultado, animal (opcional).
- **Salidas típicas:** Agrícola (cliente, $500/L), Kiosco ($1200/L), Comedor (sin cargo), Industria (otro entorno, sin cargo).

### 11.2 Gallinero de postura (`avicola_postura`)
- **Postura** (`postura_produccion`): **un registro por día**, con huevos totales, gallinas activas, rotos y sucios (separados), observaciones. Las categorías A/B existen en la tabla pero ya no se piden. Se carga por el flujo del celular.
- **Saldo rodante** de huevos (9.2). "Cantidad de maples" es un dato derivado (huevos / 30) y no se carga.
- **Plantel** (`postura_animales`): categoría (`en_postura`, `pollita`, etc.), activos y bajas. Plantel de referencia: 103 aves.
- **Alimentación** (`postura_alimentacion`): kilos, tipo, costo. **Sanidad** (`postura_sanidad`).
- **Salidas:** el kiosco es lo que se vende (en el papel figura como "Transferencia a la Cooperadora"); el comedor, sin cargo. Todos los maples van al kiosco.

### 11.3 Pollos parrilleros (`avicola_parrillero`)
- **Sección por defecto "Galpón (todo)":** las camadas activas con sus números (vivos, días, bajas, peso), lo que pasó, editar y deshacer.
- **Galpones** (`parrillero_galpones`: nombre, capacidad, estado).
- **Camadas o lotes** (`parrillero_lotes`):
  - datos de ingreso: nombre o número, galpón, raza, proveedor, fecha, cantidad inicial, peso al ingreso;
  - costos: pollos BB, sanitarios, operario, transporte y "otros";
  - estado: activo o faenado; fecha de cierre.
- **Mortandad** (`parrillero_mortalidad`): fecha, cantidad, causa.
- **Pesadas** (`parrillero_pesadas`): cantidad pesada y peso promedio.
- **Alimentación** (`parrillero_alimentacion`) y **Sanidad** (`parrillero_sanidad`; tipo: vacunación, tratamiento, diagnóstico u otro).
- **Faena** (`parrillero_faenas`): fecha, cantidad faenada, peso vivo total, peso canal total, precio por kilo, **con el bloque "¿A dónde va esta producción?"** (destinos). El pollo faenado entra al stock en **kg** (peso canal; si no hay, peso vivo), queda congelado hasta repartirse y cada salida lo descuenta en kg.
- **REGLA — Cierre automático del lote:** después de cada alta, edición o baja de mortandad o faena, si faenados + muertos ≥ cantidad inicial, el lote se cierra (estado faenado, fecha de cierre = último evento). Si una corrección deja aves vivas, se reabre.
- **Reporte del lote** (imprimible): conversión, mortandad %, **promedio de peso por ave PONDERADO por cantidad de aves** (Σ cantidad × promedio / Σ cantidad), días promedio y resultado económico. **REGLA:** solo se factura lo vendido; lo del comedor es sin cargo. "Otros" en la planilla de papel suele ser el **total** de costos: no hay que sumarlo dos veces.

### 11.4 Porcinos — Chiquero (`porcinos`)
- **Sección por defecto "Chiquero (todo)":** madres con su ciclo en palabras ("servida el 27/5 · parto probable 18/9"), camadas, lechones y eventos con Corregir y Deshacer.
- **Animales** (`porcinos_animales`):
  - caravana, nombre, categoría, raza, sexo, nacimiento, peso al nacer, madre, padre, piquete, estado, activo o baja (motivo y fecha), parto de origen;
  - **categoría (enum):** madre, padrillo, padre, cachorra_recria, lechon, capón, capone, capona, reposicion, recria, engorde (**DEUDA:** había valores que la interfaz ofrecía y el enum no tenía; confirmar el enum final);
  - **estado (enum):** activo, gestante, lactante, vendido, faenado, baja.
- **Piquetes** (`porcinos_piquetes`): corrales con capacidad.
- **Reproducción** (`porcinos_reproduccion`): servicio (madre, padrillo, tipo, fecha), diagnóstico, parto (vivos, muertos, peso promedio), destete (cantidad, peso).
  - **REGLA:** un parto se anota **en el ciclo de servicio abierto** de esa madre (gestación de 100 a 130 días) y se rechaza si la cerda parió hace menos de 100 días.
  - "Repitió celo" cierra el servicio anterior con `resultado_diagnostico = 'repitio_celo'`.
  - Al parir se crean **lechones individuales** ligados al parto, con caravana `L-<caravana madre>-MMDD-NN`.
- **Sanidad** (`porcinos_sanidad`): individual o grupal (lleva marca de grupo), producto, dosis, vía, próxima fecha.
- **Alimentación** (`porcinos_alimentacion`), **Pesadas** (`porcinos_pesadas`).
- **Faena o venta** (`porcinos_faenas`): animal o animales, peso vivo, peso canal, precio por kilo, destino. Genera salidas "Cerdo" (kg) o "Cerdos en pie" (unidades) con destinos y marca de grupo. Deshacer revierte animales, salidas y stock.

### 11.5 Agricultura — Campo (`agricultura`)
- **Sección por defecto "Campo (todo)":** cada lote con su cultivo actual y lo que pasó. Tiene tres acciones principales, cada una con deshacer:
  - **Sembré** (`agricola_campanas`): lote, especie, variedad, fecha de siembra, superficie, densidad. **REGLA:** se rechaza si el lote ya tiene un cultivo en crecimiento.
  - **Hice una labor** (`agricola_labores`): tipo, fecha, descripción, insumo, cantidad, maquinaria. Puede aplicarse a **varios lotes** a la vez y se liga a la campaña activa de cada uno.
  - **Coseché** (`agricola_cosechas`): toneladas o kg, humedad, destinos (producto = especie, en kg), y "¿terminó la campaña?" (la cierra). Lo que no se reparte queda en el stock del entorno; también se puede marcar como "perdido".
- **Lotes de campo** (`agricola_lotes`): nombre, superficie en ha, tipo de suelo y **polígono dibujado en un mapa satelital** (Leaflet con imagen Esri; GeoJSON). La superficie se calcula del dibujo. Total real: 11 lotes, 105 ha.
- **Canje por alimento** (sección de Agricultura; tabla `canjes`):
  - Es el trueque de grano (por ejemplo, maíz) por balanceado con un proveedor, a una **tasa de conversión** editable (3:1 por defecto).
  - Campos: fecha, proveedor, grano, cantidad, unidad, valor unitario en **USD y ARS** (bimonetario, solo para valorizar), tasa, tipo de alimento (iniciador, terminador, ponedora), cantidad recibida y **entorno destino** del balanceado.
  - El balanceado va **directo al stock del entorno animal**; si se eligieron productos, resta el grano del origen.
  - **No toca la caja** (es trueque puro). Borrar lo revierte.

### 11.6 Huerta, Vivero y Monte Frutal (`huerta`)
- **Canteros** (`huerta_canteros`): nombre, tipo, m², estado.
- **Cultivos** (`huerta_cultivos`): cantero, especie, variedad, siembra, trasplante, cosecha estimada, plantas, origen de semilla, estado (en vivero, en crecimiento, cosechado, perdido), cierre.
- **Cosechas** (`huerta_cosechas`: kg, calidad, destino, precio por kilo) → suman al stock con la especie. **Labores** (`huerta_labores`).
- La escuela pidió no rediseñar todavía la huerta: se mantiene con pestañas simples.

### 11.7 Apícola (`apicola`)
Colmenas (código, tipo, ubicación, activa), revisiones (estado de la reina, cuadros de cría y de miel, varroa, comportamiento), cosechas (kg, tipo de miel → stock "Miel") y sanidad. Hoy no hay un entorno apícola activo, pero el módulo existe.

### 11.8 Industria — sala de elaboración (`industria`)
- **Recetas** (`industria_recetas` + `industria_receta_insumos`): nombre, producto resultante, unidad, **rinde por tanda** e insumos con su cantidad (vinculados opcionalmente a un producto del stock).
- **Elaboraciones** (`industria_elaboraciones` + `_insumos`):
  - se elige la receta y la cantidad de tandas, y se autocompletan producto, cantidad e insumos escalados (todo editable);
  - **descuenta cada insumo del stock** del entorno y **suma el elaborado**;
  - un costo total opcional da el costo por unidad;
  - editar o borrar revierte.
- **Insumos y compras:** una compra crea un movimiento de **caja** tipo `compra` imputado al entorno, con sus ítems, y **suma los insumos al stock**.
- **Costos y rentabilidad:** cruza lo producido (costo por unidad) con lo vendido (salidas con el mismo producto) → margen.
- Recibe materia prima de otros entornos (leche del tambo) vía salidas "a otro entorno". El elaborado se vende por Salidas.

---

## 12. Gestión: ventas, caja, comedor, flota, plagas, reportes

### 12.1 Ventas y salidas (`/salidas`)
- Lee **todas** las `distribuciones` de todos los entornos (salvo "queda en el entorno") en el período elegido.
- **Filtros:**
  - período: Este mes (por defecto), Mes pasado o Este año;
  - entorno;
  - destino;
  - tipo: todo, solo ventas o sin cargo.
- **4 números:**
  - **Vendido** (suma de precio × cantidad, con la cantidad de ventas);
  - **Al comedor (sin cargo)** (entregas y cantidades por producto: "120 L leche · 300 u huevos");
  - **Otras entregas** (a otros entornos, donaciones);
  - **Salidas totales**.
- **"¿A dónde fue?":** una tarjeta por destino con el monto (o "sin cargo") y lo que recibió por producto. Al tocarla se filtra por ese destino.
- **Detalle:** tabla en la compu y fichas en el celular, con fecha, producto · entorno, destino (chip), cantidad, precio y total. Muestra hasta 300 filas, con el aviso de filtrar para ver más. Exporta a Excel.
- Datos reales de referencia: **$11.155.500 vendidos en 2026** (475 ventas); en octubre, $2.907.200 (66 ventas).

### 12.2 Cooperadora — caja (`/cooperadora`)
- `caja_movimientos`:
  - **tipo:** `venta`, `ingreso` (entran) o `compra`, `gasto` (salen);
  - fecha, comprobante (clase: remito, factura, recibo…; número correlativo sugerido);
  - **contraparte:** cliente si entra, proveedor si sale; nombre, apellido, CUIT, contacto;
  - **medio de pago:** efectivo, transferencia o cheque (con número, banco y fecha de cobro);
  - **estado:** cobrado o pagado, pendiente, anulado;
  - subtotal, descuento, total, entorno imputado opcional, observaciones.
- `caja_items`: concepto, producto opcional, cantidad, precio, subtotal. `caja_adjuntos`: fotos y PDF de comprobantes, en un bucket privado.
- **Anular** (no se borra): pasa a estado `anulado`.
- **Rendición** (`/cooperadora/rendicion`): documento imprimible del período, con ingresos, egresos y saldo. **Comprobante** imprimible por movimiento (`/comprobante/[id]`).
- **DEUDA:** las salidas con precio a la cooperadora o al kiosco no generan solas el ingreso en caja (solo un flujo viejo lo hacía). Hay que decidir si la venta de un entorno impacta la caja automáticamente y, si es así, hacer que editar o borrar la salida lo revierta.

### 12.3 Finanzas (`/finanzas`)
`cuentas` (nombre, tipo) y `movimientos_financieros` (cuenta, tipo ingreso o egreso, monto, fecha, concepto, comprobante, entorno). Muestra el balance mensual (ingresos, egresos, saldo) y la lista. Está separado de la caja de la cooperadora (decisión tomada; no unificar sin consultar).

### 12.4 Comedor (`/comedor`)
- Menú semanal: una **plantilla** por día de la semana y tipo de comida (`menu_plantilla`) más el menú real por fecha (`menu_comedor`). Se ve como grilla de la semana y se edita por celda.
- **Comensales del día** (se calcula, no se carga):
  - **mediodía** = estudiantes presentes hoy;
  - **noche** = estudiantes **residentes** presentes;
  - los cursos que todavía no tomaron lista se cuentan completos y el número se marca como "estimado hasta completar las listas".
- Las salidas de producción al comedor (leche, huevos, pollo) son siempre sin cargo.

### 12.5 Flota (`/vehiculos`, pestaña `/combustibles`)
- **Vehículos** (`vehiculos`): nombre, tipo (auto, utilitario, combi, tractor, máquina), marca, modelo, patente, año, combustible, activo.
  - Lista en tarjetas: VTV y seguro con su estado (vigente, vence en N días, vencida), último service y litros del año.
  - Números: activos, vencidos, por vencer (≤ 30 días) y litros de combustible del año.
  - Banner "Vencimientos a atender".
- **Ficha** (`/vehiculos/[id]`): historial de `vehiculo_registros` (tipo vtv, mantenimiento, seguro u otro; fecha en que se hizo, vencimiento, descripción, resultado, km, costo, taller) y **documentos** (`vehiculo_documentos`: seguro, cédula verde o azul, título, VTV, carnet del chofer con titular y vencimiento). Los archivos se suben directo desde el navegador a un bucket privado (`<escuela>/<vehiculo>/<marca de tiempo>-archivo`); el servidor solo valida la ruta y guarda la fila.
- **Combustibles** (`combustible_cargas`):
  - filtros: período (este mes, este año, año anterior o un rango);
  - números: gasoil, nafta, gasto y cantidad de cargas;
  - **consumo por destino** (agrupado por destino normalizado, con barra gasoil/nafta, tocás y filtra), consumo por mes y listado;
  - exportación a Excel (detalle e informe).

### 12.6 Control de plagas (`/plagas`, fuera del menú)
- Trampas de cebo con **QR** imprimible (código T-001 autogenerado, lugar, coordenadas en el mapa, veneno, cantidad inicial, activa o inactiva).
- Inspecciones (si comió veneno: sí, no o parcial; cantidad consumida y repuesta), cuevas (estado y fecha de cambio) y hallazgos (roedores muertos o vivos, con cantidad).
- Mapa satelital con pines y un tablero de consumo por mes.
- Rol `operador_plagas` encerrado en el módulo. La escuela pidió sacarlo del menú; se conserva el código.

### 12.7 Reportes (`/reportes`)
Producción acumulada por entorno, salidas (registros, cantidad, monto facturado por producto y destino) y movimientos financieros. Para dirección, inspección y secretaría.

### 12.8 Legado (fuera del menú, no copiar tal cual)
- `/ventas`: punto de venta viejo del kiosco (`ventas`, `venta_items`); solo tiene 11 ventas de prueba de junio de 2026. Prevé factura ARCA (CAE) a futuro. Las ventas reales viven en `distribuciones`.
- `/movimientos`: el modelo viejo de movimientos de stock (`movimientos` con un trigger que actualizaba `stock`). Solo tiene 7 filas de prueba.
- `/lotes` (trazabilidad, 0 filas), `/stock` global, `/recursos` global y `/alimento` global: su contenido ahora vive dentro de cada entorno.

---

## 13. Estudiantes

### 13.1 Alumno (`alumnos`)
- **Datos:** nombre, apellido, DNI, nacimiento, legajo, libro y matrícula, teléfono, email, dirección, foto, tutor (nombre, vínculo, teléfono, email), transporte, beca, observaciones.
- **`estado`:** activo, **pase** (se fue a otra escuela), abandono, egresado. Las bajas se ven **en rojo y tachadas** en la nómina y con un encabezado rojo en su ficha.
- **`residente`** (sí o no) y **`condicion_academica`**: regular o **recursante** (repite el año).
- **Inscripción por ciclo** (`inscripciones`): curso, condición, promedio, fechas, estado.
- **Eventos del legajo** (`alumnos_eventos`): fecha, tipo, título, descripción, responsable y referencia. Un alta durante el año se registra como **"Alta — Ingreso por pase"**; las bajas, las intervenciones y las actas también dejan su evento.
- **Documentos** (`documentos_alumno`): archivos en un bucket privado.
- **Alta de alumno:** datos más el tipo de ingreso, "inicial" o "durante el año (pase)".
- **Dar de baja:** elegir pase o abandono, con fecha. Sale de la lista activa y de la toma de lista.

### 13.2 Nómina (`/alumnos`)
- **4 números:**
  - **Matrícula:** inicial / actual / final.
    - Inicial = inscriptos − los que ingresaron durante el año (su primer movimiento del ciclo empieza con "Alta").
    - Actual = activos.
    - Final = la actual congelada después de la fecha de fin del ciclo.
    - Debajo: altas y bajas del año.
  - **Residencia:** residentes y no residentes.
  - **Comedor hoy:** mediodía y noche.
  - **Trayectorias:** semáforo rojo, amarillo y verde, cada color clickeable.
- **Filtros:** buscador; Segmented de residencia (todos, residentes, no residentes); curso; estado (activos, bajas, recursantes); riesgo (alto, medio, ok). Todo en la URL: `curso`, `res=si|no`, `estado`, `riesgo`.
- **Botón "Marcar residentes":** marca en bloque por curso con casillas.
- **Una tabla por curso:** estudiante (con enlace a la ficha), condición, % de asistencia, chip de trayectoria. Las bajas van en rojo y tachadas.

### 13.3 Ficha del alumno (`/alumnos/[id]`, `?tab=`)
- **Encabezado:** foto o iniciales, nombre, curso, chips de estado (residente, recursante, baja). Acciones: Boletín, Nueva acta, **Intervención institucional** (en rojo si el estudiante está en estado crítico).
- **Pestañas:**
  - **Resumen:** semáforo con sus factores (por ejemplo "3 desaprobadas", "24% faltas", "2 TED"), números (asistencia %, materias en riesgo, actas, intervenciones) y faltas por mes.
  - **Asistencia:** por mes, combinando lo tomado día a día con las inasistencias mensuales.
  - **Notas:** por materia (del año del curso, más las materias con registro), con 1er y 2do avance (TEA/TEP/TED), 1° y 2° cuatrimestre, estado, previas e intensificaciones. **Herramienta de corrección** (llave; solo dirección y secretaría) por materia:
    - cambiar o borrar cada nota de avance (botones TEA, TEP, TED y borrar);
    - editar o borrar cada nota numérica (campo vacío = borrar; rango 1 a 10);
    - **mover** todo lo cargado a otra materia (cuando una nota quedó cargada en la materia equivocada o en una homónima de otro año); mueve notas de avance, calificaciones, estado de materia e intensificaciones, y aborta si choca con un dato ya cargado en el destino;
    - **quitar** la materia del alumno (con confirmación).
  - **Actas:** las del alumno, con "Nueva acta".
  - **Intervenciones:** lista y alta (13.9).
  - **Datos:** formulario de edición.
  - **Documentos:** archivos subidos.
- **Boletín** (`/boletin/[id]`) imprimible, y boletín por curso (`/boletin/curso/[cursoId]`).

### 13.4 Asistencia
- **Tomar lista** (`/asistencia/lista`), pensada para el celular:
  - primero se ven los cursos, cada uno con su estado de hoy (tomada o pendiente);
  - al entrar a un curso: la lista de estudiantes activos (sin bajas) con tres botones grandes por estudiante, **P / A / J** (presente, ausente, justificado), y el botón **"Todos presentes"**;
  - en la compu se puede usar el teclado: P, A y J para marcar, flechas arriba y abajo para moverse;
  - un resumen fijo (presentes, ausentes, justificados) y el botón guardar;
  - fecha: hoy por defecto; se puede elegir un día pasado, **nunca futuro**.
  - Se guarda en `asistencia (curso, alumno, fecha, presente, justificado, observaciones)`.
- **Planilla mensual** (`/asistencia`): matriz de alumnos × días del mes, más la carga de **inasistencias mensuales** (`inasistencias_mensuales`: alumno, año, mes, faltas, días hábiles). Esta es la forma en que se cargó el histórico desde las planillas de papel.
- **% de asistencia** del alumno = combinación de ambas fuentes (días tomados más faltas mensuales sobre días hábiles).

### 13.5 Notas de avance (`/notas-avance`)
- Vista **Carga:** curso → materia → instancia (1er o 2do avance) → por estudiante, botones TEA, TEP y TED con observación opcional. Respeta la ventana de carga y el scoping del docente.
- Vista **Planilla** (solo roles no limitados): matriz de estudiantes × materias del curso con los valores.
- Se guarda en `notas_avance` con la clave única `(curso, materia, alumno, instancia)`.

### 13.6 Calificaciones (`/calificaciones`)
Curso → materia → período (cuatrimestre) → nota de 1 a 10 por estudiante (`calificaciones`, clave única `(curso, alumno, materia, periodo)`). Se ve el resumen por curso: promedio, desaprobadas y estudiantes con 5 o más materias desaprobadas. Respeta la ventana y el scoping.

### 13.7 Seguimiento (`/alertas`, `/recursantes`, `/intensificacion`)
- **Semáforo de trayectoria (REGLA del cálculo):**
  - Señales por estudiante:
    - desaprobadas: nota < 7;
    - recursadas;
    - pendientes o previas;
    - cantidad de TED;
    - cantidad de TEP;
    - % de faltas.
  - **Graves** = cuenta cuántas de estas se cumplen: tiene recursadas; tiene 3 o más desaprobadas; tiene algún TED; tiene 4 o más TEP.
  - **Crítico (rojo)** = faltas por encima del umbral (**20%** por defecto) **o** 2 o más señales graves.
  - **En observación (amarillo)** = 1 señal grave, o alguna desaprobada, o alguna pendiente, o faltas por encima de la mitad del umbral, o algún TEP.
  - **Sin alertas (verde)** = el resto.
- **Alertas:** el semáforo grande, filtros y filas de estudiante con sus factores y el botón **"Intervenir"** (abre la ficha en la pestaña Intervenciones con el formulario abierto). Incluye una nota "Cómo se calcula".
- **Recursantes:** los que recursan materias específicas y los que **repiten el año completo** (condición recursante).
- **Intensificación** (`intensificaciones`): materia y alumno, instancia (**diciembre, febrero o marzo**), año de origen, docente, fecha, resultado (pendiente, aprobada, desaprobada o ausente) y nota.

### 13.8 REEB (`/reeb`)
Casos institucionales por materia, docente o curso con alto porcentaje de desaprobación (`reeb_casos`: motivo, % de desaprobación, estado abierto, en seguimiento o cerrado) y su bitácora (`reeb_seguimientos`: reunión, acuerdo, observación, seguimiento).

### 13.9 Intervención institucional
- `intervenciones_alumno`:
  - fecha;
  - **motivo:** inasistencias críticas, rendimiento o materias desaprobadas, convivencia o conducta, salud, situación familiar o social, residencia, otro;
  - **participantes** (varios, elegidos de los usuarios del sistema agrupados por rol con buscador; se guardan como jsonb `[{user_id, nombre, rol}]`) y otros participantes en texto libre;
  - situación, acciones, acuerdos, fecha de seguimiento y acta vinculada opcional.
- Al guardar se crea también un evento en el legajo.
- **REGLA:** el buscador de participantes tiene que listar a **todos** los usuarios de la escuela (en el sistema actual hizo falta consultarlos con permisos de servicio, porque RLS solo devolvía el perfil propio).

### 13.10 Actas (`/actas`)
- `actas`: tipo, libro, folio, foja, número, fecha, hora de inicio y fin, lugar, participantes, docentes, alumnos, curso, materia, entorno, cuerpo, firmas y adjuntos.
- **Plantillas por tipo:** reunión con familia, accidente, convivencia, seguimiento pedagógico, reunión docente, observación institucional, general, felicitación.
- **Numeración sugerida:** siguiente libro, folio y número.
- Desde la ficha del alumno, el acta viene **precargada** con alumno, curso y docente (`/actas/nueva?alumnoId=&tipo=`). Se imprime.

---

## 14. Proyectos

- **Pasantías** (`grupos_pasantia`: nombre, entorno, semana de inicio y fin; `grupo_alumnos`): rotación de grupos de estudiantes por los entornos. También existe `rotaciones_grupo` (grupo, entorno y fechas).
- **Actividades** (`actividades`): título, descripción, fecha o rango, tipo, entorno, materia. Calendario con filtros por tipo.
- **Integraciones curriculares** (`integraciones_curriculares` + materias + alumnos): proyectos que cruzan materias con un entorno.

---

## 15. Configuración (`/configuracion`)

Subpáginas:
- **Usuarios:** sección 4.
- **Permisos:** sección 5.
- **Asignaciones:** docentes, horarios y grupos (sección 8).
- **Ciclos:** crear, activar y fechas. Al crear un ciclo se generan los 2 cuatrimestres.
- **Cursos:** año, división, turno.
- **Materias:** nombre, años, campo, diseño, global o componente.
- **Clientes:** los compradores externos de las salidas.
- **Cuentas:** las de finanzas.
- **Ventanas de carga:** sección 8.
- Datos de la escuela, incluida su ubicación para los mapas.

---

## 16. Inicio según el rol (`/dashboard`)

- **Tablero completo**, solo para directora, director provincial, inspector y jefe de área:
  - encabezado "Buen día, {nombre}" con la fecha y el ciclo, y los botones "Ventas del mes" y "Ver entornos";
  - **"Para atender hoy":** una lista priorizada (como máximo 5, con "ver los restantes"). Cada ítem lleva un ícono teñido por severidad (riesgo, atención, info), título, dónde, una métrica y un enlace. Fuentes:
    - entornos de carga diaria sin registrar hace más de 3 días;
    - estudiantes en riesgo alto;
    - carga de notas pendiente en las instancias abiertas, por docente;
    - stock bajo.
    - Las tareas de cada entorno **no** van acá: viven en su entorno.
    - Si no hay nada pendiente, muestra "Todo al día".
  - **4 números:** leche del mes, huevos del mes (los dos con el % contra el mes anterior), **vendido en el mes** (desde las salidas) y estudiantes activos (con el promedio institucional);
  - **tabla de entornos** (último registro, indicador, estado) y **bloque de estudiantes** (barra del semáforo con los conteos clickeables y el promedio por curso del cuatrimestre con más notas, en rojo si está por debajo de 7);
  - gráficos de **leche por día y huevos por día** (últimos 30 días, columnas con tooltip);
  - "Detalle por área" (solo en la compu): carga de notas por docente, ventanas abiertas, producción, etc.
- **Inicio por rol**, para el resto de los roles. No muestra plata de la cooperadora ni producción total.
  - Saludo, fecha y rol.
  - Para preceptora, secretaría y EOE, un bloque "Hoy" con:
    - listas tomadas hoy (por ejemplo 7/12), con el botón "Tomar lista";
    - comensales de mediodía y de noche;
    - matrícula actual (de la inicial, con la cantidad de residentes);
    - para preceptora y EOE: "Necesitan intervención", que lleva a Seguimiento; para secretaría: bajas del año.
  - **Accesos:** las tarjetas de los módulos que ese rol tiene habilitados en la matriz de permisos, agrupadas como el menú. Si se le habilita o se le saca un módulo al rol, su Inicio cambia solo.

---

## 17. Importaciones de datos (cómo entra el papel)

- La escuela entrega planillas en **Excel o JSON**. El sistema actual tiene scripts de una sola vez que se corren primero en modo prueba (por defecto, sin escribir) y después con `--run` para escribir. Usan el acceso de servicio y son idempotentes: pisan por clave natural.
- **Notas de avance** desde Excel por curso:
  - los encabezados se mapean a materias; si el nombre es homónimo, se elige la del año del curso;
  - los alumnos se cruzan por nombre con tolerancia a errores de tipeo (comparación aproximada), con respaldo entre cursos;
  - se informan los no encontrados (por ejemplo, un estudiante que figura en otro curso en la planilla).
- **Inasistencias mensuales** desde Excel: una hoja por curso, con la fila "DÍAS HÁBILES" y las faltas por mes.
- **Producción histórica** (tambo, postura, parrilleros) desde JSON transcripto de las fotos de las planillas. **REGLA de validación:** se compara contra la columna de totales en pesos de la planilla y contra los totales del pie. Cuando no cierra, se corrige la lectura y no se ajusta el dato.
- **Docentes** desde Excel o CSV (sección 4.3).
- Cuando se reconstruya el sistema, estas importaciones conviene que sean pantallas de "Importar" con vista previa y confirmación.

---

## 18. Reglas transversales y detalles de implementación

- **Paginación:** toda consulta que pueda superar 1000 filas se pagina.
- **Validación en el servidor:** fecha no futura, cantidades ≥ 0, notas de 1 a 10, permisos (sección 5) y que el registro pertenezca a la escuela.
- **Escritura silenciosa:** cuando una actualización no afecta filas (RLS), el sistema lo detecta y avisa "No se pudo guardar (permisos)", en lugar de fingir que guardó.
- **Formato de los números:** `es-AR`: miles con punto, decimales con coma, moneda `$ 2.907.200` sin decimales. Las fechas cortas como `30/10` y las largas como "viernes 30 de octubre".
- **Tiempo relativo:** "hoy", "ayer", "hace N días".
- **Confirmaciones:** borrar, revocar y quitar materia siempre piden confirmación. Los avisos de datos raros (saldo negativo, entregado mayor que producido) **no bloquean**.
- **Mensajes cortos** (toasts) de éxito y error, con texto en lenguaje simple.
- **Archivos:** buckets privados por escuela; subida directa desde el navegador cuando el archivo puede pesar más de 1 MB.
- **Auditoría:** `registrado_por` o `creada_por` en los registros clave; `actualizado_por` en los cambios de rol.

---

## 19. Estado real, tablas legadas y deuda conocida

**Tablas en uso:** todas las de entornos (tambo, postura, parrillero, porcinos, agrícola, huerta, industria), `distribuciones`, `clientes`, `productos`, `stock` (inconsistente), `caja_*`, `combustible_cargas`, `vehiculo_*`, y en lo académico `alumnos`, `inscripciones`, `asistencia`, `inasistencias_mensuales`, `notas_avance`, `calificaciones`, `alumnos_materias_estado`, `intensificaciones`, `intervenciones_alumno`, `actas`, `alumnos_eventos`, `asignacion_docentes`, `horarios`, `grupos`, `grupo_integrantes`, `ventanas_carga`, `rol_permisos`, `user_roles`, `usuario_entornos`, `tareas_programadas`, `canjes` (0 filas, pero el módulo está activo).

**Legadas o duplicadas (no replicar, migrar o eliminar):**
- `movimientos` y su trigger sobre `stock` (7 filas de prueba): el modelo viejo, reemplazado por las salidas.
- `ventas` / `venta_items` (POS viejo).
- `lotes` (trazabilidad, sin uso).
- `asignaciones_docente`, `docente_materia` y `materia_docentes`: duplican `asignacion_docentes`.
- `alumnos_grupos` (viejo) frente a `grupo_integrantes` (actual); `grupo_alumnos` es de **pasantías**, no confundir.
- `porcinos_faenas_animales`, `porcinos_industria`, `instalaciones`: poco o nulo uso.
- En `porcinos_reproduccion` hay columnas duplicadas (`fecha_parto` y `fecha_parto_real`, `nacidos_vivos` y `cantidad_nacidos_vivos`, `destetados` y `cantidad_destetados`, `padrillo_id` y `padre_id`): unificar.
- `entorno_tipo = 'avicola'` (legado, partido en postura y parrillero).

**Deuda funcional:**
1. Stock inconsistente (9.2): recalcular y definir qué productos llevan stock.
2. Las ventas de los entornos no impactan la caja de la cooperadora (12.2).
3. El enum de categorías porcinas está incompleto (11.4).
4. Faltan pasar al molde de pantalla nuevo: la Nómina en detalle, Seguimiento, Notas, Cooperadora, Configuración, el Inicio por rol y el hub de Cargar del celular con tarjetas blancas.
5. Varias pestañas viejas de los entornos (las de detalle de porcinos, parrilleros, agricultura) conviven con las vistas nuevas ("Chiquero", "Galpón", "Campo"). La meta es que cada entorno tenga una vista principal "¿Qué pasó?" con deshacer, y que el resto sea consulta.
6. Hay alumnos marcados como residentes en cantidad insuficiente: cargar la residencia real.
7. Nadie tiene todavía el rol EOE asignado.

**Volúmenes de referencia (ciclo 2026, al 31/10):**
- unas 2.300 notas de avance por instancia;
- unas 1.400 filas de inasistencias mensuales;
- 634 salidas;
- 6.000 L de leche cargados;
- 19.000 huevos;
- 4 lotes de parrilleros;
- 40 porcinos;
- 21 vacas;
- 11 lotes agrícolas;
- 5 vehículos;
- 181 estudiantes activos (8 pases en el año).

---

## 20. Criterios de aceptación (cómo saber que está bien)

1. Un auxiliar de campo, desde el celular, carga el ordeñe de ayer con 3 destinos en menos de 30 segundos, sin teclado salvo los números, y lo corrige desde "Lo cargado".
2. El saldo de huevos al cargar un día viejo muestra el que había ese día.
3. Ventas y salidas suma exactamente lo mismo que precio × cantidad de las salidas con precio del período, y el comedor nunca aparece como venta.
4. Un docente solo ve sus cursos y materias, y no puede cargar una instancia cerrada; la directora sí.
5. Un usuario revocado ve el aviso, no una pantalla blanca.
6. El semáforo de un alumno coincide con la regla de 13.7, y desde su ficha se registra una intervención con varios participantes del sistema.
7. Borrar una faena de parrilleros revierte los kg de stock, las salidas y reabre el lote si quedan aves.
8. Toda pantalla de consulta respeta el molde (2.4) y en un celular de 390 px no tiene desplazamiento horizontal, salvo en las planillas densas.
9. Matrícula inicial, actual y final coinciden con la definición de 13.2.
10. Ninguna fecha se corre un día, ni en el servidor ni en el navegador.

---

## Apéndice A — Esquema real de la base de datos

Formato: `tabla: columna:tipo` (`?` = puede ser nula, `→tabla` = clave foránea). Todas las tablas tienen RLS por `escuela_id` (las de alumnos, entornos y caja, vía `user_roles` del usuario). Los enums se muestran como `enum(a|b|c)`.

```text
actas: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, tipo:text, libro:text?, folio:text?, foja:text?, numero:text?, fecha:date, hora_inicio:time?, hora_fin:time?, lugar:text?, participantes_texto:text?, docentes_ids:uuid[]?, alumnos_ids:uuid[]?, curso_id:uuid?→cursos, materia_id:uuid?→materias, entorno_id:uuid?→entornos, cuerpo_texto:text?, firmas_json:jsonb?, adjuntos_urls:jsonb?, creada_por:uuid?→profiles, created_at:timestamptz
actividades: id:uuid, escuela_id:uuid?→escuelas, entorno_id:uuid?→entornos, titulo:text, descripcion:text?, fecha:date, fecha_fin:date?, tipo:text?, ciclo_lectivo_id:uuid?→ciclos_lectivos, creado_por:uuid?→profiles, created_at:timestamptz?, materia_id:uuid?→materias
agricola_campanas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, lote_id:uuid?→agricola_lotes, especie:text, variedad:text?, fecha_siembra:date?, fecha_cosecha_estimada:date?, fecha_cierre:date?, superficie_sembrada_ha:numeric?, densidad_siembra:text?, estado:text, observaciones:text?, created_at:timestamptz
agricola_cosechas: id:uuid, escuela_id:uuid→escuelas, campana_id:uuid→agricola_campanas, fecha:date, kg_cosechados:numeric, humedad_pct:numeric?, destino:text?, precio_ton:numeric?, observaciones:text?, created_at:timestamptz
agricola_labores: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, lote_id:uuid?→agricola_lotes, campana_id:uuid?→agricola_campanas, tipo:text, fecha:date, descripcion:text, insumo:text?, cantidad_insumo:text?, unidad_insumo:text?, maquinaria:text?, observaciones:text?, created_at:timestamptz
agricola_lotes: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, nombre:text, superficie_ha:numeric?, tipo_suelo:text?, descripcion:text?, created_at:timestamptz, geojson:jsonb?
alumnos: id:uuid, escuela_id:uuid?→escuelas, nombre:text, apellido:text, dni:text?, fecha_nacimiento:date?, legajo:text?, activo:boolean?, created_at:timestamptz?, tutor_nombre:text?, tutor_vinculo:text?, tutor_telefono:text?, tutor_email:text?, observaciones:text?, estado:text, foto_url:text?, telefono:text?, email:text?, direccion:text?, residente:boolean?, transporte_tipo:text?, beca_tipo:text?, libro:text?, matricula:text?, condicion_academica:text?
alumnos_eventos: id:uuid, escuela_id:uuid→escuelas, alumno_id:uuid→alumnos, fecha:date, tipo:text, titulo:text, descripcion:text?, responsable_id:uuid?→profiles, referencia_tipo:text?, referencia_id:uuid?, adjuntos_urls:jsonb?, created_at:timestamptz
alumnos_grupos: alumno_id:uuid→alumnos, grupo_id:uuid→grupos
alumnos_materias_estado: id:uuid, escuela_id:uuid→escuelas, alumno_id:uuid→alumnos, materia_id:uuid→materias, ciclo_lectivo_id:uuid?→ciclos_lectivos, estado:text, nota_final:numeric?, fecha_aprobacion:date?, observaciones:text?, registrado_por:uuid?→profiles, created_at:timestamptz, updated_at:timestamptz
apicola_colmenas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, codigo:text, tipo:text, ubicacion:text?, activa:boolean, fecha_instalacion:date?, observaciones:text?, created_at:timestamptz
apicola_cosechas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, colmena_id:uuid?→apicola_colmenas, fecha:date, kg_cosechados:numeric, tipo_miel:text?, destino:text?, precio_kg:numeric?, observaciones:text?, created_at:timestamptz
apicola_revisiones: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, colmena_id:uuid→apicola_colmenas, fecha:date, estado_reina:text?, cuadros_cria:integer?, cuadros_miel:integer?, nivel_varroa:text?, comportamiento:text?, observaciones:text?, created_at:timestamptz
apicola_sanidad: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, colmena_id:uuid?→apicola_colmenas, fecha:date, tipo:text, producto:text?, dosis:text?, observaciones:text?, created_at:timestamptz
asignacion_docentes: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, materia_id:uuid→materias, docente_id:uuid→profiles, created_at:timestamptz?, grupo_id:uuid?→grupos
asignaciones_docente: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, materia_id:uuid→materias, docente_id:uuid, created_at:timestamptz?
asistencia: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, alumno_id:uuid→alumnos, fecha:date, presente:boolean, justificado:boolean, observaciones:text?, created_at:timestamptz?
caja_adjuntos: id:uuid, escuela_id:uuid→escuelas, movimiento_id:uuid→caja_movimientos, storage_path:text, nombre_archivo:text, content_type:text?, created_at:timestamptz
caja_items: id:uuid, movimiento_id:uuid→caja_movimientos, producto_id:uuid?→productos, concepto:text, cantidad:numeric, precio_unitario:numeric, subtotal:numeric, created_at:timestamptz
caja_movimientos: id:uuid, escuela_id:uuid→escuelas, tipo:text, fecha:date, comprobante_clase:text?, comprobante_numero:text?, contraparte_tipo:text?, contraparte_nombre:text?, contraparte_apellido:text?, contraparte_cuit:text?, contraparte_contacto:text?, medio_pago:text, estado:text, subtotal:numeric, descuento:numeric?, total:numeric, entorno_id:uuid?→entornos, observaciones:text?, registrado_por:uuid?, created_at:timestamptz, venta_id:uuid?→ventas, cheque_numero:text?, cheque_banco:text?, cheque_fecha_cobro:date?
calificaciones: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, alumno_id:uuid→alumnos, materia_id:uuid→materias, periodo_id:uuid→periodos_evaluacion, nota:numeric?, observaciones:text?, created_at:timestamptz?, updated_at:timestamptz?
canjes: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, entorno_origen_id:uuid?→entornos, entorno_destino_id:uuid?→entornos, proveedor:text?, grano:text, grano_producto_id:uuid?→productos, grano_cantidad:numeric, grano_unidad:text, grano_valor_unit_usd:numeric?, grano_valor_unit_ars:numeric?, tasa_conversion:numeric, alimento_tipo:text, alimento_producto_id:uuid?→productos, alimento_cantidad:numeric, alimento_unidad:text, observaciones:text?, created_at:timestamptz?
categorias_producto: id:uuid, escuela_id:uuid?→escuelas, nombre:text, entorno_tipo:enum(agricultura|porcinos|tambo|avicola|apicola|huerta|avicola_parrillero|avicola_postura|industria)?, created_at:timestamptz?
ciclos_lectivos: id:uuid, escuela_id:uuid?→escuelas, anio:integer, activo:boolean?, fecha_inicio:date?, fecha_fin:date?, created_at:timestamptz?
clientes: id:uuid, escuela_id:uuid→escuelas, nombre:text, tipo:text, entorno_ref_id:uuid?→entornos, activo:boolean, observaciones:text?, created_at:timestamptz
combustible_cargas: id:uuid, escuela_id:uuid→escuelas, fecha:date, tipo:text, destino:text, vehiculo_id:uuid?→vehiculos, litros:numeric, precio_litro:numeric?, responsable:text?, observaciones:text?, created_at:timestamptz?
cuentas: id:uuid, escuela_id:uuid?→escuelas, nombre:text, tipo:text, created_at:timestamptz?
cursos: id:uuid, escuela_id:uuid?→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, anio_cursada:integer, division:text, turno:text?, created_at:timestamptz?
distribuciones: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, cliente_id:uuid?→clientes, fecha:date, producto:text, cantidad:numeric, unidad:text, precio_unitario:numeric?, es_descarte:boolean, observaciones:text?, created_at:timestamptz, es_comedor:boolean, destino_especial:text?, es_stock:boolean, entorno_destino_id:uuid?→entornos
docente_materia: id:uuid, user_id:uuid?→profiles, materia_id:uuid?→materias, curso_id:uuid?→cursos, created_at:timestamptz?
documentos_alumno: id:uuid, escuela_id:uuid→escuelas, alumno_id:uuid→alumnos, tipo:text, nombre_archivo:text, storage_path:text, created_at:timestamptz?
ef_diagnostico: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, diagnostico:text?, fundamentacion:text?, updated_at:timestamptz?
ef_operaciones: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, tipo:text, categoria:text, articulo:text, cantidad:numeric?, unidad:text?, costo_unitario:numeric?, total:numeric?, observacion:text?, created_at:timestamptz?
ef_planificacion: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, modulo:text?, turno:text?, curso_id:uuid?→cursos, materia_id:uuid?→materias, contenidos:text?, maestro_id:uuid?→profiles, actividad:text, materiales_solicitados:text?, ejecutada:boolean?, observaciones:text?, created_at:timestamptz?
entorno_config: id:uuid, entorno_id:uuid?→entornos, config:jsonb
entorno_responsables: id:uuid, entorno_id:uuid?→entornos, user_id:uuid?→profiles, rol:enum(director_provincial|inspector|directora|jefe_area|maestro_seccion|docente|preceptora|administrativo|presidente_cooperadora|preceptor|equipo_orientacion|auxiliar_campo|operador_plagas), created_at:timestamptz?
entornos: id:uuid, escuela_id:uuid?→escuelas, tipo:enum(agricultura|porcinos|tambo|avicola|apicola|huerta|avicola_parrillero|avicola_postura|industria), nombre:text, descripcion:text?, hectareas:numeric?, activo:boolean?, created_at:timestamptz?
escuelas: id:uuid, organizacion_id:uuid?→organizaciones, nombre:text, cue:text?, localidad:text?, direccion:text?, telefono:text?, email:text?, activa:boolean?, created_at:timestamptz?, director:text?, lat:numeric?, lng:numeric?
grupo_alumnos: id:uuid, grupo_pasantia_id:uuid?→grupos_pasantia, alumno_id:uuid?→alumnos, created_at:timestamptz?
grupo_integrantes: id:uuid, escuela_id:uuid→escuelas, grupo_id:uuid→grupos, alumno_id:uuid→alumnos, created_at:timestamptz?
grupos: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, nombre:text, created_at:timestamptz?, materia_id:uuid?→materias
grupos_pasantia: id:uuid, escuela_id:uuid?→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, nombre:text, entorno_id:uuid?→entornos, semana_inicio:integer?, semana_fin:integer?, created_at:timestamptz?
horarios: id:uuid, escuela_id:uuid→escuelas, asignacion_id:uuid→asignacion_docentes, dia_semana:smallint, hora_inicio:time, hora_fin:time, aula:text?, created_at:timestamptz?
huerta_canteros: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, nombre:text, tipo:text, superficie_m2:numeric?, estado:text, descripcion:text?, created_at:timestamptz
huerta_cosechas: id:uuid, escuela_id:uuid→escuelas, cultivo_id:uuid→huerta_cultivos, fecha:date, kg_cosechados:numeric, calidad:text?, destino:text?, precio_kg:numeric?, observaciones:text?, created_at:timestamptz
huerta_cultivos: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, cantero_id:uuid?→huerta_canteros, especie:text, variedad:text?, fecha_siembra:date?, fecha_trasplante:date?, fecha_cosecha_estimada:date?, cantidad_plantas:integer?, origen_semilla:text?, estado:text, fecha_cierre:date?, observaciones:text?, created_at:timestamptz
huerta_labores: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, cantero_id:uuid?→huerta_canteros, cultivo_id:uuid?→huerta_cultivos, tipo:text, fecha:date, descripcion:text, insumo:text?, cantidad_insumo:text?, observaciones:text?, created_at:timestamptz
inasistencias_mensuales: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid?→ciclos_lectivos, curso_id:uuid?→cursos, alumno_id:uuid→alumnos, anio:integer, mes:integer, faltas:numeric, dias_habiles:integer?, observaciones:text?, created_at:timestamptz?
industria_elaboracion_insumos: id:uuid, escuela_id:uuid→escuelas, elaboracion_id:uuid→industria_elaboraciones, insumo_nombre:text, producto_id:uuid?→productos, cantidad:numeric, unidad:text, costo:numeric?
industria_elaboraciones: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, receta_id:uuid?→industria_recetas, fecha:date, producto_resultante:text, unidad:text, cantidad_producida:numeric, costo_total:numeric?, observaciones:text?, registrado_por:uuid?, created_at:timestamptz
industria_receta_insumos: id:uuid, escuela_id:uuid→escuelas, receta_id:uuid→industria_recetas, insumo_nombre:text, producto_id:uuid?→productos, cantidad:numeric, unidad:text
industria_recetas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, nombre:text, producto_resultante:text, unidad_resultante:text, rinde:numeric, observaciones:text?, activa:boolean, created_at:timestamptz
inscripciones: id:uuid, alumno_id:uuid?→alumnos, curso_id:uuid?→cursos, ciclo_lectivo_id:uuid?→ciclos_lectivos, created_at:timestamptz?, condicion:text?, promedio:numeric?, fecha_inicio:date?, fecha_fin:date?, estado:text?
instalaciones: id:uuid, escuela_id:uuid?→escuelas, entorno_id:uuid?→entornos, nombre:text, tipo:text?, superficie:numeric?, estado:text?, descripcion:text?, created_at:timestamptz?
integracion_alumnos: id:uuid, integracion_id:uuid?→integraciones_curriculares, alumno_id:uuid?→alumnos, created_at:timestamptz?
integracion_materias: id:uuid, integracion_id:uuid?→integraciones_curriculares, materia_id:uuid?→materias, created_at:timestamptz?
integraciones_curriculares: id:uuid, escuela_id:uuid?→escuelas, titulo:text, descripcion:text?, entorno_id:uuid?→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha_inicio:date?, fecha_fin:date?, creado_por:uuid?→profiles, created_at:timestamptz?
intensificaciones: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, alumno_id:uuid→alumnos, materia_id:uuid→materias, curso_id:uuid?→cursos, instancia:text, anio_origen:integer?, docente_id:uuid?→profiles, fecha:date?, resultado:text, nota:numeric?, observaciones:text?, registrado_por:uuid?→profiles, updated_at:timestamptz?, created_at:timestamptz?
intervenciones_alumno: id:uuid, escuela_id:uuid→escuelas, alumno_id:uuid→alumnos, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, motivo:text, situacion:text?, acciones:text?, acuerdos:text?, seguimiento_fecha:date?, participantes:jsonb, otros_participantes:text?, acta_id:uuid?→actas, registrado_por:uuid?, created_at:timestamptz?, updated_at:timestamptz?
lotes: id:uuid, escuela_id:uuid?→escuelas, entorno_id:uuid?→entornos, codigo:text, producto_id:uuid?→productos, descripcion:text?, fecha_inicio:date?, fecha_fin:date?, activo:boolean?, created_at:timestamptz?
materia_docentes: id:uuid, escuela_id:uuid→escuelas, materia_id:uuid→materias, user_id:uuid→profiles, ciclo_lectivo_id:uuid?→ciclos_lectivos, created_at:timestamptz?
materias: id:uuid, escuela_id:uuid?→escuelas, nombre:text, codigo:text?, anio:integer?, created_at:timestamptz?, campo:text?, anios:smallint[]?, es_global:boolean, materia_padre_id:uuid?→materias, diseno:text?
menu_comedor: id:uuid, escuela_id:uuid→escuelas, fecha:date, tipo:text, descripcion:text, observaciones:text?, created_at:timestamptz?
menu_plantilla: id:uuid, escuela_id:uuid→escuelas, dia_semana:smallint, tipo:text, descripcion:text, observaciones:text?, created_at:timestamptz?
movimientos: id:uuid, escuela_id:uuid?→escuelas, tipo:enum(produccion|traslado|consumo|venta|ingreso_externo), producto_id:uuid?→productos, lote_id:uuid?→lotes, entorno_origen:uuid?→entornos, entorno_destino:uuid?→entornos, cantidad:numeric, unidad_medida:enum(kg|litros|unidades|cajones|bolsas|docenas|metros|horas|jornales), fecha:date, observaciones:text?, alumno_id:uuid?→alumnos, registrado_por:uuid?→profiles, created_at:timestamptz?, destino_especial:text?, precio_unitario:numeric?, recurso_id:uuid?→recursos
movimientos_financieros: id:uuid, escuela_id:uuid?→escuelas, cuenta_id:uuid?→cuentas, tipo:text, monto:numeric, fecha:date, concepto:text, comprobante:text?, entorno_id:uuid?→entornos, registrado_por:uuid?→profiles, created_at:timestamptz?
notas_avance: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, curso_id:uuid→cursos, materia_id:uuid→materias, alumno_id:uuid→alumnos, instancia:text, valoracion:text?, observaciones:text?, registrado_por:uuid?→profiles, updated_at:timestamptz?, created_at:timestamptz?
organizaciones: id:uuid, nombre:text, provincia:text, distrito:text?, created_at:timestamptz?
parrillero_alimentacion: id:uuid, escuela_id:uuid→escuelas, lote_id:uuid?→parrillero_lotes, fecha:date, tipo_alimento:text?, kg_alimento:numeric, costo_total:numeric?, observaciones:text?, created_at:timestamptz, entorno_id:uuid?→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos
parrillero_faenas: id:uuid, escuela_id:uuid→escuelas, lote_id:uuid→parrillero_lotes, fecha_faena:date, cantidad_faenados:integer, peso_vivo_total_kg:numeric?, peso_canal_total_kg:numeric?, destino:text?, precio_kg:numeric?, observaciones:text?, created_at:timestamptz
parrillero_galpones: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, nombre:text, capacidad:integer?, estado:text, observaciones:text?, created_at:timestamptz
parrillero_lotes: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, galpon_id:uuid?→parrillero_galpones, nombre:text, raza:text?, proveedor:text?, fecha_ingreso:date, cantidad_inicial:integer, peso_ingreso_gr:numeric?, estado:text, fecha_cierre:date?, observaciones:text?, created_at:timestamptz, costo_pollos_bb:numeric?, costo_sanitarios:numeric?, costo_operario:numeric?, costo_transporte:numeric?, costo_otros:numeric?
parrillero_mortalidad: id:uuid, escuela_id:uuid→escuelas, lote_id:uuid→parrillero_lotes, fecha:date, cantidad:integer, causa:text?, observaciones:text?, created_at:timestamptz
parrillero_pesadas: id:uuid, escuela_id:uuid→escuelas, lote_id:uuid→parrillero_lotes, fecha:date, cantidad_pesadas:integer, peso_promedio_gr:numeric, observaciones:text?, created_at:timestamptz
parrillero_sanidad: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, lote_id:uuid?→parrillero_lotes, tipo:text, fecha:date, descripcion:text, producto:text?, dosis:text?, observaciones:text?, created_at:timestamptz
periodos_evaluacion: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, nombre:text, numero:integer, fecha_inicio:date?, fecha_fin:date?, created_at:timestamptz?
plagas_cuevas: id:uuid, escuela_id:uuid→escuelas, lat:numeric?, lng:numeric?, descripcion:text?, fecha_deteccion:date, estado:text, fecha_cambio_estado:date?, registrado_por:uuid?, created_at:timestamptz
plagas_hallazgos: id:uuid, escuela_id:uuid→escuelas, lat:numeric?, lng:numeric?, fecha:date, cantidad:integer, tipo:text, observaciones:text?, registrado_por:uuid?, created_at:timestamptz
plagas_inspecciones: id:uuid, escuela_id:uuid→escuelas, trampa_id:uuid→plagas_trampas, fecha:date, comio_veneno:text, cantidad_consumida:numeric, cantidad_repuesta:numeric, tipo_veneno_repuesto:text?, observaciones:text?, registrado_por:uuid?, created_at:timestamptz
plagas_trampas: id:uuid, escuela_id:uuid→escuelas, codigo:text, descripcion_lugar:text?, lat:numeric?, lng:numeric?, fecha_colocacion:date, tipo_veneno:text?, cantidad_inicial:numeric, estado:text, registrado_por:uuid?, created_at:timestamptz
porcinos_alimentacion: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, piquete_id:uuid?→porcinos_piquetes, fecha:date, tipo_alimento:text, kg:numeric, observaciones:text?, registrado_por:uuid?→profiles, cantidad_kg:numeric?, costo_unitario:numeric?, ciclo_lectivo_id:uuid?
porcinos_animales: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, caravana:text, nombre:text?, categoria:enum(madre|padrillo|cachorra_recria|lechon|capone|capona|padre|capón|reposicion|recria|engorde), raza:text?, sexo:text?, fecha_nacimiento:date?, peso_nacimiento:numeric?, madre_id:uuid?→porcinos_animales, piquete_id:uuid?→porcinos_piquetes, estado:enum(activo|gestante|lactante|vendido|faenado|baja)?, observaciones:text?, created_at:timestamptz?, fecha_ingreso:date?, activo:boolean, motivo_baja:text?, fecha_baja:date?, padre_id:uuid?→porcinos_animales, parto_id:uuid?→porcinos_reproduccion
porcinos_faenas: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, fecha:date, destino:text, observaciones:text?, created_at:timestamptz?, ciclo_lectivo_id:uuid?→ciclos_lectivos, animal_id:uuid?→porcinos_animales, peso_vivo_kg:numeric?, peso_canal_kg:numeric?, precio_kg:numeric?, monto_total:numeric?
porcinos_faenas_animales: id:uuid, faena_id:uuid?→porcinos_faenas, animal_id:uuid?→porcinos_animales, peso_vivo:numeric?, peso_gancho:numeric?, observaciones:text?
porcinos_industria: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, faena_id:uuid?→porcinos_faenas, fecha:date, tipo:text, kg_producidos:numeric?, unidades:integer?, destino:text?, precio_unitario:numeric?, observaciones:text?
porcinos_pesadas: id:uuid, animal_id:uuid?→porcinos_animales, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, fecha:date, peso_kg:numeric, observaciones:text?, registrado_por:uuid?→profiles
porcinos_piquetes: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, nombre:text, tipo:text?, capacidad:integer?, activo:boolean?, created_at:timestamptz?, descripcion:text?
porcinos_reproduccion: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, madre_id:uuid→porcinos_animales, padrillo_id:uuid?→porcinos_animales, tipo_servicio:text?, fecha_servicio:date?, fecha_probable_parto:date?, fecha_diagnostico:date?, resultado_diagnostico:text?, fecha_parto:date?, nacidos_vivos:integer?, nacidos_muertos:integer?, peso_promedio_nacimiento:numeric?, piquete_parto_id:uuid?→porcinos_piquetes, fecha_destete:date?, destetados:integer?, peso_promedio_destete:numeric?, observaciones:text?, created_at:timestamptz?, ciclo_lectivo_id:uuid?→ciclos_lectivos, padre_id:uuid?→porcinos_animales, fecha_parto_esperada:date?, fecha_parto_real:date?, cantidad_nacidos:integer?, cantidad_nacidos_vivos:integer?, cantidad_destetados:integer?
porcinos_sanidad: id:uuid, entorno_id:uuid?→entornos, escuela_id:uuid?→escuelas, animal_id:uuid?→porcinos_animales, piquete_id:uuid?→porcinos_piquetes, fecha:date, tipo:text, descripcion:text?, producto:text?, dosis:text?, via:text?, cantidad_animales:integer?, proxima_fecha:date?, registrado_por:uuid?→profiles, created_at:timestamptz?, ciclo_lectivo_id:uuid?→ciclos_lectivos, producto_veterinario:text?, observaciones:text?
postura_alimentacion: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, tipo_alimento:text?, kg_alimento:numeric, costo_total:numeric?, observaciones:text?, created_at:timestamptz
postura_animales: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, caravana:text, nombre:text?, categoria:text, raza:text?, fecha_nacimiento:date?, fecha_ingreso:date?, activo:boolean, motivo_baja:text?, fecha_baja:date?, observaciones:text?, created_at:timestamptz
postura_produccion: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, fecha:date, huevos_totales:integer, gallinas_activas:integer?, huevos_cat_a:integer?, huevos_cat_b:integer?, rotos:integer?, sucios:integer?, destino:text?, precio_unidad:numeric?, observaciones:text?, created_at:timestamptz
postura_sanidad: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, animal_id:uuid?→postura_animales, tipo:text, fecha:date, descripcion:text, producto:text?, dosis:text?, observaciones:text?, created_at:timestamptz
productos: id:uuid, escuela_id:uuid?→escuelas, categoria_id:uuid?→categorias_producto, nombre:text, unidad_medida:enum(kg|litros|unidades|cajones|bolsas|docenas|metros|horas|jornales), descripcion:text?, activo:boolean?, created_at:timestamptz?
profiles: id:uuid, nombre:text, apellido:text, dni:text?, telefono:text?, avatar_url:text?, created_at:timestamptz?, updated_at:timestamptz?
recursos: id:uuid, escuela_id:uuid?→escuelas, entorno_id:uuid?→entornos, nombre:text, tipo:text?, cantidad:integer?, estado:text?, descripcion:text?, created_at:timestamptz?
reeb_casos: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, materia_id:uuid?→materias, docente_id:uuid?→profiles, curso_id:uuid?→cursos, motivo:text?, pct_desaprobacion:numeric?, estado:text, registrado_por:uuid?→profiles, updated_at:timestamptz?, created_at:timestamptz?
reeb_seguimientos: id:uuid, caso_id:uuid→reeb_casos, escuela_id:uuid→escuelas, fecha:date, tipo:text, descripcion:text, registrado_por:uuid?→profiles, created_at:timestamptz?
rol_permisos: id:uuid, escuela_id:uuid→escuelas, rol:text, modulo:text, puede_ver:boolean, puede_editar:boolean, updated_at:timestamptz?, created_at:timestamptz?
rotaciones_grupo: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, grupo_id:uuid→grupos, entorno_id:uuid→entornos, fecha_inicio:date, fecha_fin:date, observaciones:text?, created_at:timestamptz?
stock: id:uuid, escuela_id:uuid?→escuelas, producto_id:uuid?→productos, entorno_id:uuid?→entornos, cantidad:numeric?, updated_at:timestamptz?
tambo_animales: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, caravana:text, nombre:text?, sexo:text, categoria:text, raza:text?, fecha_nacimiento:date?, fecha_ingreso:date?, activo:boolean, motivo_baja:text?, fecha_baja:date?, observaciones:text?, created_at:timestamptz, id_oficial:text?, procedencia:text?, biotopo:text?
tambo_iatf_animales: id:uuid, protocolo_id:uuid→tambo_iatf_protocolos, animal_id:uuid→tambo_animales, toro_nombre:text?, tipo_semen:text?, tacto_fecha:date?, tacto_resultado:text?, observaciones:text?, created_at:timestamptz?
tambo_iatf_protocolos: id:uuid, escuela_id:uuid, entorno_id:uuid, nombre:text, anio:integer?, fecha_d0:date?, fecha_d8:date?, fecha_ia:date?, observaciones:text?, created_at:timestamptz?
tambo_pajuelas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, padre_nombre:text, padre_codigo:text?, raza:text?, sexado:boolean, laboratorio:text?, dosis_stock:integer?, codigo_pajuela:text?, observaciones:text?, activa:boolean, created_at:timestamptz?
tambo_pesadas: id:uuid, escuela_id:uuid, entorno_id:uuid, animal_id:uuid→tambo_animales, fecha:date, peso_kg:numeric, observaciones:text?, created_at:timestamptz?
tambo_produccion: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, fecha:date, turno:text, litros:numeric, vacas_en_ordeño:integer?, destino:text?, precio_litro:numeric?, observaciones:text?, created_at:timestamptz
tambo_reproduccion: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, madre_id:uuid?→tambo_animales, toro_id:uuid?→tambo_animales, tipo_servicio:text?, fecha_servicio:date?, fecha_parto_esperada:date?, fecha_parto_real:date?, fecha_destete:date?, cantidad_terneros:integer?, sexo_cria:text?, observaciones:text?, created_at:timestamptz, toro_nombre:text?, tacto_fecha:date?, tacto_resultado:text?, pajuela_id:uuid?→tambo_pajuelas
tambo_sanidad: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid→ciclos_lectivos, animal_id:uuid?→tambo_animales, tipo:text, fecha:date, descripcion:text, producto_veterinario:text?, dosis:text?, observaciones:text?, created_at:timestamptz, resultado:text?
tareas_programadas: id:uuid, escuela_id:uuid→escuelas, entorno_id:uuid→entornos, ciclo_lectivo_id:uuid?→ciclos_lectivos, titulo:text, descripcion:text?, tipo:text, fecha_prevista:date, completada:boolean?, fecha_realizada:date?, observaciones:text?, origen_tipo:text?, origen_id:uuid?, origen_descripcion:text?, prioridad:text?, created_at:timestamptz?, individuo_id:uuid?, individuo_tipo:text?, producto_aplicado:text?, dosis_aplicada:text?, producto_sugerido:text?, dosis_sugerida:text?
user_organizacion_roles: id:uuid, user_id:uuid?→profiles, organizacion_id:uuid?→organizaciones, rol:enum(director_provincial|inspector|directora|jefe_area|maestro_seccion|docente|preceptora|administrativo|presidente_cooperadora|preceptor|equipo_orientacion|auxiliar_campo|operador_plagas), activo:boolean?, created_at:timestamptz?
user_roles: id:uuid, user_id:uuid?→profiles, escuela_id:uuid?→escuelas, rol:enum(director_provincial|inspector|directora|jefe_area|maestro_seccion|docente|preceptora|administrativo|presidente_cooperadora|preceptor|equipo_orientacion|auxiliar_campo|operador_plagas), activo:boolean?, created_at:timestamptz?
usuario_entornos: id:uuid, user_id:uuid, entorno_id:uuid→entornos, escuela_id:uuid→escuelas, created_at:timestamptz?
vehiculo_documentos: id:uuid, escuela_id:uuid→escuelas, vehiculo_id:uuid→vehiculos, tipo:text, titular:text?, vencimiento:date?, nombre_archivo:text, storage_path:text, content_type:text?, tamano:bigint?, created_at:timestamptz?
vehiculo_registros: id:uuid, escuela_id:uuid→escuelas, vehiculo_id:uuid→vehiculos, tipo:text, fecha:date, vencimiento:date?, descripcion:text?, resultado:text?, km:numeric?, costo:numeric?, taller:text?, created_at:timestamptz?
vehiculos: id:uuid, escuela_id:uuid→escuelas, nombre:text, tipo:text, marca:text?, modelo:text?, patente:text?, anio:integer?, combustible:text?, activo:boolean, observaciones:text?, created_at:timestamptz?
venta_items: id:uuid, venta_id:uuid→ventas, producto_id:uuid?→productos, producto_nombre:text, entorno_id:uuid?→entornos, cantidad:numeric, unidad_medida:text, precio_unitario:numeric, subtotal:numeric, created_at:timestamptz, descripcion:text?
ventanas_carga: id:uuid, escuela_id:uuid→escuelas, ciclo_lectivo_id:uuid→ciclos_lectivos, tipo:text, clave:text, abierta:boolean, updated_at:timestamptz
ventas: id:uuid, escuela_id:uuid→escuelas, fecha:date, cliente_nombre:text?, cliente_apellido:text?, cliente_cuit_cuil:text?, medio_pago:text, subtotal:numeric, descuento:numeric?, total:numeric, estado:text, observaciones:text?, registrado_por:uuid?, created_at:timestamptz, comprobante_tipo:text?, comprobante_numero:text?, comprobante_cae:text?, comprobante_vto_cae:date?, comprobante_pdf_url:text?
```
