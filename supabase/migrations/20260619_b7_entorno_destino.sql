-- B7 — Enviar producción a otro entorno (ej: Tambo → Industria para queso/yogur)
--
-- 1) Nuevo destino de distribución: otro entorno de la escuela. Cuando una línea
--    de salida tiene entorno_destino_id, la producción sale del stock del entorno
--    origen y entra al stock del entorno receptor.
-- 2) Nuevo tipo de entorno "industria" para poder crear el entorno que recibe la
--    leche y produce queso/yogur.
--
-- ⚠️ Correr en el SQL editor de Supabase. El ALTER TYPE ... ADD VALUE no puede ir
--    dentro de una transacción que ya use el valor nuevo, por eso va PRIMERO y solo.

ALTER TYPE public.entorno_tipo ADD VALUE IF NOT EXISTS 'industria';

ALTER TABLE public.distribuciones
  ADD COLUMN IF NOT EXISTS entorno_destino_id UUID REFERENCES public.entornos(id);
