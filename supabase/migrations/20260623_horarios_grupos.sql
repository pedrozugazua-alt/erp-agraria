-- ══════════════════════════════════════════════════════════════
-- HORARIOS + GRUPOS para asignación de docentes
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente: se puede correr más de una vez.
--
-- Modelo:
--   asignacion_docentes (curso, materia, docente) gana grupo_id opcional.
--     grupo_id NULL  → la materia es para todo el curso.
--     grupo_id <set> → la materia es sólo para ese grupo del curso
--                      (otro grupo puede tener otro docente).
--   horarios → varios bloques por asignación (día + hora inicio/fin + aula).
-- ══════════════════════════════════════════════════════════════

-- 1) grupo_id opcional en asignacion_docentes ----------------------
alter table public.asignacion_docentes
  add column if not exists grupo_id uuid references public.grupos(id) on delete cascade;

-- Una sola asignación por (curso, materia) cuando NO hay grupo…
create unique index if not exists asig_curso_materia_sin_grupo
  on public.asignacion_docentes (curso_id, materia_id)
  where grupo_id is null;
-- …y una por (curso, materia, grupo) cuando sí hay grupo.
create unique index if not exists asig_curso_materia_grupo
  on public.asignacion_docentes (curso_id, materia_id, grupo_id)
  where grupo_id is not null;

-- 2) Tabla de horarios (bloques semanales) -------------------------
create table if not exists public.horarios (
  id             uuid primary key default gen_random_uuid(),
  escuela_id     uuid not null references public.escuelas(id) on delete cascade,
  asignacion_id  uuid not null references public.asignacion_docentes(id) on delete cascade,
  dia_semana     smallint not null check (dia_semana between 1 and 7), -- 1=lunes … 7=domingo
  hora_inicio    time not null,
  hora_fin       time not null,
  aula           text,
  created_at     timestamptz default now()
);

create index if not exists horarios_asignacion on public.horarios (asignacion_id);
create index if not exists horarios_escuela    on public.horarios (escuela_id);

-- 3) RLS por escuela (mismo patrón que el resto del schema) ---------
alter table public.grupos   enable row level security;
alter table public.horarios enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'grupos' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.grupos
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'horarios' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.horarios
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya podés cargar grupos y horarios.
-- ══════════════════════════════════════════════════════════════
