-- ══════════════════════════════════════════════════════════════
-- EJECUTAR ESTO EN: Supabase Dashboard → SQL Editor → New query
-- Copiá todo, pegá, y presioná RUN
-- ══════════════════════════════════════════════════════════════

-- 1. TABLAS DE VENTAS (módulo kiosco/punto de venta)
CREATE TABLE IF NOT EXISTS ventas (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id          UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  fecha               DATE NOT NULL DEFAULT CURRENT_DATE,
  cliente_nombre      TEXT,
  cliente_apellido    TEXT,
  cliente_cuit_cuil   TEXT,
  medio_pago          TEXT NOT NULL DEFAULT 'efectivo',
  subtotal            NUMERIC(12,2) NOT NULL DEFAULT 0,
  descuento           NUMERIC(12,2)          DEFAULT 0,
  total               NUMERIC(12,2) NOT NULL DEFAULT 0,
  estado              TEXT NOT NULL DEFAULT 'confirmada',
  comprobante_tipo    TEXT,
  comprobante_numero  TEXT,
  comprobante_cae     TEXT,
  comprobante_vto_cae DATE,
  comprobante_pdf_url TEXT,
  observaciones       TEXT,
  registrado_por      UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS venta_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venta_id         UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id      UUID REFERENCES productos(id),
  producto_nombre  TEXT NOT NULL,
  descripcion      TEXT,
  entorno_id       UUID REFERENCES entornos(id),
  cantidad         NUMERIC(12,3) NOT NULL,
  unidad_medida    TEXT NOT NULL DEFAULT 'un',
  precio_unitario  NUMERIC(12,4) NOT NULL DEFAULT 0,
  subtotal         NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ventas_escuela_fecha ON ventas(escuela_id, fecha DESC);
CREATE INDEX IF NOT EXISTS venta_items_venta    ON venta_items(venta_id);

ALTER TABLE ventas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='ventas' AND policyname='escuela_ventas') THEN
    CREATE POLICY "escuela_ventas" ON ventas USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='venta_items' AND policyname='escuela_venta_items') THEN
    CREATE POLICY "escuela_venta_items" ON venta_items USING (venta_id IN (SELECT id FROM ventas WHERE escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid())));
  END IF;
END $$;

-- 2. COLUMNA destino_especial EN movimientos (kiosco, comedor, etc.)
ALTER TABLE movimientos ADD COLUMN IF NOT EXISTS destino_especial TEXT;

-- 3. COLUMNA destino_especial EN distribuciones
ALTER TABLE distribuciones ADD COLUMN IF NOT EXISTS destino_especial TEXT;

-- 4. PRECIO en movimientos
ALTER TABLE movimientos ADD COLUMN IF NOT EXISTS precio_unitario NUMERIC(12,4);

-- 5. PARTO DIRECTO sin servicio previo en porcinos
ALTER TABLE porcinos_reproduccion ALTER COLUMN fecha_servicio DROP NOT NULL;

-- ══════════════════════════════════════════════════════════════
-- FIN — si no hay errores rojos, ya está todo listo!
-- ══════════════════════════════════════════════════════════════
