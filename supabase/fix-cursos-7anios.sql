-- ══════════════════════════════════════════════════════════════
-- FIX: la Educación Secundaria Agraria tiene 7 años, pero la tabla
-- cursos limitaba anio_cursada a 1..6. Ampliamos a 1..7.
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → RUN
-- ══════════════════════════════════════════════════════════════

alter table public.cursos drop constraint if exists cursos_anio_cursada_check;
alter table public.cursos add constraint cursos_anio_cursada_check
  check (anio_cursada between 1 and 7);

-- (opcional) las materias también podrían ser de 7° año:
alter table public.materias drop constraint if exists materias_anio_check;
alter table public.materias add constraint materias_anio_check
  check (anio between 1 and 7);
