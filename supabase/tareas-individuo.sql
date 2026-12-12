-- ============================================================
-- Tareas — vincular al individuo (animal / lote)
-- Correr en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE tareas_programadas
  ADD COLUMN IF NOT EXISTS individuo_id   UUID,
  ADD COLUMN IF NOT EXISTS individuo_tipo TEXT;
-- individuo_tipo: 'tambo_animal' | 'parrillero_lote' | 'porcino_animal' | etc.

CREATE INDEX IF NOT EXISTS idx_tareas_individuo_id ON tareas_programadas(individuo_id)
  WHERE individuo_id IS NOT NULL;
