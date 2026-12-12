-- ══════════════════════════════════════════════════════════════
-- RLS: permitir EDITAR y BORRAR ciclos, cursos y materias
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN
-- Idempotente.
--
-- Problema: estas tablas tenían sólo policy de SELECT, así que los
-- UPDATE/DELETE desde la app se bloqueaban en silencio (0 filas).
-- Esto agrega una policy "for all" por escuela (mismo criterio que el
-- resto del schema), habilitando crear/editar/borrar a los usuarios
-- de la escuela. El control de rol (directora/admin…) ya se hace en la app.
-- ══════════════════════════════════════════════════════════════

do $$
declare t text;
begin
  foreach t in array array['ciclos_lectivos', 'cursos', 'materias'] loop
    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'escritura_por_escuela'
    ) then
      execute format(
        'create policy "escritura_por_escuela" on public.%I
           for all
           using (escuela_id in (select public.mis_escuelas_ids()))
           with check (escuela_id in (select public.mis_escuelas_ids()))',
        t
      );
    end if;
  end loop;
end $$;

-- ══════════════════════════════════════════════════════════════
-- FIN — ahora editar/borrar ciclos, cursos y materias funciona.
-- ══════════════════════════════════════════════════════════════
