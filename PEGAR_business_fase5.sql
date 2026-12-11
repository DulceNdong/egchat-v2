-- ═══════════════════════════════════════════════════════════════════
-- EGCHAT BUSINESS — Phase 5: Catálogo de productos, Operaciones
-- Pegar en Supabase SQL Editor → Run
-- ═══════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────
-- TABLA: business_catalog_items
-- ─────────────────────────────────────────
create table if not exists public.business_catalog_items (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.business_companies(id) on delete cascade,
  name            text not null,
  description     text,
  price           numeric(14,2) not null default 0,
  currency        varchar(10) not null default 'XAF',
  category        text,
  image_url       text,
  available       boolean not null default true,
  unit            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_biz_catalog_company
  on public.business_catalog_items(company_id);

create index if not exists idx_biz_catalog_available
  on public.business_catalog_items(company_id, available);

-- RLS
alter table public.business_catalog_items enable row level security;

-- El dueño puede gestionar su catálogo
create policy "biz_catalog_owner" on public.business_catalog_items
  using (
    company_id in (
      select id from public.business_companies
      where owner_user_id = auth.uid()
    )
  );

-- Los ítems disponibles son públicos para lectura
create policy "biz_catalog_public_read" on public.business_catalog_items
  for select
  using (
    available = true
    and company_id in (
      select id from public.business_companies
      where status = 'approved' and is_public = true
    )
  );

-- ─────────────────────────────────────────
-- Columnas adicionales en business_operations
-- (ya creada en Fase 2 — solo añade si faltan)
-- ─────────────────────────────────────────
alter table public.business_operations
  add column if not exists catalog_item_id uuid references public.business_catalog_items(id) on delete set null,
  add column if not exists quantity        integer not null default 1,
  add column if not exists customer_name   text,
  add column if not exists notes          text,
  add column if not exists created_by     uuid references public.users(id) on delete set null;

-- ─────────────────────────────────────────
-- RPC: resumen de operaciones por empresa y periodo
-- ─────────────────────────────────────────
create or replace function public.business_operations_summary(
  p_company_id uuid,
  p_start      timestamptz default null,
  p_end        timestamptz default null
)
returns json
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_revenue numeric := 0;
  v_count   integer := 0;
begin
  select
    coalesce(sum(case when operation_type = 'sale' then amount else 0 end), 0),
    count(*)
  into v_revenue, v_count
  from public.business_operations
  where company_id = p_company_id
    and status = 'completed'
    and (p_start is null or created_at >= p_start)
    and (p_end   is null or created_at <= p_end);

  return json_build_object(
    'total_revenue', v_revenue,
    'total_count',   v_count
  );
end;
$$;

-- ─────────────────────────────────────────
-- VERIFICACIÓN (10 filas esperadas con valores > 0)
-- ─────────────────────────────────────────
select
  'catalog_table_exists'   as medida,
  case when exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_catalog_items'
  ) then 'SI' else 'NO' end as valor
union all
select
  'catalog_rls_enabled',
  case when relrowsecurity then 'SI' else 'NO' end
from pg_class
where relname = 'business_catalog_items'
union all
select
  'operations_catalog_col',
  case when exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'business_operations'
      and column_name = 'catalog_item_id'
  ) then 'SI' else 'NO' end
union all
select
  'operations_summary_fn',
  case when exists (
    select 1 from pg_proc
    where proname = 'business_operations_summary'
  ) then 'SI' else 'NO' end;
