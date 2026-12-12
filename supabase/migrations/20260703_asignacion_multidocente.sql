-- ══════════════════════════════════════════════════════════════
-- ASIGNACIÓN: permitir varios docentes en "todo el curso"
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- El índice viejo `asig_curso_materia_sin_grupo` era único por
-- (curso, materia) cuando grupo_id IS NULL, así que SOLO UN docente
-- podía tener la materia para todo el curso. Eso rompe la pareja
-- pedagógica / segundo docente (la celda ya muestra varios docentes).
--
-- Nuevo índice: único por (curso, materia, docente) sin grupo → varios
-- docentes pueden dictar todo el curso, pero no se duplica el mismo
-- docente en la misma materia.
-- ══════════════════════════════════════════════════════════════

drop index if exists public.asig_curso_materia_sin_grupo;

create unique index if not exists asig_curso_materia_docente_sin_grupo
  on public.asignacion_docentes (curso_id, materia_id, docente_id)
  where grupo_id is null;

-- ══════════════════════════════════════════════════════════════
-- FIN — verificá con:
--   select indexname from pg_indexes where tablename = 'asignacion_docentes';
-- ══════════════════════════════════════════════════════════════
