-- ══════════════════════════════════════════════════════════════
-- PERMISOS POR ROL (matriz ver/editar por módulo)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Cada fila = qué puede ver/editar un rol en un módulo (ej: docente
-- puede VER entornos pero no EDITAR). Si no hay fila para (rol, modulo),
-- la app cae al default histórico (los arrays hardcodeados del nav).
-- Los roles directora/director_provincial/inspector NO se limitan acá
-- (siempre acceso total, para no quedar afuera por error).
-- ══════════════════════════════════════════════════════════════

create table if not exists public.rol_permisos (
  id           uuid primary key default gen_random_uuid(),
  escuela_id   uuid not null references public.escuelas(id) on delete cascade,
  rol          text not null,
  modulo       text not null,            -- key del módulo (= href sin la barra, ej "entornos")
  puede_ver    boolean not null default false,
  puede_editar boolean not null default false,
  updated_at   timestamptz default now(),
  created_at   timestamptz default now(),
  unique (escuela_id, rol, modulo)
);

create index if not exists rol_permisos_escuela_rol on public.rol_permisos (escuela_id, rol);

alter table public.rol_permisos enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'rol_permisos' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.rol_permisos
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — ya podés configurar permisos por rol.
-- ══════════════════════════════════════════════════════════════
