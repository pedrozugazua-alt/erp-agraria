-- ══════════════════════════════════════════════════════════════════════
-- PAÑOL: herramientas, insumos, limpieza y combustible de la escuela
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente (se puede correr más de una vez).
--
-- · panol_items: lo que administra el pañol (herramienta / insumo / limpieza /
--   combustible), con su estado. Las herramientas son "retornables".
-- · panol_movimientos: altas, compras, retiros, devoluciones, ajustes y bajas.
--   El stock de cada ítem es la suma de sus movimientos (nunca se guarda).
-- · panol_pedidos (+ items): lo que piden los entornos; lo ven y resuelven el
--   jefe de área y los pañoleros.
-- · Rol nuevo `panolero` (varios usuarios pueden administrar el mismo pañol).
-- ══════════════════════════════════════════════════════════════════════

-- 1) Rol nuevo. (Si el editor se queja de la transacción, correr SOLO esta línea primero.)
alter type public.app_role add value if not exists 'panolero';

-- 2) Ítems
create table if not exists public.panol_items (
  id             uuid primary key default gen_random_uuid(),
  escuela_id     uuid not null references public.escuelas(id) on delete cascade,
  nombre         text not null,
  categoria      text not null default 'insumo',      -- herramienta | insumo | limpieza | combustible
  unidad         text not null default 'unidades',
  retornable     boolean not null default false,       -- herramientas: se retiran y vuelven
  estado         text,                                 -- muy_bueno | bueno | regular | malo
  stock_minimo   numeric,
  ubicacion      text,
  activo         boolean not null default true,
  fecha_baja     date,
  motivo_baja    text,
  observaciones  text,
  created_at     timestamptz default now()
);
create index if not exists panol_items_escuela on public.panol_items (escuela_id, activo, categoria);

-- 3) Movimientos
create table if not exists public.panol_movimientos (
  id                  uuid primary key default gen_random_uuid(),
  escuela_id          uuid not null references public.escuelas(id) on delete cascade,
  item_id             uuid not null references public.panol_items(id) on delete cascade,
  fecha               timestamptz not null default now(),
  tipo                text not null,                 -- alta | compra | retiro | devolucion | ajuste | baja
  cantidad            numeric not null,              -- positiva (en ajuste puede ser negativa)
  persona             text,                          -- quién retira / devuelve
  persona_user_id     uuid references auth.users(id) on delete set null,
  entorno_id          uuid references public.entornos(id) on delete set null,
  retiro_id           uuid references public.panol_movimientos(id) on delete cascade,  -- devolución → su retiro
  estado_devolucion   text,                          -- cómo volvió la herramienta
  precio_unitario     numeric,
  proveedor           text,
  caja_movimiento_id  uuid references public.caja_movimientos(id) on delete set null,
  pedido_id           uuid,
  observaciones       text,
  registrado_por      uuid references auth.users(id) on delete set null,
  created_at          timestamptz default now()
);
create index if not exists panol_mov_item on public.panol_movimientos (item_id, fecha desc);
create index if not exists panol_mov_escuela on public.panol_movimientos (escuela_id, tipo, fecha desc);
create index if not exists panol_mov_retiro on public.panol_movimientos (retiro_id);

-- 4) Pedidos
create table if not exists public.panol_pedidos (
  id                  uuid primary key default gen_random_uuid(),
  escuela_id          uuid not null references public.escuelas(id) on delete cascade,
  solicitante_id      uuid references auth.users(id) on delete set null,
  solicitante_nombre  text,
  entorno_id          uuid references public.entornos(id) on delete set null,
  fecha_necesaria     date,
  motivo              text,
  estado              text not null default 'pendiente',   -- pendiente | aprobado | rechazado | entregado
  respuesta           text,
  resuelto_por        uuid references auth.users(id) on delete set null,
  resuelto_at         timestamptz,
  created_at          timestamptz default now()
);
create index if not exists panol_pedidos_escuela on public.panol_pedidos (escuela_id, estado, created_at desc);

create table if not exists public.panol_pedido_items (
  id           uuid primary key default gen_random_uuid(),
  escuela_id   uuid not null references public.escuelas(id) on delete cascade,
  pedido_id    uuid not null references public.panol_pedidos(id) on delete cascade,
  item_id      uuid references public.panol_items(id) on delete set null,
  descripcion  text not null,
  cantidad     numeric not null default 1,
  unidad       text
);
create index if not exists panol_pedido_items_pedido on public.panol_pedido_items (pedido_id);

-- 5) Seguridad: cada escuela ve y escribe lo suyo
alter table public.panol_items enable row level security;
alter table public.panol_movimientos enable row level security;
alter table public.panol_pedidos enable row level security;
alter table public.panol_pedido_items enable row level security;

do $$
declare t text;
begin
  foreach t in array array['panol_items', 'panol_movimientos', 'panol_pedidos', 'panol_pedido_items'] loop
    if not exists (select 1 from pg_policies where tablename = t and policyname = 'acceso_por_escuela') then
      execute format(
        'create policy "acceso_por_escuela" on public.%I for all using (escuela_id in (select public.mis_escuelas_ids())) with check (escuela_id in (select public.mis_escuelas_ids()))',
        t);
    end if;
  end loop;
end $$;
