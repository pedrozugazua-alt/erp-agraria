-- ══════════════════════════════════════════════════════════════════════
-- MIGRACIÓN COMBINADA 2026-06-23 — Asignaciones: horarios, grupos,
-- alumnos por grupo, RLS de escritura y materias multi-año.
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Todo idempotente: se puede correr más de una vez sin romper nada.
-- (Reemplaza correr por separado 20260623, b, c, d y e.)
-- ══════════════════════════════════════════════════════════════════════


-- ═══ 1) HORARIOS + GRUPOS ═════════════════════════════════════════════
-- asignacion_docentes gana grupo_id opcional + tabla horarios (bloques).

alter table public.asignacion_docentes
  add column if not exists grupo_id uuid references public.grupos(id) on delete cascade;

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


-- ═══ 2) VARIOS DOCENTES POR (curso, materia) ══════════════════════════
-- Cada clase/horario puede tener su propio docente.

drop index if exists public.asig_curso_materia_sin_grupo;
drop index if exists public.asig_curso_materia_grupo;

create unique index if not exists asig_curso_materia_doc_sin_grupo
  on public.asignacion_docentes (curso_id, materia_id, docente_id)
  where grupo_id is null;

create unique index if not exists asig_curso_materia_doc_grupo
  on public.asignacion_docentes (curso_id, materia_id, grupo_id, docente_id)
  where grupo_id is not null;


-- ═══ 3) RLS ESCRITURA: editar/borrar ciclos, cursos y materias ════════
-- Antes tenían sólo policy de SELECT → UPDATE/DELETE se bloqueaban mudos.

do $$
declare t text;
begin
  foreach t in array array['ciclos_lectivos', 'cursos', 'materias'] loop
    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'escritura_por_escuela'
    ) then
      execute format(
        'create policy "escritura_por_escuela" on public.%I
           for all
           using (escuela_id in (select public.mis_escuelas_ids()))
           with check (escuela_id in (select public.mis_escuelas_ids()))',
        t
      );
    end if;
  end loop;
end $$;


-- ═══ 4) GRUPOS POR MATERIA + ALUMNOS EN CADA GRUPO ════════════════════
-- El grupo pertenece a (curso, materia) y se le meten alumnos concretos.
-- (Membresía de PASANTÍAS sigue en grupo_alumnos; esto es grupo_integrantes.)

alter table public.grupos
  add column if not exists materia_id uuid references public.materias(id) on delete cascade;

create index if not exists grupos_curso_materia on public.grupos (curso_id, materia_id);

create table if not exists public.grupo_integrantes (
  id          uuid primary key default gen_random_uuid(),
  escuela_id  uuid not null references public.escuelas(id) on delete cascade,
  grupo_id    uuid not null references public.grupos(id) on delete cascade,
  alumno_id   uuid not null references public.alumnos(id) on delete cascade,
  created_at  timestamptz default now(),
  unique (grupo_id, alumno_id)
);

create index if not exists grupo_integrantes_grupo on public.grupo_integrantes (grupo_id);

alter table public.grupo_integrantes enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'grupo_integrantes' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.grupo_integrantes
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;


-- ═══ 5) MATERIAS EN VARIOS AÑOS ═══════════════════════════════════════
-- materias.anios (array). Se mantiene 'anio' como año primario.

alter table public.materias
  add column if not exists anios smallint[];

update public.materias
  set anios = case when anio is null then '{}'::smallint[] else array[anio]::smallint[] end
  where anios is null;


-- ══════════════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya está todo: horarios, grupos por
-- materia con alumnos, edición/borrado de ciclos/cursos/materias, y
-- materias en varios años.
-- ══════════════════════════════════════════════════════════════════════
