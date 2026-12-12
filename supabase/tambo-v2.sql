-- ============================================================
-- Tambo v2 — Correr en el SQL Editor de Supabase
-- ============================================================

-- 1. Campos nuevos en tambo_animales (identificación + procedencia)
ALTER TABLE tambo_animales
  ADD COLUMN IF NOT EXISTS id_oficial   TEXT,
  ADD COLUMN IF NOT EXISTS procedencia  TEXT,
  ADD COLUMN IF NOT EXISTS biotopo      TEXT;  -- 'lechero', 'carne', 'doble_proposito'

-- 2. Campos nuevos en tambo_reproduccion (tacto + toro libre)
ALTER TABLE tambo_reproduccion
  ADD COLUMN IF NOT EXISTS toro_nombre      TEXT,
  ADD COLUMN IF NOT EXISTS tacto_fecha      DATE,
  ADD COLUMN IF NOT EXISTS tacto_resultado  TEXT;  -- 'preñada', 'vacia', 'pendiente'

-- 3. Campo resultado en tambo_sanidad (para tests brucelosis / tuberculosis)
ALTER TABLE tambo_sanidad
  ADD COLUMN IF NOT EXISTS resultado TEXT;

-- 4. Historial de pesadas por animal
CREATE TABLE IF NOT EXISTS tambo_pesadas (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  escuela_id    UUID NOT NULL,
  entorno_id    UUID NOT NULL,
  animal_id     UUID NOT NULL REFERENCES tambo_animales(id) ON DELETE CASCADE,
  fecha         DATE NOT NULL DEFAULT CURRENT_DATE,
  peso_kg       NUMERIC(7,1) NOT NULL,
  observaciones TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Protocolos IATF (Inseminación Artificial a Tiempo Fijo)
CREATE TABLE IF NOT EXISTS tambo_iatf_protocolos (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  escuela_id    UUID NOT NULL,
  entorno_id    UUID NOT NULL,
  nombre        TEXT NOT NULL,              -- ej. "IATF 2026"
  anio          INTEGER,
  -- Paso 1: D + BE (Dispositivo intravaginal + Benzoato de Estradiol)
  fecha_d0      DATE,
  -- Paso 2: RD + PG + CE + GCE (Retiro dispositivo + Prostaglandina + Cipionato + GCE)
  fecha_d8      DATE,
  -- Paso 3: IA (54 hs post-retiro)
  fecha_ia      DATE,
  observaciones TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Animales inscriptos en un protocolo IATF
CREATE TABLE IF NOT EXISTS tambo_iatf_animales (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  protocolo_id    UUID NOT NULL REFERENCES tambo_iatf_protocolos(id) ON DELETE CASCADE,
  animal_id       UUID NOT NULL REFERENCES tambo_animales(id) ON DELETE CASCADE,
  toro_nombre     TEXT,          -- ej. "NOCKOUT SEX", "MANDON"
  tipo_semen      TEXT,          -- 'convencional', 'sexado'
  tacto_fecha     DATE,
  tacto_resultado TEXT,          -- 'preñada', 'vacia', 'pendiente'
  observaciones   TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE tambo_pesadas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE tambo_iatf_protocolos  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tambo_iatf_animales    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tambo_pesadas_all"         ON tambo_pesadas;
DROP POLICY IF EXISTS "tambo_iatf_protocolos_all" ON tambo_iatf_protocolos;
DROP POLICY IF EXISTS "tambo_iatf_animales_all"   ON tambo_iatf_animales;

CREATE POLICY "tambo_pesadas_all"         ON tambo_pesadas         FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "tambo_iatf_protocolos_all" ON tambo_iatf_protocolos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "tambo_iatf_animales_all"   ON tambo_iatf_animales   FOR ALL USING (true) WITH CHECK (true);
