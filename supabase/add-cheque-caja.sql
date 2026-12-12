-- Pago con cheque en la caja de cooperadora (gastos/compras/ventas).
-- Guarda número, banco y fecha de cobro (cheques diferidos).
-- Correr en Supabase (SQL editor). Idempotente.

alter table caja_movimientos
  add column if not exists cheque_numero      text,
  add column if not exists cheque_banco       text,
  add column if not exists cheque_fecha_cobro date;
