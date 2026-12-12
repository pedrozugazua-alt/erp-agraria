-- Agrega precio unitario y monto total a movimientos
ALTER TABLE movimientos ADD COLUMN IF NOT EXISTS precio_unitario NUMERIC(12,4);
ALTER TABLE movimientos ADD COLUMN IF NOT EXISTS monto_total NUMERIC(12,2) GENERATED ALWAYS AS (cantidad * COALESCE(precio_unitario, 0)) STORED;
