-- ══════════════════════════════════════════════════════════════
-- Permitir VARIOS docentes por (curso, materia): cada clase/horario
-- puede tener su propio docente (distinto día, distinto docente).
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente. Correr DESPUÉS de 20260623_horarios_grupos.sql
-- ══════════════════════════════════════════════════════════════

-- Antes: 1 asignación por (curso, materia[, grupo]). Ahora el docente
-- entra en la unicidad → puede haber varias asignaciones (una por docente).
drop index if exists public.asig_curso_materia_sin_grupo;
drop index if exists public.asig_curso_materia_grupo;

create unique index if not exists asig_curso_materia_doc_sin_grupo
  on public.asignacion_docentes (curso_id, materia_id, docente_id)
  where grupo_id is null;

create unique index if not exists asig_curso_materia_doc_grupo
  on public.asignacion_docentes (curso_id, materia_id, grupo_id, docente_id)
  where grupo_id is not null;

-- ══════════════════════════════════════════════════════════════
-- FIN
-- ══════════════════════════════════════════════════════════════
