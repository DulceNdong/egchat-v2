-- ══════════════════════════════════════════════════════════════════
-- FIX live_streams: el id no tiene default uuid — añadirlo
-- Pegar en Supabase SQL Editor → Run
-- ══════════════════════════════════════════════════════════════════

-- 1. Asegurar que la extensión pgcrypto está activa (gen_random_uuid)
create extension if not exists pgcrypto;

-- 2. Poner el default que faltaba en la columna id
alter table public.live_streams
  alter column id set default gen_random_uuid();

-- 3. Verificación
select
  column_name,
  column_default,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name   = 'live_streams'
  and column_name  = 'id';
