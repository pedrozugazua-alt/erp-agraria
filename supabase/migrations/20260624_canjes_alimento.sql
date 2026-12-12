-- ══════════════════════════════════════════════════════════════════════
-- CANJE DE GRANOS POR ALIMENTO BALANCEADO
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Trueque: Agricultura entrega grano (ej. maíz) a un proveedor de
-- balanceado a una tasa (3:1 editable) y recibe alimento (iniciador/
-- terminador/ponedora) que va a un entorno animal. No toca caja; se
-- valúa en USD y ARS para costeo.
-- ══════════════════════════════════════════════════════════════════════

create table if not exists public.canjes (
  id                    uuid primary key default gen_random_uuid(),
  escuela_id            uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id      uuid references public.ciclos_lectivos(id) on delete set null,
  fecha                 date not null default current_date,

  -- de dónde sale el grano y a dónde va el balanceado
  entorno_origen_id     uuid references public.entornos(id) on delete set null,
  entorno_destino_id    uuid references public.entornos(id) on delete set null,
  proveedor             text,

  -- grano entregado
  grano                 text not null default 'Maíz',
  grano_producto_id     uuid references public.productos(id) on delete set null,
  grano_cantidad        numeric not null,
  grano_unidad          text not null default 'ton',
  grano_valor_unit_usd  numeric,
  grano_valor_unit_ars  numeric,

  -- conversión
  tasa_conversion       numeric not null default 3,   -- N de grano = 1 de balanceado

  -- balanceado recibido
  alimento_tipo         text not null,                 -- Iniciador / Terminador / Ponedora…
  alimento_producto_id  uuid references public.productos(id) on delete set null,
  alimento_cantidad     numeric not null,
  alimento_unidad       text not null default 'ton',

  observaciones         text,
  created_at            timestamptz default now()
);

create index if not exists canjes_escuela_ciclo on public.canjes (escuela_id, ciclo_lectivo_id);
create index if not exists canjes_destino on public.canjes (entorno_destino_id);

alter table public.canjes enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'canjes' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.canjes
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════════════
-- FIN — ya podés registrar canjes de grano por alimento.
-- ══════════════════════════════════════════════════════════════════════
