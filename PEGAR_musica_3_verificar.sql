-- ══════════════════════════════════════════════════════════════════
-- PEGAR_musica_3_verificar.sql
-- EG MÚSICA — 3/3: verificación tras pegar 1 y 2
-- ══════════════════════════════════════════════════════════════════

-- Planes sembrados (deben salir 5)
SELECT id, name, price_xaf, period_days, download_quota, tagline
FROM public.musica_plans ORDER BY sort;

-- Buckets (musica-audio privado, musica-covers público)
SELECT id, name, public FROM storage.buckets
WHERE id IN ('musica-audio', 'musica-covers');

-- Tablas (deben salir 10)
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' AND tablename LIKE 'musica_%'
ORDER BY tablename;

-- Estado general (todo en 0 al inicio)
SELECT
  (SELECT COUNT(*) FROM public.musica_artists)       AS artistas,
  (SELECT COUNT(*) FROM public.musica_tracks)        AS canciones,
  (SELECT COUNT(*) FROM public.musica_subscriptions) AS suscripciones,
  (SELECT COUNT(*) FROM public.musica_plays)         AS reproducciones,
  (SELECT COUNT(*) FROM public.musica_downloads)     AS descargas,
  (SELECT COUNT(*) FROM public.musica_royalties)     AS regalias;
