-- ══════════════════════════════════════════════════════════════════════
-- INASISTENCIAS MENSUALES + COMBUSTIBLES + VEHÍCULOS
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente (se puede correr más de una vez).
-- ══════════════════════════════════════════════════════════════════════

-- ── 1. Inasistencias mensuales ───────────────────────────────────────
-- La planilla institucional (Plan de Concurrencia) registra faltas por
-- MES, no por día. Se guardan acá, separadas del registro diario
-- (`asistencia`), para no inventar días.
create table if not exists public.inasistencias_mensuales (
  id                uuid primary key default gen_random_uuid(),
  escuela_id        uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id  uuid references public.ciclos_lectivos(id) on delete set null,
  curso_id          uuid references public.cursos(id) on delete set null,
  alumno_id         uuid not null references public.alumnos(id) on delete cascade,
  anio              int  not null,
  mes               int  not null check (mes between 1 and 12),
  faltas            numeric not null default 0,
  dias_habiles      int,
  observaciones     text,
  created_at        timestamptz default now(),
  unique (alumno_id, anio, mes)
);
create index if not exists inasist_mens_curso on public.inasistencias_mensuales (curso_id, anio);
alter table public.inasistencias_mensuales enable row level security;

-- ── 2. Vehículos ─────────────────────────────────────────────────────
create table if not exists public.vehiculos (
  id             uuid primary key default gen_random_uuid(),
  escuela_id     uuid not null references public.escuelas(id) on delete cascade,
  nombre         text not null,              -- "Ford", "Combi", "Tractor Deutz"
  tipo           text not null default 'vehiculo', -- vehiculo | tractor | maquina | otro
  marca          text,
  modelo         text,
  patente        text,
  anio           int,
  combustible    text,                       -- nafta | gasoil
  activo         boolean not null default true,
  observaciones  text,
  created_at     timestamptz default now()
);
alter table public.vehiculos enable row level security;

-- Historial: mantenimientos, VTV, seguro, etc.
create table if not exists public.vehiculo_registros (
  id            uuid primary key default gen_random_uuid(),
  escuela_id    uuid not null references public.escuelas(id) on delete cascade,
  vehiculo_id   uuid not null references public.vehiculos(id) on delete cascade,
  tipo          text not null check (tipo in ('vtv', 'mantenimiento', 'seguro', 'otro')),
  fecha         date not null default current_date,  -- cuándo se hizo
  vencimiento   date,                                -- cuándo vence (VTV / seguro / próximo service)
  descripcion   text,
  resultado     text,                                -- VTV: apta / condicional / rechazada
  km            numeric,
  costo         numeric,
  taller        text,
  created_at    timestamptz default now()
);
create index if not exists vehiculo_registros_veh on public.vehiculo_registros (vehiculo_id, fecha desc);
alter table public.vehiculo_registros enable row level security;

-- ── 3. Cargas de combustible ─────────────────────────────────────────
-- `destino` es texto libre ("Ford", "Combi", "Tractores", "Pasto") y es
-- la clave de agrupamiento del informe. Si se eligió un vehículo, se
-- guarda también su id y el destino toma su nombre.
create table if not exists public.combustible_cargas (
  id             uuid primary key default gen_random_uuid(),
  escuela_id     uuid not null references public.escuelas(id) on delete cascade,
  fecha          date not null default current_date,
  tipo           text not null check (tipo in ('nafta', 'gasoil')),
  destino        text not null,
  vehiculo_id    uuid references public.vehiculos(id) on delete set null,
  litros         numeric not null check (litros > 0),
  precio_litro   numeric,
  responsable    text,
  observaciones  text,
  created_at     timestamptz default now()
);
create index if not exists combustible_cargas_fecha on public.combustible_cargas (escuela_id, fecha desc);
alter table public.combustible_cargas enable row level security;

-- ── RLS: acceso por escuela (mismo patrón que el resto) ──────────────
do $$
declare t text;
begin
  foreach t in array array['inasistencias_mensuales', 'vehiculos', 'vehiculo_registros', 'combustible_cargas'] loop
    if not exists (select 1 from pg_policies where tablename = t and policyname = 'acceso_por_escuela') then
      execute format(
        'create policy "acceso_por_escuela" on public.%I for all
           using (escuela_id in (select public.mis_escuelas_ids()))
           with check (escuela_id in (select public.mis_escuelas_ids()))', t);
    end if;
  end loop;
end $$;

-- ══════════════════════════════════════════════════════════════════════
-- FIN
-- ══════════════════════════════════════════════════════════════════════
