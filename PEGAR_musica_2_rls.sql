-- ══════════════════════════════════════════════════════════════════
-- PEGAR_musica_2_rls.sql
-- EG MÚSICA — 2/3: RLS y políticas de storage
-- Pegar DESPUÉS de PEGAR_musica_1_tablas.sql
--
-- Modelo de seguridad (igual que escuelas/fiscal):
--   · La app móvil usa la clave publishable (anon) SIN Supabase Auth.
--   · Catálogo público (artistas, canciones publicadas, planes): lectura anon.
--   · TODO lo demás (suscripciones, reproducciones, descargas, playlists,
--     seguidores, regalías) lo escribe el backend con la clave de servicio.
--   · Audio: bucket privado; el backend firma URLs de corta duración.
-- ══════════════════════════════════════════════════════════════════

-- ── Catálogo público ──────────────────────────────────────────────
ALTER TABLE public.musica_artists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "musica_artists_select_public" ON public.musica_artists;
CREATE POLICY "musica_artists_select_public" ON public.musica_artists
  FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.musica_tracks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "musica_tracks_select_published" ON public.musica_tracks;
CREATE POLICY "musica_tracks_select_published" ON public.musica_tracks
  FOR SELECT TO anon, authenticated USING (status = 'published');

ALTER TABLE public.musica_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "musica_plans_select_public" ON public.musica_plans;
CREATE POLICY "musica_plans_select_public" ON public.musica_plans
  FOR SELECT TO anon, authenticated USING (active = true);

-- ── Datos privados: solo backend (service role bypassa RLS) ───────
ALTER TABLE public.musica_subscriptions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_plays           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_downloads       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_playlists       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_playlist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_follows         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.musica_royalties       ENABLE ROW LEVEL SECURITY;

-- ── Storage: portadas públicas, audio solo por URL firmada ────────
DROP POLICY IF EXISTS "musica_covers_read_public" ON storage.objects;
CREATE POLICY "musica_covers_read_public" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'musica-covers');

-- Verificación: RLS activo en todas las tablas (10 filas, rowsecurity=true)
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public' AND tablename LIKE 'musica_%'
ORDER BY tablename;
