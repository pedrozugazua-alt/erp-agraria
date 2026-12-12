-- ══════════════════════════════════════════════════════════════════════
-- STOCK: permitir que la app lo actualice.
-- La tabla `stock` tenía RLS solo de LECTURA para los usuarios: cada ajuste
-- hecho desde la app (cargar ordeñe, postura, faena, salidas…) se descartaba
-- en silencio (0 filas) y el stock quedó congelado / negativo.
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN. Idempotente.
-- ══════════════════════════════════════════════════════════════════════
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'stock' and policyname = 'escritura_por_escuela') then
    create policy "escritura_por_escuela" on public.stock
      for all
      using (escuela_id in (select public.mis_escuelas_ids()))
      with check (escuela_id in (select public.mis_escuelas_ids()));
  end if;
end $$;
