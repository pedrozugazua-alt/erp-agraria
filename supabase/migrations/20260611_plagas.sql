-- ─────────────────────────────────────────────────────────────────
-- Módulo Control de Plagas / Roedores
-- Trampas (estaciones de cebo con QR), inspecciones, cuevas y hallazgos.
-- Pensado para que lo carguen operadores en el campo, con pines en el
-- mapa de la escuela y un dashboard de tendencia de consumo de veneno.
--
-- IMPORTANTE: correr este archivo completo en el SQL Editor de Supabase.
-- El paso 1 (ALTER TYPE) agrega un valor al enum de roles; si Postgres se
-- queja de "ALTER TYPE ... ADD VALUE cannot run inside a transaction",
-- ejecutá esa línea sola primero y después el resto.
-- ─────────────────────────────────────────────────────────────────

-- 1) Rol nuevo: operador de plagas (solo usa este módulo)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operador_plagas';

-- 2) Trampas / estaciones de cebo ---------------------------------------------
CREATE TABLE IF NOT EXISTS plagas_trampas (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id         UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,

  codigo             TEXT NOT NULL,                       -- código corto legible para la etiqueta, ej: T-001
  descripcion_lugar  TEXT,                                -- "depósito de alimentos", "galpón tambo", etc.
  lat                NUMERIC,                             -- pin en el mapa
  lng                NUMERIC,

  fecha_colocacion   DATE NOT NULL DEFAULT CURRENT_DATE,
  tipo_veneno        TEXT,                                -- cebo/veneno colocado inicialmente
  cantidad_inicial   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cantidad_inicial >= 0),  -- gramos/dosis

  estado             TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','inactiva')),

  registrado_por     UUID REFERENCES auth.users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (escuela_id, codigo)
);

-- 3) Inspecciones / visitas a cada trampa -------------------------------------
CREATE TABLE IF NOT EXISTS plagas_inspecciones (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id           UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,  -- duplicado para RLS simple
  trampa_id            UUID NOT NULL REFERENCES plagas_trampas(id) ON DELETE CASCADE,

  fecha                DATE NOT NULL DEFAULT CURRENT_DATE,
  comio_veneno         TEXT NOT NULL DEFAULT 'no' CHECK (comio_veneno IN ('si','no','parcial')),
  cantidad_consumida   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cantidad_consumida >= 0),  -- estimado
  cantidad_repuesta    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cantidad_repuesta >= 0),
  tipo_veneno_repuesto TEXT,
  observaciones        TEXT,

  registrado_por       UUID REFERENCES auth.users(id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4) Cuevas / madrigueras -----------------------------------------------------
CREATE TABLE IF NOT EXISTS plagas_cuevas (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id          UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,

  lat                 NUMERIC,
  lng                 NUMERIC,
  descripcion         TEXT,
  fecha_deteccion     DATE NOT NULL DEFAULT CURRENT_DATE,
  estado              TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','inactiva')),
  fecha_cambio_estado DATE,                               -- cuándo pasó de activa a inactiva

  registrado_por      UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5) Hallazgos de roedores (ratas muertas / avistamientos) --------------------
CREATE TABLE IF NOT EXISTS plagas_hallazgos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escuela_id      UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,

  lat             NUMERIC,
  lng             NUMERIC,
  fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
  cantidad        INTEGER NOT NULL DEFAULT 1 CHECK (cantidad >= 0),
  tipo            TEXT NOT NULL DEFAULT 'muerta' CHECK (tipo IN ('muerta','viva')),
  observaciones   TEXT,

  registrado_por  UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para las consultas más usadas
CREATE INDEX IF NOT EXISTS plagas_trampas_escuela    ON plagas_trampas(escuela_id);
CREATE INDEX IF NOT EXISTS plagas_insp_trampa_fecha  ON plagas_inspecciones(trampa_id, fecha DESC);
CREATE INDEX IF NOT EXISTS plagas_insp_escuela_fecha ON plagas_inspecciones(escuela_id, fecha DESC);
CREATE INDEX IF NOT EXISTS plagas_cuevas_escuela     ON plagas_cuevas(escuela_id);
CREATE INDEX IF NOT EXISTS plagas_hallazgos_escuela  ON plagas_hallazgos(escuela_id, fecha DESC);

-- RLS: acceso por escuela (mismo patrón que el resto del sistema) -------------
ALTER TABLE plagas_trampas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE plagas_inspecciones  ENABLE ROW LEVEL SECURITY;
ALTER TABLE plagas_cuevas        ENABLE ROW LEVEL SECURITY;
ALTER TABLE plagas_hallazgos     ENABLE ROW LEVEL SECURITY;

CREATE POLICY "escuela_plagas_trampas"      ON plagas_trampas
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_plagas_inspecciones" ON plagas_inspecciones
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_plagas_cuevas"       ON plagas_cuevas
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "escuela_plagas_hallazgos"    ON plagas_hallazgos
  USING (escuela_id IN (SELECT escuela_id FROM user_roles WHERE user_id = auth.uid()));
