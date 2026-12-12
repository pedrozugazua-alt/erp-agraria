-- ══════════════════════════════════════════════════════════════════════
-- DOCUMENTOS DE VEHÍCULOS (seguro, cédula verde/azul, título, VTV,
-- carnet del chofer…) + bucket de storage privado "vehiculos".
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
-- ══════════════════════════════════════════════════════════════════════

create table if not exists public.vehiculo_documentos (
  id              uuid primary key default gen_random_uuid(),
  escuela_id      uuid not null references public.escuelas(id) on delete cascade,
  vehiculo_id     uuid not null references public.vehiculos(id) on delete cascade,
  tipo            text not null default 'otro',   -- seguro | cedula_verde | cedula_azul | titulo | vtv | carnet | otro
  titular         text,                            -- carnet: nombre del chofer · cédula azul: autorizado
  vencimiento     date,
  nombre_archivo  text not null,
  storage_path    text not null,
  content_type    text,
  tamano          bigint,
  created_at      timestamptz default now()
);
create index if not exists vehiculo_documentos_veh on public.vehiculo_documentos (vehiculo_id);
alter table public.vehiculo_documentos enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'vehiculo_documentos' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.vehiculo_documentos for all
      using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- Bucket privado (se ve con URL firmada). Ruta: <escuela_id>/<vehiculo_id>/<archivo>
insert into storage.buckets (id, name, public, file_size_limit)
  values ('vehiculos', 'vehiculos', false, 15728640)   -- 15 MB por archivo
  on conflict (id) do nothing;

drop policy if exists "vehiculos_read"   on storage.objects;
drop policy if exists "vehiculos_insert" on storage.objects;
drop policy if exists "vehiculos_delete" on storage.objects;

create policy "vehiculos_read" on storage.objects for select to authenticated
  using (bucket_id = 'vehiculos' and (storage.foldername(name))[1]::uuid in (select public.mis_escuelas_ids()));
create policy "vehiculos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'vehiculos' and (storage.foldername(name))[1]::uuid in (select public.mis_escuelas_ids()));
create policy "vehiculos_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'vehiculos' and (storage.foldername(name))[1]::uuid in (select public.mis_escuelas_ids()));
