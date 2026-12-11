-- ═══════════════════════════════════════════════════════════════════
-- EGCHAT BUSINESS — Phase 6: Horarios de sucursales
-- Pegar en Supabase SQL Editor → Run
-- ═══════════════════════════════════════════════════════════════════

create table if not exists public.business_branch_schedules (
  id           uuid primary key default gen_random_uuid(),
  branch_id    uuid not null references public.business_branches(id) on delete cascade,
  day_of_week  varchar(3) not null,   -- mon,tue,wed,thu,fri,sat,sun
  open_time    varchar(5),             -- "08:00"
  close_time   varchar(5),             -- "18:00"
  is_closed    boolean not null default false,
  updated_at   timestamptz not null default now(),
  constraint uq_biz_branch_day unique (branch_id, day_of_week)
);

create index if not exists idx_biz_branch_sched_branch
  on public.business_branch_schedules(branch_id);

alter table public.business_branch_schedules enable row level security;

-- El dueño puede gestionar horarios de sus sucursales
create policy "biz_branch_sched_owner" on public.business_branch_schedules
  using (
    branch_id in (
      select bb.id
      from public.business_branches bb
      join public.business_companies bc on bc.id = bb.company_id
      where bc.owner_user_id = auth.uid()
    )
  );

-- Los horarios son públicos para lectura
create policy "biz_branch_sched_public_read" on public.business_branch_schedules
  for select
  using (
    branch_id in (
      select bb.id
      from public.business_branches bb
      join public.business_companies bc on bc.id = bb.company_id
      where bc.status = 'approved' and bc.is_public = true
    )
  );

-- ─────────────────────────────────────────
-- VERIFICACIÓN
-- ─────────────────────────────────────────
select
  'schedule_table_exists' as medida,
  case when exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'business_branch_schedules'
  ) then 'SI' else 'NO' end as valor
union all
select
  'schedule_rls_enabled',
  case when relrowsecurity then 'SI' else 'NO' end
from pg_class where relname = 'business_branch_schedules'
union all
select
  'unique_constraint_ok',
  case when exists (
    select 1 from pg_constraint
    where conname = 'uq_biz_branch_day'
  ) then 'SI' else 'NO' end;
