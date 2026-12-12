-- Permite registrar partos directos sin servicio previo
ALTER TABLE porcinos_reproduccion ALTER COLUMN fecha_servicio DROP NOT NULL;
