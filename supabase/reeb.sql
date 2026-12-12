-- ══════════════════════════════════════════════════════════════
-- REEB (seguimiento institucional de docentes/materias con
-- alta desaprobación)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
-- ══════════════════════════════════════════════════════════════

create table if not exists public.reeb_casos (
  id                uuid primary key default gen_random_uuid(),
  escuela_id        uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id  uuid not null references public.ciclos_lectivos(id) on delete cascade,
  materia_id        uuid references public.materias(id) on delete set null,
  docente_id        uuid references public.profiles(id) on delete set null,
  curso_id          uuid references public.cursos(id) on delete set null,
  motivo            text,
  pct_desaprobacion numeric(5,2),
  estado            text not null default 'abierto'
                      check (estado in ('abierto', 'en_seguimiento', 'cerrado')),
  registrado_por    uuid references public.profiles(id),
  updated_at        timestamptz default now(),
  created_at        timestamptz default now()
);

create table if not exists public.reeb_seguimientos (
  id             uuid primary key default gen_random_uuid(),
  caso_id        uuid not null references public.reeb_casos(id) on delete cascade,
  escuela_id     uuid not null references public.escuelas(id) on delete cascade,
  fecha          date not null default current_date,
  tipo           text not null default 'seguimiento'
                   check (tipo in ('reunion', 'acuerdo', 'observacion', 'seguimiento')),
  descripcion    text not null,
  registrado_por uuid references public.profiles(id),
  created_at     timestamptz default now()
);

create index if not exists reeb_casos_ciclo on public.reeb_casos (escuela_id, ciclo_lectivo_id);
create index if not exists reeb_seg_caso on public.reeb_seguimientos (caso_id);

alter table public.reeb_casos        enable row level security;
alter table public.reeb_seguimientos enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'reeb_casos' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.reeb_casos
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reeb_seguimientos' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.reeb_seguimientos
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya podés usar el módulo REEB.
-- ══════════════════════════════════════════════════════════════
