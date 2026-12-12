-- Adjuntos (facturas de proveedor / comprobantes) para movimientos de caja.
-- Varios archivos por movimiento. Correr en Supabase (SQL editor). Idempotente.

create table if not exists caja_adjuntos (
  id             uuid primary key default gen_random_uuid(),
  escuela_id     uuid not null references escuelas(id) on delete cascade,
  movimiento_id  uuid not null references caja_movimientos(id) on delete cascade,
  storage_path   text not null,
  nombre_archivo text not null,
  content_type   text,
  created_at     timestamptz not null default now()
);

create index if not exists idx_caja_adjuntos_mov on caja_adjuntos (movimiento_id);

alter table caja_adjuntos enable row level security;

drop policy if exists "escuela_caja_adjuntos" on caja_adjuntos;
create policy "escuela_caja_adjuntos" on caja_adjuntos
  using      (escuela_id in (select escuela_id from user_roles where user_id = auth.uid()))
  with check (escuela_id in (select escuela_id from user_roles where user_id = auth.uid()));

-- Bucket privado para los archivos (se sirven con URL firmada)
insert into storage.buckets (id, name, public)
  values ('comprobantes', 'comprobantes', false)
  on conflict (id) do nothing;

drop policy if exists "comprobantes_read"   on storage.objects;
drop policy if exists "comprobantes_insert" on storage.objects;
drop policy if exists "comprobantes_delete" on storage.objects;

create policy "comprobantes_read"   on storage.objects for select to authenticated using      (bucket_id = 'comprobantes');
create policy "comprobantes_insert" on storage.objects for insert to authenticated with check (bucket_id = 'comprobantes');
create policy "comprobantes_delete" on storage.objects for delete to authenticated using      (bucket_id = 'comprobantes');
