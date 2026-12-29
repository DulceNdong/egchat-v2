-- ══════════════════════════════════════════════════════════════════
-- PEGAR_fiscal_04_admin_bucket.sql
-- Pegar en Supabase → SQL Editor (producción: fqfxtjnfhvpggssbymdn)
--
-- 1) Bucket privado `fiscal-documentos` (subida de documentos del
--    portal empresarial; el backend firma las URLs con service role).
-- 2) Rol `fiscal_admin_central` para el teléfono 555570323.
--
-- Listo para pegar: no hay placeholders. La coincidencia del teléfono
-- ignora prefijos/espacios (compara los últimos 9 dígitos).
-- ══════════════════════════════════════════════════════════════════

-- ── 1. Bucket privado ─────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('fiscal-documentos', 'fiscal-documentos', false)
ON CONFLICT (id) DO NOTHING;

-- ── 2. Rol admin central ──────────────────────────────────────────
INSERT INTO fiscal.user_roles (user_id, role)
SELECT u.id, 'fiscal_admin_central'
FROM public.users u
WHERE right(regexp_replace(u.phone, '\D', '', 'g'), 9) = '555570323'
  AND NOT EXISTS (
    SELECT 1 FROM fiscal.user_roles r
    WHERE r.user_id = u.id
      AND r.role = 'fiscal_admin_central'
  )
LIMIT 1;

-- ── 3. Verificación ───────────────────────────────────────────────
SELECT id, name, public FROM storage.buckets WHERE id = 'fiscal-documentos';
SELECT r.user_id, u.phone, u.full_name, r.role
FROM fiscal.user_roles r
JOIN public.users u ON u.id = r.user_id
WHERE r.role = 'fiscal_admin_central';