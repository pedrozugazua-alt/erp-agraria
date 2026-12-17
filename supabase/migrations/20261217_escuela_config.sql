-- Configuración por escuela (jsonb). Primer uso: criterio de alertas de
-- trayectoria (config.alertas). Se puede correr más de una vez.
create table if not exists public.escuela_config (
  escuela_id  uuid primary key references public.escuelas(id) on delete cascade,
  config      jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) on delete set null
);
alter table public.escuela_config enable row level security;
drop policy if exists "acceso_por_escuela" on public.escuela_config;
create policy "acceso_por_escuela" on public.escuela_config for all
  using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
