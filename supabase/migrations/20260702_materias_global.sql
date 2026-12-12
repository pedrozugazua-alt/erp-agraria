-- ══════════════════════════════════════════════════════════════════════
-- MATERIAS GLOBALES (ej. Agrosistemas)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Una materia "global" agrupa sub-materias (componentes). Cada componente
-- lo dicta y califica su propio docente; la global muestra el PROMEDIO
-- simple de las notas cuatrimestrales de sus componentes.
--
--   es_global = true            → esta materia agrupa a otras (muestra promedio)
--   materia_padre_id = <global> → esta materia es componente de esa global
-- ══════════════════════════════════════════════════════════════════════

alter table public.materias
  add column if not exists es_global boolean not null default false;

alter table public.materias
  add column if not exists materia_padre_id uuid references public.materias(id) on delete set null;

create index if not exists materias_padre_idx on public.materias (materia_padre_id);

-- ══════════════════════════════════════════════════════════════════════
-- FIN — verificá con:
--   select nombre, es_global, materia_padre_id from materias order by nombre;
-- ══════════════════════════════════════════════════════════════════════
