-- ══════════════════════════════════════════════════════════════
-- NOTAS DE AVANCE (valoración conceptual de trayectoria)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Es idempotente: se puede correr más de una vez sin romper nada.
-- ══════════════════════════════════════════════════════════════

create table if not exists public.notas_avance (
  id                uuid primary key default gen_random_uuid(),
  escuela_id        uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id  uuid not null references public.ciclos_lectivos(id) on delete cascade,
  curso_id          uuid not null references public.cursos(id) on delete cascade,
  materia_id        uuid not null references public.materias(id) on delete cascade,
  alumno_id         uuid not null references public.alumnos(id) on delete cascade,
  instancia         text not null,  -- '1er_avance' | '2do_avance'
  valoracion        text check (valoracion in ('sostenida', 'en_proceso', 'discontinua')),
  observaciones     text,
  registrado_por    uuid references public.profiles(id),
  updated_at        timestamptz default now(),
  created_at        timestamptz default now(),
  unique (curso_id, materia_id, alumno_id, instancia)
);

create index if not exists notas_avance_curso_inst
  on public.notas_avance (curso_id, materia_id, instancia);
create index if not exists notas_avance_ciclo
  on public.notas_avance (escuela_id, ciclo_lectivo_id);

alter table public.notas_avance enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'notas_avance' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.notas_avance
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya podés cargar notas de avance.
-- ══════════════════════════════════════════════════════════════
