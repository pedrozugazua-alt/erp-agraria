-- ─────────────────────────────────────────────────────────────────
-- Módulo Punto de Venta
-- ARCA-ready: los campos comprobante_* se poblaron cuando se integre AFIP
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ventas (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id          UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  fecha               DATE NOT NULL DEFAULT CURRENT_DATE,

  -- Cliente (opcional)
  cliente_nombre      TEXT,
  cliente_apellido    TEXT,
  cliente_cuit_cuil   TEXT,

  -- Pago
  medio_pago          TEXT NOT NULL DEFAULT 'efectivo',
  -- efectivo | debito | credito | transferencia | mercado_pago | cuenta_corriente | otro

  -- Totales
  subtotal            NUMERIC(12,2) NOT NULL DEFAULT 0,
  descuento           NUMERIC(12,2)          DEFAULT 0,
  total               NUMERIC(12,2) NOT NULL DEFAULT 0,

  -- Estado
  estado              TEXT NOT NULL DEFAULT 'confirmada',
  -- confirmada | anulada | facturada

  -- ARCA / AFIP (a integrar)
  comprobante_tipo    TEXT,    -- factura_a | factura_b | factura_c | ticket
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

-- RLS
ALTER TABLE ventas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "escuela_ventas"      ON ventas      USING (escuela_id IN (SELECT escuela_id FROM perfiles_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_venta_items" ON venta_items USING (venta_id IN (SELECT id FROM ventas WHERE escuela_id IN (SELECT escuela_id FROM perfiles_roles WHERE user_id = auth.uid())));
