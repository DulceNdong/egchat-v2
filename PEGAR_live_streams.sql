-- ══════════════════════════════════════════════════════════════════
-- TABLA live_streams — registro de directos en vivo
-- Pegar en Supabase SQL Editor → Run
-- ══════════════════════════════════════════════════════════════════

create table if not exists public.live_streams (
  id          uuid primary key default gen_random_uuid(),
  host_id     uuid not null references public.users(id) on delete cascade,
  title       text not null default 'Directo',
  is_active   boolean not null default true,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  viewer_count int not null default 0
);

-- Índice para buscar directos activos rápido
create index if not exists idx_live_streams_active
  on public.live_streams (is_active, started_at desc);

-- Solo directos de las últimas 24h
create index if not exists idx_live_streams_host
  on public.live_streams (host_id, is_active);

-- RLS: solo el dueño puede insertar/actualizar; todos los autenticados pueden leer
alter table public.live_streams enable row level security;

create policy "live_streams_select" on public.live_streams
  for select to authenticated using (true);

create policy "live_streams_insert" on public.live_streams
  for insert to authenticated with check (host_id = auth.uid());

create policy "live_streams_update" on public.live_streams
  for update to authenticated using (host_id = auth.uid());

create policy "live_streams_delete" on public.live_streams
  for delete to authenticated using (host_id = auth.uid());

-- ── Verificación (ejecutar después) ──────────────────────────────
select
  'tabla_existe'    as medida, 'SI' as valor
  where exists (select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'live_streams')
union all
select 'rls_activa', case when rowsecurity then 'SI' else 'NO' end
  from pg_tables where schemaname = 'public' and tablename = 'live_streams';
