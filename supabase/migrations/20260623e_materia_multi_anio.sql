-- ══════════════════════════════════════════════════════════════
-- MATERIAS EN VARIOS AÑOS
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Antes: materias.anio (un solo año). Ahora materias.anios (varios),
-- para materias como "Proyecto Socio Comunitario" que se dictan en
-- 1° y 2°. Se mantiene 'anio' como año primario (compatibilidad con
-- pantallas que sólo lo muestran).
-- ══════════════════════════════════════════════════════════════

alter table public.materias
  add column if not exists anios smallint[];

-- Backfill: pasar el año único existente al array
update public.materias
  set anios = case when anio is null then '{}'::smallint[] else array[anio]::smallint[] end
  where anios is null;

-- ══════════════════════════════════════════════════════════════
-- FIN — ahora una materia puede pertenecer a varios años.
-- ══════════════════════════════════════════════════════════════
