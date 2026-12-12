-- ══════════════════════════════════════════════════════════════════════
-- Registro de quién y cuándo cambió el acceso de un usuario (revocar /
-- reactivar). Antes no quedaba rastro: no se podía saber quién revocó a quién.
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN. Idempotente.
-- ══════════════════════════════════════════════════════════════════════
alter table public.user_roles add column if not exists actualizado_at  timestamptz;
alter table public.user_roles add column if not exists actualizado_por uuid references auth.users(id) on delete set null;
