-- Rol "Auxiliar" (personal auxiliar de la escuela), distinto de "Auxiliar de campo".
alter type public.app_role add value if not exists 'auxiliar';
