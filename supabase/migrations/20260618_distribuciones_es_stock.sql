-- ─────────────────────────────────────────────────────────────────
-- FIX CRÍTICO: la tabla `distribuciones` tiene un TRIGGER que referencia
-- `new.es_stock`, pero la columna `es_stock` no existe (drift de schema).
-- Resultado: TODO insert de salida fallaba con
--   "record \"new\" has no field \"es_stock\""
-- y la salida se perdía. Esto agrega la columna que el trigger espera.
--
-- Correr en el SQL Editor de Supabase. Es seguro e idempotente.
-- ─────────────────────────────────────────────────────────────────

ALTER TABLE distribuciones ADD COLUMN IF NOT EXISTS es_stock BOOLEAN NOT NULL DEFAULT false;
