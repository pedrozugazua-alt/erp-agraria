-- Agrega destino_especial a movimientos para destinos internos no-entorno
-- (Kiosco, Comedor, Cooperadora, etc.)
ALTER TABLE movimientos ADD COLUMN IF NOT EXISTS destino_especial TEXT;
