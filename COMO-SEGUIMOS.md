# Cómo seguimos — Plan de trabajo ERP Agraria

> Estado y hoja de ruta consolidada. Complementa `GAP-ANALYSIS.md` (detalle por sección del spec).
> Última actualización: 2026-06-10.

---

## 1. Lo que YA está hecho y en producción (https://erp-agraria.vercel.app)

**Capa pedagógica nueva (este ciclo de trabajo):**
- ✅ Panel Académico macro (`/panel-academico`) — KPIs por situación + **trayectorias TEA/TEP/TED por curso** + materias en riesgo.
- ✅ Recursantes (`/recursantes`), Alertas pedagógicas (`/alertas`, ya entiende TED/TEP).
- ✅ Notas de Avance (`/notas-avance`) con **pestaña Planilla** (matriz alumnos × materias, lectura rápida tipo Excel).
- ✅ Intensificación (`/intensificacion`), REEB (`/reeb`).
- ✅ Movimientos de alumno (perfil → Datos): baja/pase, alta/reactivación, eliminar, modificar.

**Datos reales cargados** (desde el Excel `notas de avance yraizoz.xlsx`):
- 196 alumnos (1° a 6°), 2.463 notas de avance, ~90 intensificaciones, estados de materia, 12 casos REEB.
- Scripts idempotentes en `scripts/` (`seed-xlsx.mjs`, `seed-academico.mjs`).

**Ya existía de antes:** estructura académica, actas, asistencia, calificaciones, alumnos, configuración, roles; y todo el lado productivo (entornos, finanzas, stock, ventas, pasantías).

**Hecho el 2026-06-10:**
- ✅ **Mobile**: se revirtió el shell "app-like" — en celular se ve el dashboard macro real + menú lateral (hamburguesa). Producción se carga con los popups del entorno.
- ✅ **Ventas**: popup rehecho con el mismo diseño que cooperadora (dos columnas, tabla compacta, medio de pago en botones, card de total), manteniendo stock kiosco y autocompletar.
- ✅ **E2 — Base de export**: `src/lib/export/excel.ts` (SheetJS) + `ExcelButton` + `PrintButton` reutilizables + reglas `@media print` globales. Excel andando en Ventas.
- ✅ **C2 — Rendición de cooperadora**: botón "Exportar Excel" en la caja + rendición imprimible en `/cooperadora/rendicion` (totales ingresos/egresos/saldo + firmas).
- ✅ **Una sola caja (C3 parcial)**: ventas de kiosco crean movimiento espejo en `caja_movimientos` (col. `venta_id`); **cheques** en caja (medio + N°/banco/fecha de cobro, col. `cheque_*`); **facturas adjuntas** a gastos/compras (tabla `caja_adjuntos` + bucket `comprobantes`, gestor en el comprobante). SQL en `supabase/add-*.sql` (corridos).
- ✅ **Fase 3 — Filtros**: en cooperadora (búsqueda/mes/tipo/estado), ventas (búsqueda/mes/estado/medio) y salidas por entorno (destino/mes). Excel respeta el filtro. Paneles cliente: `caja-movimientos-panel`, `ventas-panel`.
- ✅ **Distribución visible**: panel "¿A dónde fue la producción?" en el detalle de **todos** los entornos (`distribucion-resumen-banner`).
- ✅ **Fix producto**: alta de producto desde venta ahora con `activo:true` (antes no figuraba en autocompletar). **Logo EABY** en login y menú lateral.

---

## 2. Pendientes por área

### A. Académico (cerrar lo que abrimos)
| # | Tarea | Esfuerzo | Bloqueante |
|---|---|---|---|
| A1 | **Correr ALTER de 7° año** y re-ejecutar `seed-xlsx` para cargar 7° | XS | ⚠️ requiere SQL del usuario |
| A2 | Crear **docentes como usuarios** + asignaciones → enciende rankings de docentes y sugerencias REEB | M | — |
| A3 | Cargar **actas** del Excel/JSON (módulo actas ya existe) | S | — |
| A4 | **Boletines** — el individual ya imprime a PDF (base E2). Falta boletín **por curso / masivo** | M | — |
| A5 | **Condición de promoción** formal en Recursantes (cálculo régimen) | M | — |
| A6 | 2ª pasada fina de **intensificación** (texto libre) + diccionario revisado con la escuela | M | — |

