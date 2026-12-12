-- Una sola caja: vincular ventas de kiosco con la caja de cooperadora.
-- Cada venta del módulo Ventas crea un movimiento espejo en caja_movimientos,
-- referenciado por venta_id para poder anular/editar en conjunto.
-- Correr en Supabase (SQL editor). Idempotente.

alter table caja_movimientos
  add column if not exists venta_id uuid references ventas(id) on delete set null;

create index if not exists idx_caja_movimientos_venta_id
  on caja_movimientos (venta_id);
