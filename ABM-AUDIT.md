# Auditoría de ABM (Alta / Baja / Modificación) — Entornos

> Objetivo: que **toda entidad** tenga Alta (crear), Modificación (editar) y Baja (eliminar).
> Patrón a usar: acción `editarX`/`eliminarX` en `actions/<modulo>.ts` + `DeleteEntityButton`
> (`components/ef/delete-entity-button.tsx`) + diálogo de edición en el tab.
> Estado: ✅ completo · 🟡 falta editar o eliminar · ❌ solo alta · ❓ a revisar.

## Parrillero — ✅ COMPLETO (2026-06-08)
- Camadas/Lotes — ✅ (alta + editar + eliminar + costos/baja/pesar/alimento)
- Galpones — ✅ (alta + editar + eliminar) ← **hecho 2026-06-08**
- Sanidad — ✅ (crear/editar/eliminar)
- Faenas — ✅ (crear/editar/eliminar) ← **hecho 2026-06-08**
- Alimento — ✅ (crear/editar/eliminar) ← **hecho 2026-06-08**

## Porcinos — ✅ COMPLETO (2026-06-08)
- Hacienda (animales) — ✅ (alta + editar + baja [soft])
- Piquetes — ✅ (alta + editar + eliminar) ← **hecho 2026-06-08**
- Reproducción — ✅ (alta + editar + eliminar) ← **editar hecho 2026-06-08**
- Sanidad — ✅ (crear/editar/eliminar)
- Alimentación — ✅ (crear/editar/eliminar)
- Faenas — ✅ (crear/editar/eliminar) ← **editar hecho 2026-06-08**

## Tambo — ✅ COMPLETO (2026-06-08)
- Hacienda (animales) — ✅ (alta + editar + baja [soft])
- Producción — ✅ (crear/editar/eliminar)
- Reproducción — ✅ (alta + editar + eliminar) ← **editar hecho**
- Sanidad — ✅ (crear/editar/eliminar)
- Pajuelas — ✅ (alta + editar + eliminar) ← **eliminar hecho**

## Postura — ✅ COMPLETO (2026-06-08)
- Plantel (animales) — ✅ (alta + editar + baja [soft] + eliminar hard en bajas) ← **editar/eliminar hecho**
- Producción — ✅ (crear/editar/eliminar)
- Alimentación — ✅ (crear/editar/eliminar) ← **editar hecho**
- Sanidad — ✅ (crear/editar/eliminar) ← **editar hecho**

## Huerta — ✅ COMPLETO (2026-06-08)
- Canteros — ✅ (alta + editar + eliminar) ← **editar hecho**
- Cultivos — ✅ (alta + editar + eliminar; editar permite marcar estado/perdido) ← **editar hecho**
- Cosechas — ✅ (crear/editar/eliminar)
- Labores — ✅ (crear/editar/eliminar) ← **editar hecho**

## Agrícola — ✅ COMPLETO (2026-06-08)
- Lotes de campo — ✅ (alta + editar + eliminar) ← **editar hecho**
- Campañas — ✅ (alta + editar + eliminar + cerrar) ← **editar hecho**
- Cosechas — ✅ (crear/editar/eliminar)
- Labores — ✅ (crear/editar/eliminar) ← **editar hecho**

## Apícola — ✅ COMPLETO (2026-06-08)
- Colmenas — ✅ (alta + editar + eliminar) ← **editar hecho**
- Revisiones — ✅ (alta + editar + eliminar) ← **editar hecho**
- Cosechas — ✅ (crear/editar/eliminar)
- Sanidad — ✅ (crear/editar/eliminar) ← **editar hecho**

## Compartido (todos los entornos) — ❓ revisar
- Diagnóstico, Planificación, Operaciones (plan EF), Distribuciones/Salidas, Movimientos, Stock, Trazabilidad/Lotes, Tareas

---
**Método sugerido:** ir módulo por módulo, abrir `actions/<modulo>.ts`, ver qué tiene `crear/editar/eliminar`,
y completar lo que falte + enchufar botones en el tab correspondiente. La mayoría de los registros
(sanidad, alimentación, etc.) ya tienen eliminar; lo que más falta es **editar** y el **eliminar de la
entidad principal** (animal/lote/colmena/campaña/cultivo).
