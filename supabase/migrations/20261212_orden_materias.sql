-- ══════════════════════════════════════════════════════════════════════
-- ORDEN DE LAS MATERIAS (por año de cursada)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente (se puede correr más de una vez).
--
-- La escuela ordena las materias como en su planilla de papel (ej. Lengua,
-- Matemática, Historia). El orden vale para todas las divisiones del año y se
-- usa en Calificaciones, Notas de avance y la ficha del alumno.
-- ══════════════════════════════════════════════════════════════════════

create table if not exists public.orden_materias (
  id            uuid primary key default gen_random_uuid(),
  escuela_id    uuid not null references public.escuelas(id) on delete cascade,
  anio_cursada  integer not null,
  materia_ids   uuid[] not null default '{}',
  updated_at    timestamptz default now(),
  unique (escuela_id, anio_cursada)
);

alter table public.orden_materias enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'orden_materias' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.orden_materias for all
      using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;
