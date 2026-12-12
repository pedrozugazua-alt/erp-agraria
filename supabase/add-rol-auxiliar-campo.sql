-- Nuevo rol "Auxiliar de Campo" para asignar como responsable de entornos.
-- Correr en Supabase (SQL editor), como statement suelto (ADD VALUE no va dentro
-- de una transacción que luego use el valor). Idempotente.

ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'auxiliar_campo';
