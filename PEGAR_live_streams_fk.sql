-- ══════════════════════════════════════════════════════════════════
-- FIX live_streams: corregir FK host_id
-- Pegar en Supabase SQL Editor → Run
-- ══════════════════════════════════════════════════════════════════

-- 1. Quitar la FK actual que falla
alter table public.live_streams
  drop constraint if exists live_streams_host_id_fkey;

-- 2. Recrearla apuntando a auth.users en vez de public.users
--    (el JWT de Supabase usa auth.users, no public.users)
alter table public.live_streams
  add constraint live_streams_host_id_fkey
  foreign key (host_id)
  references auth.users(id)
  on delete cascade;

-- 3. Verificación
select
  tc.constraint_name,
  ccu.table_schema || '.' || ccu.table_name as referencias
from information_schema.table_constraints tc
join information_schema.constraint_column_usage ccu
  on tc.constraint_name = ccu.constraint_name
where tc.table_name = 'live_streams'
  and tc.constraint_type = 'FOREIGN KEY';
