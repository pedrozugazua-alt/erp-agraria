-- ══════════════════════════════════════════════════════════════════════
-- DISEÑO CURRICULAR de la materia (vigente / anterior / común)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- La escuela convive con dos diseños: el NUEVO (vigente) aplica a 1° y 2°,
-- el ANTERIOR sigue en 3° a 7°. Las materias comunes a ambos se marcan
-- 'comun'. Esto permite mantener las materias del plan viejo (con sus notas)
-- sin borrarlas, y mostrar el nombre correcto según el diseño.
--   diseno ∈ ('vigente','anterior','comun') | null
-- ══════════════════════════════════════════════════════════════════════

alter table public.materias
  add column if not exists diseno text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'materias_diseno_check') then
    alter table public.materias
      add constraint materias_diseno_check
      check (diseno is null or diseno in ('vigente', 'anterior', 'comun'));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════════════
-- FIN — verificá con: select nombre, diseno, anios from materias order by nombre;
-- ══════════════════════════════════════════════════════════════════════
