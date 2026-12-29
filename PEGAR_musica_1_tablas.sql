-- ══════════════════════════════════════════════════════════════════
-- PEGAR_musica_1_tablas.sql
-- EG MÚSICA — Mini-app de streaming (1/3: tablas + planes + buckets)
-- Pegar en Supabase → SQL Editor (producción: fqfxtjnfhvpggssbymdn)
-- Idempotente: se puede pegar más de una vez sin error.
-- Tablas en public con prefijo musica_ (patrón de revenue_* / school_*).
-- ══════════════════════════════════════════════════════════════════

-- ── Artistas (registro desde la mini-app) ─────────────────────────
CREATE TABLE IF NOT EXISTS public.musica_artists (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  artist_name    TEXT NOT NULL,
  bio            TEXT,
  genres         TEXT[] NOT NULL DEFAULT '{}',
  photo_url      TEXT,
  cover_url      TEXT,
  links          JSONB NOT NULL DEFAULT '{}',
  verified       BOOLEAN NOT NULL DEFAULT false,
  follower_count INT NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Canciones (subidas por el propio artista) ─────────────────────
CREATE TABLE IF NOT EXISTS public.musica_tracks (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  artist_id        UUID NOT NULL REFERENCES public.musica_artists(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  album            TEXT,
  genre            TEXT,
  duration_seconds INT,
  cover_url        TEXT,
  audio_path       TEXT NOT NULL,
  audio_mime       TEXT,
  explicit         BOOLEAN NOT NULL DEFAULT false,
  status           TEXT NOT NULL DEFAULT 'published',  -- published | hidden | removed
  play_count       BIGINT NOT NULL DEFAULT 0,
  download_count   BIGINT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_musica_tracks_artist ON public.musica_tracks (artist_id);
CREATE INDEX IF NOT EXISTS idx_musica_tracks_status ON public.musica_tracks (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_musica_tracks_plays  ON public.musica_tracks (play_count DESC);

-- ── Planes de suscripción (XAF) ───────────────────────────────────
-- download_quota: -1 = ilimitadas. period_days: 0 = free.
CREATE TABLE IF NOT EXISTS public.musica_plans (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  price_xaf      INT NOT NULL,
  period_days    INT NOT NULL,
  download_quota INT NOT NULL,
  tagline        TEXT,
  sort           INT NOT NULL DEFAULT 0,
  active         BOOLEAN NOT NULL DEFAULT true
);

INSERT INTO public.musica_plans (id, name, price_xaf, period_days, download_quota, tagline, sort) VALUES
  ('weekly',      'Semanal',           500,   7,   10, 'Escucha completa + 10 descargas', 1),
  ('weekly_plus', 'Semanal Plus',      1000,  7,   25, 'Escucha completa + 25 descargas', 2),
  ('monthly',     'Mensual',           5000,  30,  100, 'Escucha completa + 100 descargas', 3),
  ('quarterly',   'Trimestral',        10000, 90,  300, 'Escucha completa + 300 descargas', 4),
  ('annual',      'Anual · Promo',     10000, 365, -1, 'Escucha completa + descargas ILIMITADAS', 5)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  price_xaf = EXCLUDED.price_xaf,
  period_days = EXCLUDED.period_days,
  download_quota = EXCLUDED.download_quota,
  tagline = EXCLUDED.tagline,
  sort = EXCLUDED.sort;

-- ── Suscripciones (pago con wallet EGPay + PIN, vía backend) ──────
CREATE TABLE IF NOT EXISTS public.musica_subscriptions (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plan_id         TEXT NOT NULL REFERENCES public.musica_plans(id),
  price_xaf       INT NOT NULL,
  starts_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at         TIMESTAMPTZ NOT NULL,
  download_quota  INT NOT NULL,
  downloads_used  INT NOT NULL DEFAULT 0,
  journal_id      UUID,
  status          TEXT NOT NULL DEFAULT 'active',   -- active | expired | refunded
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_musica_subs_user ON public.musica_subscriptions (user_id, ends_at DESC);

-- ── Reproducciones (base del reparto 75/25) ───────────────────────
CREATE TABLE IF NOT EXISTS public.musica_plays (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  track_id   UUID NOT NULL REFERENCES public.musica_tracks(id) ON DELETE CASCADE,
  artist_id  UUID NOT NULL REFERENCES public.musica_artists(id) ON DELETE CASCADE,
  seconds    INT NOT NULL DEFAULT 0,
  completed  BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_musica_plays_artist ON public.musica_plays (artist_id, created_at);
CREATE INDEX IF NOT EXISTS idx_musica_plays_track  ON public.musica_plays (track_id, created_at);

-- ── Descargas (cuota por suscripción; única por usuario/canción) ──
CREATE TABLE IF NOT EXISTS public.musica_downloads (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  track_id        UUID NOT NULL REFERENCES public.musica_tracks(id) ON DELETE CASCADE,
  artist_id       UUID NOT NULL REFERENCES public.musica_artists(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.musica_subscriptions(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, track_id)
);
CREATE INDEX IF NOT EXISTS idx_musica_downloads_artist ON public.musica_downloads (artist_id, created_at);

-- ── Playlists propias de cada usuario ─────────────────────────────
CREATE TABLE IF NOT EXISTS public.musica_playlists (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.musica_playlist_tracks (
  playlist_id UUID NOT NULL REFERENCES public.musica_playlists(id) ON DELETE CASCADE,
  track_id    UUID NOT NULL REFERENCES public.musica_tracks(id) ON DELETE CASCADE,
  position    INT NOT NULL DEFAULT 0,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (playlist_id, track_id)
);

-- ── Seguidores de artistas ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.musica_follows (
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  artist_id  UUID NOT NULL REFERENCES public.musica_artists(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, artist_id)
);

-- ── Regalías: 75% artistas / 25% plataforma ───────────────────────
-- weight = reproducciones completas × 1 + descargas × 3
CREATE TABLE IF NOT EXISTS public.musica_royalties (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  period     TEXT NOT NULL,                          -- '2027-01'
  artist_id  UUID NOT NULL REFERENCES public.musica_artists(id) ON DELETE CASCADE,
  plays      INT NOT NULL DEFAULT 0,
  downloads  INT NOT NULL DEFAULT 0,
  weight     NUMERIC NOT NULL DEFAULT 0,
  share_pct  NUMERIC NOT NULL DEFAULT 0,
  amount_xaf INT NOT NULL DEFAULT 0,
  journal_id UUID,
  status     TEXT NOT NULL DEFAULT 'pending',        -- pending | paid
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (period, artist_id)
);

-- ── Buckets de storage ────────────────────────────────────────────
-- musica-audio: PRIVADO (el backend firma URLs; preview 30 s en cliente)
-- musica-covers: público (portadas y fotos de artista)
INSERT INTO storage.buckets (id, name, public)
VALUES ('musica-audio', 'musica-audio', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('musica-covers', 'musica-covers', true)
ON CONFLICT (id) DO NOTHING;
