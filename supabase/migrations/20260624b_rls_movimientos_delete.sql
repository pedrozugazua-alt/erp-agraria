-- ══════════════════════════════════════════════════════════════
-- RLS: permitir BORRAR (y editar) movimientos
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- movimientos tenía sólo policy de SELECT + INSERT, así que borrar
-- desde la app se bloqueaba (0 filas). Esto habilita delete/update
-- a los usuarios de la escuela.
-- ══════════════════════════════════════════════════════════════

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'movimientos' and policyname = 'borrar_movimientos') then
    create policy "borrar_movimientos" on public.movimientos
      for delete using (escuela_id in (select public.mis_escuelas_ids()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'movimientos' and policyname = 'editar_movimientos') then
    create policy "editar_movimientos" on public.movimientos
      for update using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — ahora se pueden borrar/editar movimientos.
-- ══════════════════════════════════════════════════════════════
