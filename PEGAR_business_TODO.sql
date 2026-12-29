-- ═══════════════════════════════════════════════════════════════════
-- EGCHAT BUSINESS — SQL COMPLETO (Fases 2 + 5 + 6)
-- Estrategia: primero TODAS las tablas, luego TODAS las políticas.
-- Idempotente: IF NOT EXISTS + DO $$ en cada política.
-- ═══════════════════════════════════════════════════════════════════


-- ─────────────────────────────────────────────
-- PASO 1: CREAR TODAS LAS TABLAS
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

CREATE TABLE IF NOT EXISTS public.business_plans (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 TEXT        NOT NULL,
  description          TEXT,
  price_monthly        INTEGER     DEFAULT 0,
  price_yearly         INTEGER     DEFAULT 0,
  max_employees        INTEGER     DEFAULT 5,
  max_branches         INTEGER     DEFAULT 1,
  max_products         INTEGER     DEFAULT 100,
  max_operations_month INTEGER     DEFAULT 500,
  storage_mb           INTEGER     DEFAULT 500,
  modules_json         JSONB       DEFAULT '[]',
  is_active            BOOLEAN     DEFAULT true,
  trial_days           INTEGER     DEFAULT 14,
  created_at           TIMESTAMPTZ DEFAULT now(),
  updated_at           TIMESTAMPTZ DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public' AND table_name = 'business_plans'
      AND constraint_name = 'business_plans_name_key' AND constraint_type = 'UNIQUE'
  ) THEN
    ALTER TABLE public.business_plans ADD CONSTRAINT business_plans_name_key UNIQUE (name);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.business_companies (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id    UUID        REFERENCES public.users(id) ON DELETE RESTRICT,
  trade_name       TEXT        NOT NULL,
  legal_name       TEXT,
  slug             TEXT,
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
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_employees (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       UUID        REFERENCES public.business_companies(id) ON DELETE CASCADE,
  branch_id        UUID        REFERENCES public.business_branches(id),
  user_id          UUID        REFERENCES public.users(id) ON DELETE CASCADE,
  role             TEXT        NOT NULL DEFAULT 'employee'
                               CHECK (role IN ('owner','admin','branch_manager','sales','cashier','warehouse','accountant','employee','auditor')),
  permissions_json JSONB       DEFAULT '{}',
  status           TEXT        DEFAULT 'active'
                               CHECK (status IN ('active','suspended','inactive')),
  invited_at       TIMESTAMPTZ DEFAULT now(),
  joined_at        TIMESTAMPTZ,
  UNIQUE (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.business_modules (
  id          UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT    UNIQUE NOT NULL,
  name        TEXT    NOT NULL,
  description TEXT,
  category    TEXT,
  icon        TEXT,
  active      BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.business_company_modules (
  company_id UUID    REFERENCES public.business_companies(id) ON DELETE CASCADE,
  module_key TEXT    REFERENCES public.business_modules(key),
  enabled    BOOLEAN DEFAULT true,
  PRIMARY KEY (company_id, module_key)
);

CREATE TABLE IF NOT EXISTS public.business_operations (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID          REFERENCES public.business_companies(id) ON DELETE CASCADE,
  branch_id       UUID          REFERENCES public.business_branches(id),
  operation_type  TEXT          NOT NULL DEFAULT 'sale'
                                CHECK (operation_type IN ('sale','refund','expense','transfer','other')),
  amount          NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency        VARCHAR(10)   NOT NULL DEFAULT 'XAF',
  description     TEXT,
  status          TEXT          NOT NULL DEFAULT 'completed'
                                CHECK (status IN ('pending','completed','cancelled','failed')),
  metadata_json   JSONB         DEFAULT '{}',
  quantity        INTEGER       NOT NULL DEFAULT 1,
  customer_name   TEXT,
  notes           TEXT,
  created_by      UUID          REFERENCES public.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   DEFAULT now(),
  updated_at      TIMESTAMPTZ   DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_plan_assignments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID        REFERENCES public.business_companies(id) ON DELETE CASCADE,
  plan_id     UUID        REFERENCES public.business_plans(id),
  started_at  TIMESTAMPTZ DEFAULT now(),
  expires_at  TIMESTAMPTZ,
  trial       BOOLEAN     DEFAULT false,
  active      BOOLEAN     DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.business_catalog_items (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID          NOT NULL REFERENCES public.business_companies(id) ON DELETE CASCADE,
  name        TEXT          NOT NULL,
  description TEXT,
  price       NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency    VARCHAR(10)   NOT NULL DEFAULT 'XAF',
  category    TEXT,
  image_url   TEXT,
  available   BOOLEAN       NOT NULL DEFAULT true,
  unit        TEXT,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- FK de catalog_item en operations (si la tabla ya existía sin la columna)
ALTER TABLE public.business_operations
  ADD COLUMN IF NOT EXISTS catalog_item_id UUID REFERENCES public.business_catalog_items(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.business_branch_schedules (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id   UUID        NOT NULL REFERENCES public.business_branches(id) ON DELETE CASCADE,
  day_of_week VARCHAR(3)  NOT NULL,
  open_time   VARCHAR(5),
  close_time  VARCHAR(5),
  is_closed   BOOLEAN     NOT NULL DEFAULT false,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_biz_branch_day UNIQUE (branch_id, day_of_week)
);


-- ─────────────────────────────────────────────
-- PASO 2: ÍNDICES
-- ─────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_biz_ops_company
  ON public.business_operations(company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_biz_catalog_company
  ON public.business_catalog_items(company_id);

CREATE INDEX IF NOT EXISTS idx_biz_catalog_available
  ON public.business_catalog_items(company_id, available);

CREATE INDEX IF NOT EXISTS idx_biz_branch_sched_branch
  ON public.business_branch_schedules(branch_id);


-- ─────────────────────────────────────────────
-- PASO 3: ACTIVAR RLS EN TODAS LAS TABLAS
-- ─────────────────────────────────────────────

ALTER TABLE public.business_categories        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_plans             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_companies         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_applications      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_branches          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_employees         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_modules           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_company_modules   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_operations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_plan_assignments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_catalog_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_branch_schedules  ENABLE ROW LEVEL SECURITY;


-- ─────────────────────────────────────────────
-- PASO 4: POLÍTICAS RLS
-- (todas las tablas ya existen en este punto)
-- ─────────────────────────────────────────────

-- business_categories
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_categories' AND policyname='biz_cat_public_read') THEN
    CREATE POLICY "biz_cat_public_read" ON public.business_categories FOR SELECT USING (true);
  END IF;
END $$;

-- business_plans
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_plans' AND policyname='biz_plans_public_read') THEN
    CREATE POLICY "biz_plans_public_read" ON public.business_plans FOR SELECT USING (true);
  END IF;
END $$;

-- business_companies
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_companies' AND policyname='biz_co_read') THEN
    CREATE POLICY "biz_co_read" ON public.business_companies FOR SELECT
      USING (auth.uid() = owner_user_id OR (status = 'approved' AND is_public = true));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_companies' AND policyname='biz_co_insert') THEN
    CREATE POLICY "biz_co_insert" ON public.business_companies FOR INSERT
      WITH CHECK (auth.uid() = owner_user_id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_companies' AND policyname='biz_co_update') THEN
    CREATE POLICY "biz_co_update" ON public.business_companies FOR UPDATE
      USING (auth.uid() = owner_user_id)
      WITH CHECK (status NOT IN ('approved','rejected','suspended'));
  END IF;
END $$;

-- business_applications
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_applications' AND policyname='biz_app_read') THEN
    CREATE POLICY "biz_app_read" ON public.business_applications FOR SELECT USING (auth.uid() = user_id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_applications' AND policyname='biz_app_insert') THEN
    CREATE POLICY "biz_app_insert" ON public.business_applications FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- business_branches  (ahora business_employees ya existe)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_branches' AND policyname='biz_branch_read') THEN
    CREATE POLICY "biz_branch_read" ON public.business_branches FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_employees be
          WHERE be.company_id = business_branches.company_id
            AND be.user_id = auth.uid() AND be.status = 'active'
        )
        OR EXISTS (
          SELECT 1 FROM public.business_companies bc
          WHERE bc.id = business_branches.company_id
            AND bc.status = 'approved' AND bc.is_public = true
        )
      );
  END IF;
END $$;

-- business_employees
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_employees' AND policyname='biz_emp_read') THEN
    CREATE POLICY "biz_emp_read" ON public.business_employees FOR SELECT
      USING (
        user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.business_employees mgr
          WHERE mgr.company_id = business_employees.company_id
            AND mgr.user_id = auth.uid() AND mgr.role IN ('owner','admin') AND mgr.status = 'active'
        )
      );
  END IF;
END $$;

-- business_modules
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_modules' AND policyname='biz_mod_public_read') THEN
    CREATE POLICY "biz_mod_public_read" ON public.business_modules FOR SELECT USING (true);
  END IF;
END $$;

-- business_company_modules
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_company_modules' AND policyname='biz_comod_read') THEN
    CREATE POLICY "biz_comod_read" ON public.business_company_modules FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_employees be
          WHERE be.company_id = business_company_modules.company_id
            AND be.user_id = auth.uid() AND be.status = 'active'
        )
      );
  END IF;
END $$;

-- business_operations
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_operations' AND policyname='biz_ops_read') THEN
    CREATE POLICY "biz_ops_read" ON public.business_operations FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_employees be
          WHERE be.company_id = business_operations.company_id
            AND be.user_id = auth.uid() AND be.status = 'active'
        )
      );
  END IF;
END $$;

-- business_plan_assignments
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_plan_assignments' AND policyname='biz_plan_assign_read') THEN
    CREATE POLICY "biz_plan_assign_read" ON public.business_plan_assignments FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.business_companies bc
          WHERE bc.id = business_plan_assignments.company_id
            AND bc.owner_user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- business_catalog_items
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_catalog_items' AND policyname='biz_catalog_owner') THEN
    CREATE POLICY "biz_catalog_owner" ON public.business_catalog_items
      USING (company_id IN (SELECT id FROM public.business_companies WHERE owner_user_id = auth.uid()));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_catalog_items' AND policyname='biz_catalog_public_read') THEN
    CREATE POLICY "biz_catalog_public_read" ON public.business_catalog_items FOR SELECT
      USING (available = true AND company_id IN (
        SELECT id FROM public.business_companies WHERE status = 'approved' AND is_public = true
      ));
  END IF;
END $$;

-- business_branch_schedules
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_branch_schedules' AND policyname='biz_sched_owner') THEN
    CREATE POLICY "biz_sched_owner" ON public.business_branch_schedules
      USING (branch_id IN (
        SELECT bb.id FROM public.business_branches bb
        JOIN public.business_companies bc ON bc.id = bb.company_id
        WHERE bc.owner_user_id = auth.uid()
      ));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_branch_schedules' AND policyname='biz_sched_public_read') THEN
    CREATE POLICY "biz_sched_public_read" ON public.business_branch_schedules FOR SELECT
      USING (branch_id IN (
        SELECT bb.id FROM public.business_branches bb
        JOIN public.business_companies bc ON bc.id = bb.company_id
        WHERE bc.status = 'approved' AND bc.is_public = true
      ));
  END IF;
END $$;


-- ─────────────────────────────────────────────
-- PASO 5: DATOS INICIALES
-- ─────────────────────────────────────────────

INSERT INTO public.business_categories (name, icon, color, sort_order) VALUES
  ('Comercio / Tienda',          '🛍️', '#ec4899',  1),
  ('Restaurante / Alimentación', '🍽️', '#f97316',  2),
  ('Salud / Farmacia',           '💊', '#10b981',  3),
  ('Educación / Formación',      '📚', '#6366f1',  4),
  ('Transporte / Logística',     '🚗', '#f59e0b',  5),
  ('Tecnología / Informática',   '💻', '#3b82f6',  6),
  ('Construcción / Inmobiliaria','🏗️', '#78716c',  7),
  ('Belleza / Estética',         '💄', '#d946ef',  8),
  ('Hotelería / Turismo',        '🏨', '#0ea5e9',  9),
  ('Agricultura / Ganadería',    '🌱', '#22c55e', 10),
  ('Pesca / Acuicultura',        '🐟', '#06b6d4', 11),
  ('Medios / Comunicación',      '📺', '#8b5cf6', 12),
  ('Finanzas / Seguros',         '💰', '#eab308', 13),
  ('Servicios Profesionales',    '👔', '#64748b', 14),
  ('Artesanía / Cultura',        '🎨', '#f43f5e', 15),
  ('ONG / Asociación',           '🤝', '#14b8a6', 16),
  ('Otros',                      '⚡', '#94a3b8', 17)
ON CONFLICT DO NOTHING;

INSERT INTO public.business_plans
  (name, price_monthly, price_yearly, max_employees, max_branches, max_products, max_operations_month, storage_mb, trial_days)
VALUES
  ('Básico',       0,      0,     3,  1,   50,   200,   200, 14),
  ('Profesional',  5000,  50000, 10,  2,  500,  2000,  1000, 14),
  ('Business',    15000, 150000, 30,  5, 2000, 10000,  5000, 14),
  ('Corporativo', 35000, 350000,100, 20,10000, 50000, 20000, 30)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.business_modules (key, name, category, icon) VALUES
  ('dashboard',    'Tablero',        'analytics', '📊'),
  ('sales',        'Ventas',         'commerce',  '💰'),
  ('inventory',    'Inventario',     'commerce',  '📦'),
  ('customers',    'Clientes',       'crm',       '👥'),
  ('employees',    'Empleados',      'hr',        '👤'),
  ('finance',      'Finanzas',       'finance',   '💳'),
  ('reports',      'Reportes',       'analytics', '📈'),
  ('pos',          'Punto de Venta', 'commerce',  '🖥️'),
  ('reservations', 'Reservaciones',  'services',  '📅'),
  ('tables',       'Mesas',          'services',  '🍽️'),
  ('delivery',     'Delivery',       'services',  '🛵'),
  ('appointments', 'Citas',          'services',  '🗓️')
ON CONFLICT (key) DO NOTHING;


-- ─────────────────────────────────────────────
-- PASO 6: FUNCIÓN RPC
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.business_operations_summary(
  p_company_id UUID,
  p_start      TIMESTAMPTZ DEFAULT NULL,
  p_end        TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_revenue NUMERIC := 0;
  v_count   INTEGER := 0;
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN operation_type = 'sale' THEN amount ELSE 0 END), 0),
    COUNT(*)
  INTO v_revenue, v_count
  FROM public.business_operations
  WHERE company_id = p_company_id
    AND status = 'completed'
    AND (p_start IS NULL OR created_at >= p_start)
    AND (p_end   IS NULL OR created_at <= p_end);

  RETURN json_build_object('total_revenue', v_revenue, 'total_count', v_count);
END;
$$;


-- ═══════════════════════════════════════════════════════════════════
-- VERIFICACIÓN — deben aparecer 12 tablas business_*
-- ═══════════════════════════════════════════════════════════════════
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name LIKE 'business_%'
ORDER BY table_name;
