-- ─────────────────────────────────────────────────────────────────
-- Módulo Industria / Sala de elaboración (agroindustria)
-- Transforma materia prima (recibida de otros entornos o comprada) +
-- insumos (frascos, tapas, azúcar…) en productos elaborados (dulces,
-- quesos, escabeches, conservas, caramelos de miel, miel envasada…).
--
-- - Recetas: plantillas reutilizables (rinde + insumos por batch).
-- - Elaboraciones: corridas reales → consumen del stock del entorno y
--   suman el producto elaborado al stock.
-- - Compras de insumos: se registran en la caja de cooperadora (tipo
--   compra) + entran al stock; NO necesitan tabla nueva.
--
-- IMPORTANTE: correr completo en el SQL Editor de Supabase.
-- ─────────────────────────────────────────────────────────────────

-- 1) Recetas (plantillas) ------------------------------------------------------
CREATE TABLE IF NOT EXISTS industria_recetas (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id         UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  entorno_id         UUID NOT NULL REFERENCES entornos(id) ON DELETE CASCADE,

  nombre             TEXT NOT NULL,                        -- "Dulce de leche", "Escabeche de berenjena"
  producto_resultante TEXT NOT NULL,                       -- qué produce, ej "Dulce de leche"
  unidad_resultante  TEXT NOT NULL DEFAULT 'unidades',     -- frascos, kg, unidades…
  rinde              NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (rinde > 0),  -- cuánto produce un batch
  observaciones      TEXT,
  activa             BOOLEAN NOT NULL DEFAULT true,

  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2) Insumos de cada receta (por un batch = rinde) ----------------------------
CREATE TABLE IF NOT EXISTS industria_receta_insumos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id    UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,  -- duplicado para RLS simple
  receta_id     UUID NOT NULL REFERENCES industria_recetas(id) ON DELETE CASCADE,

  insumo_nombre TEXT NOT NULL,                             -- "Leche", "Azúcar", "Frasco 500cc", "Tapa"
  producto_id   UUID REFERENCES productos(id),            -- si está en el catálogo/stock
  cantidad      NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  unidad        TEXT NOT NULL DEFAULT 'unidades'
);

-- 3) Elaboraciones (corridas reales) ------------------------------------------
CREATE TABLE IF NOT EXISTS industria_elaboraciones (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id          UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  entorno_id          UUID NOT NULL REFERENCES entornos(id) ON DELETE CASCADE,
  ciclo_lectivo_id    UUID REFERENCES ciclos_lectivos(id),
  receta_id           UUID REFERENCES industria_recetas(id) ON DELETE SET NULL,

  fecha               DATE NOT NULL DEFAULT CURRENT_DATE,
  producto_resultante TEXT NOT NULL,
  unidad              TEXT NOT NULL DEFAULT 'unidades',
  cantidad_producida  NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (cantidad_producida >= 0),
  costo_total         NUMERIC(14,2),                       -- opcional (suma de insumos)
  observaciones       TEXT,

  registrado_por      UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4) Insumos realmente consumidos en cada elaboración -------------------------
CREATE TABLE IF NOT EXISTS industria_elaboracion_insumos (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id     UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,  -- duplicado para RLS
  elaboracion_id UUID NOT NULL REFERENCES industria_elaboraciones(id) ON DELETE CASCADE,

  insumo_nombre  TEXT NOT NULL,
  producto_id    UUID REFERENCES productos(id),
  cantidad       NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  unidad         TEXT NOT NULL DEFAULT 'unidades',
  costo          NUMERIC(14,2)                             -- opcional
);

-- Índices
CREATE INDEX IF NOT EXISTS industria_recetas_entorno      ON industria_recetas(entorno_id);
CREATE INDEX IF NOT EXISTS industria_receta_insumos_receta ON industria_receta_insumos(receta_id);
CREATE INDEX IF NOT EXISTS industria_elab_entorno_fecha    ON industria_elaboraciones(entorno_id, fecha DESC);
CREATE INDEX IF NOT EXISTS industria_elab_insumos_elab     ON industria_elaboracion_insumos(elaboracion_id);

-- RLS por escuela (mismo patrón que el resto del sistema) ----------------------
ALTER TABLE industria_recetas               ENABLE ROW LEVEL SECURITY;
ALTER TABLE industria_receta_insumos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE industria_elaboraciones         ENABLE ROW LEVEL SECURITY;
ALTER TABLE industria_elaboracion_insumos   ENABLE ROW LEVEL SECURITY;

CREATE POLICY "escuela_industria_recetas"        ON industria_recetas
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_industria_receta_insumos" ON industria_receta_insumos
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_industria_elaboraciones"  ON industria_elaboraciones
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_industria_elab_insumos"   ON industria_elaboracion_insumos
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
