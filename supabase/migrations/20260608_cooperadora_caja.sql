-- ─────────────────────────────────────────────────────────────────
-- Módulo Cooperadora — Caja unificada
-- Un solo flujo para Venta / Gasto / Compra / Ingreso, multi-ítem,
-- con datos de contraparte (cliente o proveedor) y comprobante numerado.
-- Reemplaza conceptualmente a /ventas + /finanzas para la cooperadora.
-- ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS caja_movimientos (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id         UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,

  tipo               TEXT NOT NULL,        -- venta | ingreso (entran) · gasto | compra (salen)
  fecha              DATE NOT NULL DEFAULT CURRENT_DATE,

  -- Comprobante
  comprobante_clase  TEXT,                 -- remito | factura | recibo
  comprobante_numero TEXT,                 -- 0001-00000148

  -- Contraparte (cliente en venta/ingreso · proveedor en gasto/compra)
  contraparte_tipo     TEXT,               -- cliente | proveedor
  contraparte_nombre   TEXT,
  contraparte_apellido TEXT,
  contraparte_cuit     TEXT,
  contraparte_contacto TEXT,

  -- Pago
  medio_pago         TEXT NOT NULL DEFAULT 'efectivo',
  -- efectivo | transferencia | cuenta_corriente | tarjeta
  estado             TEXT NOT NULL DEFAULT 'pagado',
  -- cobrado | pagado | pendiente | anulado

  -- Totales
  subtotal           NUMERIC(12,2) NOT NULL DEFAULT 0,
  descuento          NUMERIC(12,2)          DEFAULT 0,
  total              NUMERIC(12,2) NOT NULL DEFAULT 0,

  entorno_id         UUID REFERENCES entornos(id),
  observaciones      TEXT,
  registrado_por     UUID REFERENCES auth.users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS caja_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movimiento_id    UUID NOT NULL REFERENCES caja_movimientos(id) ON DELETE CASCADE,
  producto_id      UUID REFERENCES productos(id),
  concepto         TEXT NOT NULL,
  cantidad         NUMERIC(12,3) NOT NULL DEFAULT 1,
  precio_unitario  NUMERIC(12,4) NOT NULL DEFAULT 0,
  subtotal         NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS caja_mov_escuela_fecha ON caja_movimientos(escuela_id, fecha DESC);
CREATE INDEX IF NOT EXISTS caja_items_mov         ON caja_items(movimiento_id);

-- RLS (mismo patrón que ventas)
ALTER TABLE caja_movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE caja_items       ENABLE ROW LEVEL SECURITY;

CREATE POLICY "escuela_caja_mov"   ON caja_movimientos USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_caja_items" ON caja_items       USING (movimiento_id IN (SELECT id FROM caja_movimientos WHERE escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid())));
