-- Agrega destino_especial a distribuciones para kiosco, cooperadora, etc.
ALTER TABLE distribuciones ADD COLUMN IF NOT EXISTS destino_especial TEXT;
