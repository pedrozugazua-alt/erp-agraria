-- ══════════════════════════════════════════════════════════════════════
-- INTERVENCIONES INSTITUCIONALES (por alumno)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente (se puede correr más de una vez).
--
-- Registro de lo que hace la escuela frente a una situación de un alumno
-- (inasistencias críticas, materias desaprobadas, convivencia, etc.):
-- quién intervino (uno o varios: directivo + EOE + preceptora…), cuándo,
-- el motivo, qué se hizo y qué se acordó.
-- ══════════════════════════════════════════════════════════════════════

create table if not exists public.intervenciones_alumno (
  id                   uuid primary key default gen_random_uuid(),
  escuela_id           uuid not null references public.escuelas(id) on delete cascade,
  alumno_id            uuid not null references public.alumnos(id) on delete cascade,
  ciclo_lectivo_id     uuid references public.ciclos_lectivos(id) on delete set null,
  fecha                date not null default current_date,
  motivo               text not null,          -- inasistencias | rendimiento | convivencia | salud | familiar | otro
  situacion            text,                   -- descripción de la situación
  acciones             text,                   -- qué se hizo
  acuerdos             text,                   -- acuerdos / próximos pasos
  seguimiento_fecha    date,                   -- cuándo revisar
  -- [{ "user_id": uuid, "nombre": "Apellido, Nombre", "rol": "directora" }]
  participantes        jsonb not null default '[]'::jsonb,
  otros_participantes  text,                   -- familia, externos (texto libre)
  acta_id              uuid references public.actas(id) on delete set null,
  registrado_por       uuid references auth.users(id) on delete set null,
  created_at           timestamptz default now(),
  updated_at           timestamptz default now()
);
create index if not exists intervenciones_alumno_alumno on public.intervenciones_alumno (alumno_id, fecha desc);
create index if not exists intervenciones_alumno_escuela on public.intervenciones_alumno (escuela_id, fecha desc);

alter table public.intervenciones_alumno enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'intervenciones_alumno' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.intervenciones_alumno for all
      using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;
