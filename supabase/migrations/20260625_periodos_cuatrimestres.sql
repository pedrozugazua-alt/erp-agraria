-- ══════════════════════════════════════════════════════════════
-- MIGRAR PERÍODOS: 3 Trimestres  →  2 Cuatrimestres
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente y SEGURO: no borra el 3° trimestre si ya tiene notas.
--
-- El régimen real son 2 cuatrimestres numéricos. Los ciclos viejos
-- quedaron con los 3 trimestres del default anterior; esto los pasa
-- a 1°/2° Cuatrimestre y elimina el 3° (solo si está vacío).
-- ══════════════════════════════════════════════════════════════

-- 1° Trimestre  →  1° Cuatrimestre (1 mar → 15 jul)
update public.periodos_evaluacion
set nombre    = '1° Cuatrimestre',
    fecha_fin = make_date(extract(year from fecha_inicio)::int, 7, 15)
where numero = 1 and nombre = '1° Trimestre';

-- 2° Trimestre  →  2° Cuatrimestre (16 jul → 15 dic)
update public.periodos_evaluacion
set nombre       = '2° Cuatrimestre',
    fecha_inicio = make_date(extract(year from fecha_inicio)::int, 7, 16),
    fecha_fin    = make_date(extract(year from fecha_inicio)::int, 12, 15)
where numero = 2 and nombre = '2° Trimestre';

-- 3° Trimestre: se elimina SOLO si no tiene calificaciones cargadas.
delete from public.periodos_evaluacion p
where p.numero = 3
  and p.nombre = '3° Trimestre'
  and not exists (
    select 1 from public.calificaciones c where c.periodo_id = p.id
  );

-- ── CHEQUEO ──────────────────────────────────────────────────
-- Si esta consulta devuelve filas, esos 3° trimestres NO se borraron
-- porque tienen notas. Decidí a mano: mover esas notas a un cuatri o
-- borrarlas antes de eliminar el período.
select p.id, p.ciclo_lectivo_id, count(*) as notas_cargadas
from public.periodos_evaluacion p
join public.calificaciones c on c.periodo_id = p.id
where p.numero = 3 and p.nombre = '3° Trimestre'
group by p.id, p.ciclo_lectivo_id;

-- ══════════════════════════════════════════════════════════════
-- FIN — verificá con: select nombre, numero, fecha_inicio, fecha_fin
--        from periodos_evaluacion order by ciclo_lectivo_id, numero;
-- ══════════════════════════════════════════════════════════════
