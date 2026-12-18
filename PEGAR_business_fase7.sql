-- ═══════════════════════════════════════════════════════════════════
-- EGCHAT BUSINESS — Phase 7: Solicitudes de pago EGPay
-- Pegar en Supabase SQL Editor → Run
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.business_payment_requests (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       UUID          NOT NULL REFERENCES public.business_companies(id) ON DELETE CASCADE,
  owner_user_id    UUID          NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount           NUMERIC(14,2) NOT NULL,
  currency         VARCHAR(10)   NOT NULL DEFAULT 'XAF',
  concept          TEXT          NOT NULL,
  reference        TEXT,
  status           TEXT          NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending','paid','expired','cancelled')),
  paid_by_user_id  UUID          REFERENCES public.users(id) ON DELETE SET NULL,
  paid_at          TIMESTAMPTZ,
  journal_id       UUID,
  expires_at       TIMESTAMPTZ   NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_biz_pay_req_company
  ON public.business_payment_requests(company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_biz_pay_req_status
  ON public.business_payment_requests(status, expires_at);

ALTER TABLE public.business_payment_requests ENABLE ROW LEVEL SECURITY;

-- El dueño ve sus solicitudes
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_payment_requests' AND policyname='biz_pay_owner_read') THEN
    CREATE POLICY "biz_pay_owner_read" ON public.business_payment_requests FOR SELECT
      USING (owner_user_id = auth.uid());
  END IF;
END $$;

-- Cualquier usuario autenticado puede leer una solicitud por id (para pagar)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='business_payment_requests' AND policyname='biz_pay_public_read') THEN
    CREATE POLICY "biz_pay_public_read" ON public.business_payment_requests FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

-- Verificación
SELECT
  'tabla_creada' as medida,
  case when exists (
    select 1 from information_schema.tables
    where table_schema='public' and table_name='business_payment_requests'
  ) then 'SI' else 'NO' end as valor
UNION ALL
SELECT 'rls_activo',
  case when relrowsecurity then 'SI' else 'NO' end
  from pg_class where relname='business_payment_requests';
