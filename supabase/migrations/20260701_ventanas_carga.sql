-- ══════════════════════════════════════════════════════════════════════
-- VENTANAS DE CARGA DE NOTAS (control de dirección)
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Cada instancia de carga (1er/2do Avance y cada Cuatrimestre) tiene una
-- ventana `abierta` que administra la dirección. Los docentes solo pueden
-- cargar/editar notas de la instancia que esté abierta. Dirección/admin
-- ignoran el candado (control de rol en la app).
--
--   tipo='avance'       -> clave = instancia ('1er_avance' | '2do_avance')
--   tipo='cuatrimestre' -> clave = periodo_evaluacion.id (uuid como texto)
--
-- Default: todo CERRADO (fila ausente = cerrada). El seed de abajo abre la
-- instancia que esté en curso HOY para no bloquear la carga actual.
-- ══════════════════════════════════════════════════════════════════════

create table if not exists public.ventanas_carga (
  id                uuid primary key default gen_random_uuid(),
  escuela_id        uuid not null references public.escuelas(id) on delete cascade,
  ciclo_lectivo_id  uuid not null references public.ciclos_lectivos(id) on delete cascade,
  tipo              text not null check (tipo in ('avance', 'cuatrimestre')),
  clave             text not null,
  abierta           boolean not null default false,
  updated_at        timestamptz not null default now(),
  unique (ciclo_lectivo_id, tipo, clave)
);

create index if not exists ventanas_carga_escuela_ciclo
  on public.ventanas_carga (escuela_id, ciclo_lectivo_id);

alter table public.ventanas_carga enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'ventanas_carga' and policyname = 'acceso_por_escuela') then
    create policy "acceso_por_escuela" on public.ventanas_carga
      for all using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ── SEED: abrir la instancia en curso hoy (por fecha del cuatrimestre) ──
-- Cuatrimestre cuyo rango de fechas incluye hoy → abierto.
insert into public.ventanas_carga (escuela_id, ciclo_lectivo_id, tipo, clave, abierta)
select p.escuela_id, p.ciclo_lectivo_id, 'cuatrimestre', p.id::text, true
from public.periodos_evaluacion p
join public.ciclos_lectivos cl on cl.id = p.ciclo_lectivo_id and cl.activo
where current_date between coalesce(p.fecha_inicio, date '1900-01-01')
                      and coalesce(p.fecha_fin,   date '2999-12-31')
on conflict (ciclo_lectivo_id, tipo, clave) do nothing;

-- Avance correspondiente a ese cuatrimestre (numero 1 → 1er, numero 2 → 2do).
insert into public.ventanas_carga (escuela_id, ciclo_lectivo_id, tipo, clave, abierta)
select p.escuela_id, p.ciclo_lectivo_id, 'avance',
       case p.numero when 1 then '1er_avance' when 2 then '2do_avance' end, true
from public.periodos_evaluacion p
join public.ciclos_lectivos cl on cl.id = p.ciclo_lectivo_id and cl.activo
where p.numero in (1, 2)
  and current_date between coalesce(p.fecha_inicio, date '1900-01-01')
                      and coalesce(p.fecha_fin,   date '2999-12-31')
on conflict (ciclo_lectivo_id, tipo, clave) do nothing;

-- ══════════════════════════════════════════════════════════════════════
-- FIN — verificá con:
--   select tipo, clave, abierta from ventanas_carga order by tipo, clave;
-- ══════════════════════════════════════════════════════════════════════
