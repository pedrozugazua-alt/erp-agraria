-- ============================================================
-- Parrillero — Costos de lote
-- Correr en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE parrillero_lotes
  ADD COLUMN IF NOT EXISTS costo_pollos_bb  NUMERIC(12,2),   -- costo total de los pollos BB
  ADD COLUMN IF NOT EXISTS costo_sanitarios NUMERIC(12,2),   -- productos veterinarios / sanitarios
  ADD COLUMN IF NOT EXISTS costo_operario   NUMERIC(12,2),   -- mano de obra
  ADD COLUMN IF NOT EXISTS costo_transporte NUMERIC(12,2),   -- flete / transporte
  ADD COLUMN IF NOT EXISTS costo_otros      NUMERIC(12,2);   -- otros gastos
