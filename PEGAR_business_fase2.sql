-- =============================================================
-- PEGAR_business_fase2.sql
-- Idempotente: IF NOT EXISTS en todo, sin DROP.
-- Seguro para re-pegar en Supabase SQL Editor.
-- =============================================================

-- ─────────────────────────────────────────────
-- 1. business_categories
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_categories (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  icon        TEXT,
  description TEXT,
  color       TEXT,
  active      BOOLEAN     DEFAULT true,
  sort_order  INTEGER     DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.business_categories ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_categories'
      AND policyname = 'public_read'
  ) THEN
    CREATE POLICY "public_read"
      ON public.business_categories
      FOR SELECT
      USING (true);
  END IF;
END $$;

INSERT INTO public.business_categories (name, icon, color, sort_order) VALUES
  ('Comercio / Tienda',          '🛍️',  '#ec4899',  1),
  ('Restaurante / Alimentación', '🍽️',  '#f97316',  2),
  ('Salud / Farmacia',           '💊',  '#10b981',  3),
  ('Educación / Formación',      '📚',  '#6366f1',  4),
  ('Transporte / Logística',     '🚗',  '#f59e0b',  5),
  ('Tecnología / Informática',   '💻',  '#3b82f6',  6),
  ('Construcción / Inmobiliaria','🏗️',  '#78716c',  7),
  ('Belleza / Estética',         '💄',  '#d946ef',  8),
  ('Hotelería / Turismo',        '🏨',  '#0ea5e9',  9),
  ('Agricultura / Ganadería',    '🌱',  '#22c55e', 10),
  ('Pesca / Acuicultura',        '🐟',  '#06b6d4', 11),
  ('Medios / Comunicación',      '📺',  '#8b5cf6', 12),
  ('Finanzas / Seguros',         '💰',  '#eab308', 13),
  ('Servicios Profesionales',    '👔',  '#64748b', 14),
  ('Artesanía / Cultura',        '🎨',  '#f43f5e', 15),
  ('ONG / Asociación',           '🤝',  '#14b8a6', 16),
  ('Otros',                      '⚡',  '#94a3b8', 17)
ON CONFLICT DO NOTHING;


-- ─────────────────────────────────────────────
-- 2. business_plans
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_plans (
  id                     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                   TEXT        NOT NULL,
  description            TEXT,
  price_monthly          INTEGER     DEFAULT 0,
  price_yearly           INTEGER     DEFAULT 0,
  max_employees          INTEGER     DEFAULT 5,
  max_branches           INTEGER     DEFAULT 1,
  max_products           INTEGER     DEFAULT 100,
  max_operations_month   INTEGER     DEFAULT 500,
  storage_mb             INTEGER     DEFAULT 500,
  modules_json           JSONB       DEFAULT '[]',
  is_active              BOOLEAN     DEFAULT true,
  trial_days             INTEGER     DEFAULT 14,
  created_at             TIMESTAMPTZ DEFAULT now(),
  updated_at             TIMESTAMPTZ DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name         = 'business_plans'
      AND constraint_name    = 'business_plans_name_key'
      AND constraint_type    = 'UNIQUE'
  ) THEN
    ALTER TABLE public.business_plans ADD CONSTRAINT business_plans_name_key UNIQUE (name);
  END IF;
END $$;

ALTER TABLE public.business_plans ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_plans'
      AND policyname = 'public_read'
  ) THEN
    CREATE POLICY "public_read"
      ON public.business_plans
      FOR SELECT
      USING (true);
  END IF;
END $$;

INSERT INTO public.business_plans
  (name, price_monthly, price_yearly, max_employees, max_branches, max_products, max_operations_month, storage_mb, trial_days)
VALUES
  ('Básico',      0,      0,     3,  1,   50,   200,   200, 14),
  ('Profesional', 5000,  50000, 10,  2,  500,  2000,  1000, 14),
  ('Business',   15000, 150000, 30,  5, 2000, 10000,  5000, 14),
  ('Corporativo',35000, 350000,100, 20,10000, 50000, 20000, 30)
ON CONFLICT (name) DO NOTHING;


-- ─────────────────────────────────────────────
-- 3. business_companies
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_companies (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id    UUID        REFERENCES public.users(id) ON DELETE RESTRICT,
  trade_name       TEXT        NOT NULL,
  legal_name       TEXT,
  category_id      UUID        REFERENCES public.business_categories(id),
  status           TEXT        NOT NULL DEFAULT 'draft'
                               CHECK (status IN ('draft','pending_review','in_review','pending_docs','approved','rejected','suspended','inactive')),
  plan_id          UUID        REFERENCES public.business_plans(id),
  city             TEXT,
  address          TEXT,
  phone            TEXT,
  email            TEXT,
  website          TEXT,
  logo_url         TEXT,
  cover_url        TEXT,
  description      TEXT,
  documents_json   JSONB       DEFAULT '[]',
  rejection_reason TEXT,
  is_public        BOOLEAN     DEFAULT false,
  verified         BOOLEAN     DEFAULT false,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now(),
  approved_at      TIMESTAMPTZ,
  approved_by      UUID        REFERENCES public.admin_users(id)
);

