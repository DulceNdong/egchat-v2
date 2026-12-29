-- Crear tabla chat_reports con chat_id nullable (para reportes desde perfil sin chatId)
CREATE TABLE IF NOT EXISTS public.chat_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid REFERENCES public.chats(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  details text NOT NULL DEFAULT '',
  reason text NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'scam', 'harassment', 'other', 'comportamiento_inapropiado')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_reports_open ON public.chat_reports (status, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_reports_reported ON public.chat_reports (reported_user_id);

-- Si la tabla ya existía, aplicar cambios compatibles
ALTER TABLE public.chat_reports ALTER COLUMN chat_id DROP NOT NULL;
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL;
ALTER TABLE public.chat_reports ADD COLUMN IF NOT EXISTS details text NOT NULL DEFAULT '';
ALTER TABLE public.chat_reports DROP CONSTRAINT IF EXISTS chat_reports_reason_check;
ALTER TABLE public.chat_reports ADD CONSTRAINT chat_reports_reason_check CHECK (reason IN ('spam', 'inappropriate', 'scam', 'harassment', 'other', 'comportamiento_inapropiado'));
ALTER TABLE public.chat_reports DROP CONSTRAINT IF EXISTS chat_reports_status_check;
ALTER TABLE public.chat_reports ADD CONSTRAINT chat_reports_status_check CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed'));

-- Verificacion
SELECT 
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'chat_reports') 
    THEN 'tabla_existe: SI' ELSE 'tabla_existe: NO' END as resultado,
  COUNT(*) as total_reportes
FROM public.chat_reports;
