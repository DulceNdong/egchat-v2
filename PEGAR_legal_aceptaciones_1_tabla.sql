CREATE TABLE IF NOT EXISTS public.legal_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  document_id text NOT NULL CHECK (document_id IN ('terms', 'privacy')),
  version text NOT NULL,
  language text NOT NULL CHECK (language IN ('es', 'fr', 'en', 'zh')),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'app',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_id, version)
);
