-- ============================================================
-- Tambo — Pajuelas de inseminación + producto/dosis en tareas
-- Correr en el SQL Editor de Supabase
-- ============================================================

-- Inventario de pajuelas
CREATE TABLE IF NOT EXISTS tambo_pajuelas (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  escuela_id      UUID NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  entorno_id      UUID NOT NULL REFERENCES entornos(id) ON DELETE CASCADE,
  padre_nombre    TEXT NOT NULL,
  padre_codigo    TEXT,
  raza            TEXT,
  sexado          BOOLEAN NOT NULL DEFAULT FALSE,
  laboratorio     TEXT,
  dosis_stock     INTEGER,          -- cantidad de pajuelas disponibles
  codigo_pajuela  TEXT,             -- código interno / partida
  observaciones   TEXT,
  activa          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tambo_pajuelas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "escuela_select" ON tambo_pajuelas
  FOR SELECT USING (
    escuela_id IN (
      SELECT escuela_id FROM usuarios_roles WHERE usuario_id = auth.uid()
    )
  );
CREATE POLICY "escuela_insert" ON tambo_pajuelas
  FOR INSERT WITH CHECK (
    escuela_id IN (
      SELECT escuela_id FROM usuarios_roles WHERE usuario_id = auth.uid()
    )
  );
CREATE POLICY "escuela_update" ON tambo_pajuelas
  FOR UPDATE USING (
    escuela_id IN (
      SELECT escuela_id FROM usuarios_roles WHERE usuario_id = auth.uid()
    )
  );
CREATE POLICY "escuela_delete" ON tambo_pajuelas
  FOR DELETE USING (
    escuela_id IN (
      SELECT escuela_id FROM usuarios_roles WHERE usuario_id = auth.uid()
    )
  );

-- Vincular pajuela al registro de reproducción
ALTER TABLE tambo_reproduccion
  ADD COLUMN IF NOT EXISTS pajuela_id UUID REFERENCES tambo_pajuelas(id) ON DELETE SET NULL;

-- Producto y dosis al marcar una tarea como completada
ALTER TABLE tareas_programadas
  ADD COLUMN IF NOT EXISTS producto_aplicado TEXT,
  ADD COLUMN IF NOT EXISTS dosis_aplicada    TEXT;
