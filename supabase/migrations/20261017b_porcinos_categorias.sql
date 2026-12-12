-- ══════════════════════════════════════════════════════════════════════
-- PORCINOS: categorías que faltaban en el enum.
-- `porcinos_categoria` solo aceptaba madre/padre/padrillo/lechon/capón, pero
-- la app ofrecía Recría, Engorde y Reposición: elegirlas fallaba sin aviso y
-- el destete no podía pasar los lechones a Recría.
-- EJECUTAR EN: Supabase Dashboard → SQL Editor → New query → RUN. Idempotente.
-- ══════════════════════════════════════════════════════════════════════
alter type public.porcinos_categoria add value if not exists 'recria';
alter type public.porcinos_categoria add value if not exists 'engorde';
alter type public.porcinos_categoria add value if not exists 'reposicion';
