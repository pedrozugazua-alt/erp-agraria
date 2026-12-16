-- Pañol: dos pañoles (1 = adelante, 2 = atrás), responsables por pañol y
-- destino de los retiros (edificio principal, cocina, residencias…).
-- Se puede correr más de una vez.

-- Cada ítem está en el pañol 1 o en el 2
alter table public.panol_items add column if not exists panol smallint not null default 1;

-- Retiros: a dónde va lo que se retira cuando no es un entorno
alter table public.panol_movimientos add column if not exists destino text;

-- Responsables de cada pañol (pueden ser varios)
create table if not exists public.panol_responsables (
  id          uuid primary key default gen_random_uuid(),
  escuela_id  uuid not null references public.escuelas(id) on delete cascade,
  panol       smallint not null default 1,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (escuela_id, panol, user_id)
);

alter table public.panol_responsables enable row level security;
drop policy if exists "acceso_por_escuela" on public.panol_responsables;
create policy "acceso_por_escuela" on public.panol_responsables for all
  using (escuela_id in (select public.mis_escuelas_ids()))
  with check (escuela_id in (select public.mis_escuelas_ids()));
