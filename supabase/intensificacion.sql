-- ══════════════════════════════════════════════════════════════
-- INTENSIFICACIÓN (períodos diciembre / febrero / marzo)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente: se puede correr más de una vez.
-- ══════════════════════════════════════════════════════════════

create table if not exists public.intensificaciones (
  id                uuid primary key default gen_random_uuid(),
  escuela_id        uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id  uuid not null references public.ciclos_lectivos(id) on delete cascade,
  alumno_id         uuid not null references public.alumnos(id) on delete cascade,
  materia_id        uuid not null references public.materias(id) on delete cascade,
  curso_id          uuid references public.cursos(id) on delete set null,
  instancia         text not null,  -- 'diciembre' | 'febrero' | 'marzo'
  anio_origen       integer,        -- año de la materia que arrastra (opcional)
  docente_id        uuid references public.profiles(id) on delete set null,
  fecha             date,
  resultado         text not null default 'pendiente'
                      check (resultado in ('pendiente', 'aprobada', 'desaprobada', 'ausente')),
  nota              numeric(4,2),
  observaciones     text,
  registrado_por    uuid references public.profiles(id),
  updated_at        timestamptz default now(),
  created_at        timestamptz default now(),
  unique (alumno_id, materia_id, ciclo_lectivo_id, instancia)
);

create index if not exists intensif_ciclo
  on public.intensificaciones (escuela_id, ciclo_lectivo_id);
create index if not exists intensif_alumno
  on public.intensificaciones (alumno_id);

alter table public.intensificaciones enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'intensificaciones' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.intensificaciones
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya podés registrar intensificaciones.
-- ══════════════════════════════════════════════════════════════
