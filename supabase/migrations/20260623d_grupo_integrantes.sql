-- ══════════════════════════════════════════════════════════════
-- GRUPOS POR MATERIA + ALUMNOS EN CADA GRUPO
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente. Va después de 20260623_horarios_grupos.sql
--
-- Ahora cada grupo pertenece a (curso, materia) y se le pueden meter
-- alumnos concretos. Ej: Proyecto Socio Com · 1°1 → Grupo 1 = {al.1,2,3}.
-- (Ojo: la membresía de PASANTÍAS sigue en la tabla grupo_alumnos; esto
--  es distinto, usa grupo_integrantes.)
-- ══════════════════════════════════════════════════════════════

-- 1) El grupo ahora es de una materia (además del curso) ------------
alter table public.grupos
  add column if not exists materia_id uuid references public.materias(id) on delete cascade;

create index if not exists grupos_curso_materia on public.grupos (curso_id, materia_id);

-- 2) Alumnos que integran cada grupo -------------------------------
create table if not exists public.grupo_integrantes (
  id          uuid primary key default gen_random_uuid(),
  escuela_id  uuid not null references public.escuelas(id) on delete cascade,
  grupo_id    uuid not null references public.grupos(id) on delete cascade,
  alumno_id   uuid not null references public.alumnos(id) on delete cascade,
  created_at  timestamptz default now(),
  unique (grupo_id, alumno_id)
);

create index if not exists grupo_integrantes_grupo on public.grupo_integrantes (grupo_id);

-- 3) RLS por escuela ----------------------------------------------
alter table public.grupo_integrantes enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'grupo_integrantes' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.grupo_integrantes
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — ya podés crear grupos por materia y meterles alumnos.
-- ══════════════════════════════════════════════════════════════