ALTER TABLE public.business_companies ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_companies'
      AND policyname = 'owner_read'
  ) THEN
    CREATE POLICY "owner_read"
      ON public.business_companies
      FOR SELECT
      USING (auth.uid() = owner_user_id OR (status = 'approved' AND is_public = true));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_companies'
      AND policyname = 'owner_insert'
  ) THEN
    CREATE POLICY "owner_insert"
      ON public.business_companies
      FOR INSERT
      WITH CHECK (auth.uid() = owner_user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_companies'
      AND policyname = 'owner_update'
  ) THEN
    CREATE POLICY "owner_update"
      ON public.business_companies
      FOR UPDATE
      USING (auth.uid() = owner_user_id)
      WITH CHECK (status NOT IN ('approved','rejected','suspended'));
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- 4. business_applications
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_applications (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID        REFERENCES public.users(id) ON DELETE CASCADE,
  company_id       UUID        REFERENCES public.business_companies(id),
  status           TEXT        NOT NULL DEFAULT 'submitted'
                               CHECK (status IN ('submitted','in_review','approved','rejected','needs_info')),
  application_data JSONB       DEFAULT '{}',
  admin_notes      TEXT,
  rejection_reason TEXT,
  submitted_at     TIMESTAMPTZ DEFAULT now(),
  reviewed_at      TIMESTAMPTZ,
  reviewed_by      UUID        REFERENCES public.admin_users(id)
);

ALTER TABLE public.business_applications ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_applications'
      AND policyname = 'user_read'
  ) THEN
    CREATE POLICY "user_read"
      ON public.business_applications
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_applications'
      AND policyname = 'user_insert'
  ) THEN
    CREATE POLICY "user_insert"
      ON public.business_applications
      FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- 5. business_branches
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_branches (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID        REFERENCES public.business_companies(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  city            TEXT,
  address         TEXT,
  phone           TEXT,
  manager_user_id UUID        REFERENCES public.users(id),
  is_main         BOOLEAN     DEFAULT false,
  active          BOOLEAN     DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.business_branches ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_branches'
      AND policyname = 'member_read'
  ) THEN
    CREATE POLICY "member_read"
      ON public.business_branches
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_employees be
          WHERE be.company_id = business_branches.company_id
            AND be.user_id    = auth.uid()
            AND be.status     = 'active'
        )
      );
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- 6. business_employees
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_employees (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID        REFERENCES public.business_companies(id) ON DELETE CASCADE,
  branch_id       UUID        REFERENCES public.business_branches(id),
  user_id         UUID        REFERENCES public.users(id) ON DELETE CASCADE,
  role            TEXT        NOT NULL DEFAULT 'employee'
                              CHECK (role IN ('owner','admin','branch_manager','sales','cashier','warehouse','accountant','employee','auditor')),
  permissions_json JSONB      DEFAULT '{}',
  status          TEXT        DEFAULT 'active'
                              CHECK (status IN ('active','suspended','inactive')),
  invited_at      TIMESTAMPTZ DEFAULT now(),
  joined_at       TIMESTAMPTZ,
  UNIQUE (company_id, user_id)
);

ALTER TABLE public.business_employees ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_employees'
      AND policyname = 'self_read'
  ) THEN
    CREATE POLICY "self_read"
      ON public.business_employees
      FOR SELECT
      USING (
        user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.business_employees mgr
          WHERE mgr.company_id = business_employees.company_id
            AND mgr.user_id    = auth.uid()
            AND mgr.role       IN ('owner','admin')
            AND mgr.status     = 'active'
        )
      );
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- 7. business_modules
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_modules (
  id          UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT    UNIQUE NOT NULL,
  name        TEXT    NOT NULL,
  description TEXT,
  category    TEXT,
  icon        TEXT,
  active      BOOLEAN DEFAULT true
);

ALTER TABLE public.business_modules ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_modules'
      AND policyname = 'public_read'
  ) THEN
    CREATE POLICY "public_read"
      ON public.business_modules
      FOR SELECT
      USING (true);
  END IF;
END $$;

INSERT INTO public.business_modules (key, name, category, icon) VALUES
  ('dashboard',    'Tablero',       'analytics', '📊'),
  ('sales',        'Ventas',        'commerce',  '💰'),
  ('inventory',    'Inventario',    'commerce',  '📦'),
  ('customers',    'Clientes',      'crm',       '👥'),
  ('employees',    'Empleados',     'hr',        '👤'),
  ('finance',      'Finanzas',      'finance',   '💳'),
  ('reports',      'Reportes',      'analytics', '📈'),
  ('pos',          'Punto de Venta','commerce',  '🖥️'),
  ('reservations', 'Reservaciones', 'services',  '📅'),
  ('tables',       'Mesas',         'services',  '🍽️'),
  ('delivery',     'Delivery',      'services',  '🛵'),
  ('appointments', 'Citas',         'services',  '🗓️')
ON CONFLICT (key) DO NOTHING;


-- ─────────────────────────────────────────────
-- 8. business_company_modules
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.business_company_modules (
  company_id UUID    REFERENCES public.business_companies(id) ON DELETE CASCADE,
  module_key TEXT    REFERENCES public.business_modules(key),
  enabled    BOOLEAN DEFAULT true,
  PRIMARY KEY (company_id, module_key)
);

ALTER TABLE public.business_company_modules ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'business_company_modules'
      AND policyname = 'member_read'
  ) THEN
    CREATE POLICY "member_read"
      ON public.business_company_modules
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_employees be
          WHERE be.company_id = business_company_modules.company_id
            AND be.user_id    = auth.uid()
            AND be.status     = 'active'
        )
      );
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- Verificación final
-- ─────────────────────────────────────────────
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name LIKE 'business_%'
ORDER BY table_name;
