CREATE TABLE IF NOT EXISTS public.chat_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  details text NOT NULL DEFAULT '',
  reason text NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'scam', 'harassment', 'other')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chat_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_reports_open ON public.chat_reports (status, created_at);

-- Compatible con instalaciones donde chat_reports ya existía antes de esta revisión.
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL;
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS details text NOT NULL DEFAULT '';
ALTER TABLE public.chat_reports DROP CONSTRAINT IF EXISTS chat_reports_reason_check;
ALTER TABLE public.chat_reports ADD CONSTRAINT chat_reports_reason_check CHECK (reason IN ('spam', 'inappropriate', 'scam', 'harassment', 'other'));