### B. Producción / Entornos formativos
> Módulos construidos (tambo, porcinos, apícola, huerta, parrillero, postura, agrícola). **Falta auditar y cerrar.**
| # | Tarea | Esfuerzo |
|---|---|---|
| B1 | **Auditoría funcional** entorno por entorno: ¿qué carga/reporta cada uno y qué falta? | M |
| B2 | Conectar producción → **stock** y **ventas** de forma consistente (revisar triggers) | M |
| B3 | Reportes de producción por entorno + costos (parcial hoy) | M |
| B4 | **Filtro de recursos por entorno** en `/recursos` (cada recurso pertenece a un entorno → poder filtrar la lista) | S |
| B5 | **Porcinos: faenar lechón** no aparece como opción (la faena solo lista ciertos animales; revisar filtro de animales faenables) | S |
| B7 | ✅ **HECHO (2026-06-19, en prod, FALTA SQL)**: enviar producción a otro entorno (Tambo → Industria). Nuevo tipo de entorno `industria` (creable en "Nuevo entorno"). Opción **"Enviar a otro entorno"** en el form de producción inline (tambo/postura + FAB), en Salidas y en el editor de subfila → guarda `distribuciones.entorno_destino_id`; descuenta del stock origen y **suma al stock del entorno receptor** (mismo producto). `resolverDestino` muestra el nombre del entorno (chip violeta "Otro entorno"). ⚠️ **PENDIENTE USUARIO: correr `supabase/migrations/20260619_b7_entorno_destino.sql`** (ADD VALUE 'industria' + col `entorno_destino_id`). Sin eso, Salidas se ve vacío y registrar ordeña/postura tira error. | — |
| B9 | ✅ **HECHO (2026-06-19, en prod, FALTA SQL)**: **Módulo Industria / sala de elaboración** (agroindustria). Entorno tipo `industria` con 3 pestañas: **Elaboraciones** (consume insumos del stock → produce el elaborado, con costo/unidad), **Recetas** guardadas (plantilla rinde + insumos, escala por batches), **Insumos/Compras** (compra → stock del entorno + gasto en caja de cooperadora). El elaborado se vende por Salidas. ⚠️ **PENDIENTE USUARIO: correr `supabase/migrations/20260619_industria.sql`** (4 tablas). | — |
| B8 | ✅ **HECHO (2026-06-18)**: bug `es_stock` no se guardaba en distribuciones de tambo/postura (líneas "Stock del entorno" quedaban "Sin destino"); arreglado en `registrarProduccion`/`registrarPosturaProduccion` + `resolverDestino` ahora trata sin-cliente-sin-flag como "A stock". También mortandad parrillero editable/eliminable y unificación de "Kiosco" cliente+especial. | — |
| ~~B6~~ | ~~**Tambo/Postura producción + Salidas**: destino vacío con multi-destino~~ ✅ **HECHO (2026-06-11)**: `getDistribuciones` ahora resuelve destino real (Comedor/Kiosco/Cooperadora/A stock/Descarte/cliente) vía `resolverDestino()` → arregla Salidas + banner "¿A dónde fue?"; **row-click en producción tambo/postura despliega los destinos** de esa fecha. **Diagnóstico:** el ciclo NO era el problema (activo=datos, ambos 2026). ⚠️ PENDIENTE sub-item: las distribuciones se cortan en 06-03 aunque hay producción hasta hoy → revisar si la carga rápida (FAB/QuickProduccionSheet) NO genera distribuciones (por eso "no trae últimas cargas" en Salidas). | M |

### C. Cooperadora / Finanzas
| # | Tarea | Esfuerzo |
|---|---|---|
| C1 | Auditar `/finanzas`: cuentas, ingresos/egresos, balance, cierre mensual | S |
| ~~C2~~ | ~~Reporte/rendición de cooperadora exportable~~ ✅ **hecho** (Excel + rendición PDF) | — |
| C3 | Vincular ventas y movimientos productivos a finanzas | M |

### D. Ventas / Kiosco
| # | Tarea | Esfuerzo |
|---|---|---|
| D1 | Revisar flujo de venta (punto de venta, comprobantes, CAE/AFIP si aplica) | M |
| D2 | Reporte de ventas — Excel ✅ hecho; falta más detalle/filtros si hace falta | S |

### E. Transversal (deuda técnica — importante)
| # | Tarea | Esfuerzo |
|---|---|---|
| E1 | **Consolidar el schema real** en una migración versionada (hoy hay drift: tablas creadas a mano que no están en `supabase/`) | M |
| ~~E2~~ | ~~Export PDF/Excel reutilizable~~ ✅ **hecho** — `lib/export/excel.ts`, `ExcelButton`, `PrintButton`, `@media print` | — |
| E3 | Limpiar 25 errores de lint preexistentes (`find-token.js`, `ef/*`, `hooks/*`) | S |
| E4 | Revisar permisos por rol de cada módulo nuevo | S |

---

## 3. Plan por fases (sugerido)

**Fase 1 — Cerrar lo académico (1-2 sprints)**
A1 (vos: SQL) → A2 → A3 → A5. Resultado: la escuela usa el sistema académico end-to-end con datos completos.

**Fase 2 — Reportes y export (1 sprint)**
E2 (base de export) → A4 (boletines) → C2/D2. Resultado: la escuela imprime boletines, rendiciones y reportes.

**Fase 3 — Auditar y cerrar producción/finanzas/ventas (2 sprints)**
B1 → C1 → D1 → B2/C3/D2. Resultado: lo productivo queda confiable y conectado.

**Fase 4 — Deuda técnica y robustez (continuo)**
E1 (migración consolidada) → E3 → E4. Resultado: proyecto mantenible y reproducible.

---

## 4. Próximos 3 pasos inmediatos
1. **Vos:** correr el ALTER de 7° (`supabase/fix-cursos-7anios.sql`) y avisar → re-cargo 7°.
2. **Claude:** A2 (docentes como usuarios + asignaciones) para encender los rankings de docentes/REEB.
3. **Claude:** A4 — boletín por curso / masivo (la base de impresión ya está lista).

---

## 5. Notas / decisiones tomadas
- Deploy: siempre a Vercel prod (`vercel --prod --yes`). Supabase: el usuario corre los SQL (no hay acceso DDL automatizado).
- Nota de aprobación = 7. Umbral de inasistencia configurable (15/20/25%).
- Mapeo trayectorias: TEA→sostenida, TEP→en proceso, TED→discontinua.
- Pendiente histórico: el Excel trae intensificación en texto libre; se cargó best-effort (~86% mapeado).
