// EG MÚSICA — capa de datos
// · Escrituras y dinero: backend /api/musica (JWT de EGChat, clave de servicio).
// · Catálogo público: lectura directa de Supabase (anon + RLS, patrón escuelas).
// · Biblioteca offline: archivos locales + metadatos en AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { getToken } from '../api';
import { supabase } from '../supabase';
import type {
  MusicaArtist, MusicaTrack, MusicaPlan, MusicaMe, MusicaPlaylist, MusicaRoyalty, LocalDownload,
} from './types';

const BASE = (() => {
  const url = (process.env.EXPO_PUBLIC_API_URL || '').trim();
  return (url || 'https://egchat-api-xlxj.onrender.com').replace(/\/$/, '');
})();

async function musicaFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      ...(opts.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opts.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw Object.assign(new Error(err.message || res.statusText), { status: res.status, body: err });
  }
  return res.json();
}

const TRACK_EMBED = '*, artist: musica_artists(id, artist_name, photo_url, verified)';

// ── Estado del usuario ────────────────────────────────────────────
export const getMe = (): Promise<MusicaMe> => musicaFetch('/api/musica/me');

export const getPlans = (): Promise<{ plans: MusicaPlan[] }> => musicaFetch('/api/musica/plans');

export const subscribe = (planId: string, pin: string, clientRef: string) =>
  musicaFetch<{ subscription: MusicaMe['subscription']; balance: number }>('/api/musica/subscribe', {
    method: 'POST',
    body: JSON.stringify({ plan_id: planId, pin, client_ref: clientRef }),
  });

// ── Artistas ──────────────────────────────────────────────────────
export const registerArtist = (form: FormData): Promise<{ artist: MusicaArtist }> =>
  musicaFetch('/api/musica/artist', { method: 'POST', body: form });

export const getArtistMe = (): Promise<{
  artist: MusicaArtist;
  tracks: MusicaTrack[];
  stats: { tracks: number; plays: number; downloads: number; followers: number };
  royalties: MusicaRoyalty[];
  earnings_paid: number;
}> => musicaFetch('/api/musica/artist/me');

export const getArtist = (id: string): Promise<{ artist: MusicaArtist; tracks: MusicaTrack[]; following: boolean }> =>
  musicaFetch(`/api/musica/artists/${id}`);

export const setFollow = (artistId: string, on: boolean): Promise<{ following: boolean; follower_count: number }> =>
  musicaFetch(`/api/musica/artists/${artistId}/follow`, { method: on ? 'POST' : 'DELETE' });

// ── Canciones ─────────────────────────────────────────────────────
export const uploadTrack = (form: FormData): Promise<{ track: MusicaTrack }> =>
  musicaFetch('/api/musica/tracks', { method: 'POST', body: form });

export const removeTrack = (id: string): Promise<{ ok: boolean }> =>
  musicaFetch(`/api/musica/tracks/${id}`, { method: 'DELETE' });

export const getStream = (id: string): Promise<{ url: string; full: boolean; previewSeconds: number; track: MusicaTrack }> =>
  musicaFetch(`/api/musica/tracks/${id}/stream`);

export const registerPlay = (id: string, seconds: number, completed: boolean): Promise<{ ok: boolean }> =>
  musicaFetch<{ ok: boolean }>(`/api/musica/tracks/${id}/play`, {
    method: 'POST',
    body: JSON.stringify({ seconds, completed }),
  }).catch(() => ({ ok: false }));

export const requestDownload = (id: string): Promise<{ url: string; track: MusicaTrack; remaining: number | null; alreadyOwned: boolean }> =>
  musicaFetch(`/api/musica/tracks/${id}/download`);

// ── Playlists ─────────────────────────────────────────────────────
export const getPlaylists = (): Promise<{ playlists: MusicaPlaylist[] }> =>
  musicaFetch('/api/musica/playlists');

export const createPlaylist = (name: string): Promise<{ playlist: MusicaPlaylist }> =>
  musicaFetch('/api/musica/playlists', { method: 'POST', body: JSON.stringify({ name }) });

export const getPlaylist = (id: string): Promise<{ playlist: MusicaPlaylist; tracks: MusicaTrack[] }> =>
  musicaFetch(`/api/musica/playlists/${id}`);

export const addToPlaylist = (playlistId: string, trackId: string): Promise<{ ok: boolean }> =>
  musicaFetch(`/api/musica/playlists/${playlistId}/tracks`, {
    method: 'POST',
    body: JSON.stringify({ track_id: trackId }),
  });

export const removeFromPlaylist = (playlistId: string, trackId: string): Promise<{ ok: boolean }> =>
  musicaFetch(`/api/musica/playlists/${playlistId}/tracks/${trackId}`, { method: 'DELETE' });

export const deletePlaylist = (id: string): Promise<{ ok: boolean }> =>
  musicaFetch(`/api/musica/playlists/${id}`, { method: 'DELETE' });

// ── Catálogo público (Supabase anon, RLS) ─────────────────────────
export async function getTrending(limit = 12): Promise<MusicaTrack[]> {
  const { data } = await supabase
    .from('musica_tracks').select(TRACK_EMBED)
    .eq('status', 'published')
    .order('play_count', { ascending: false })
    .limit(limit);
  return (data || []) as MusicaTrack[];
}

export async function getNewReleases(limit = 20): Promise<MusicaTrack[]> {
  const { data } = await supabase
    .from('musica_tracks').select(TRACK_EMBED)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data || []) as MusicaTrack[];
}

export async function getFeaturedArtists(limit = 12): Promise<MusicaArtist[]> {
  const { data } = await supabase
    .from('musica_artists').select('*')
    .order('follower_count', { ascending: false })
    .limit(limit);
  return (data || []) as MusicaArtist[];
}

export async function searchTracks(q: string, limit = 30): Promise<MusicaTrack[]> {
  const { data } = await supabase
    .from('musica_tracks').select(TRACK_EMBED)
    .eq('status', 'published')
    .ilike('title', `%${q}%`)
    .limit(limit);
  return (data || []) as MusicaTrack[];
}

export async function searchArtists(q: string, limit = 20): Promise<MusicaArtist[]> {
  const { data } = await supabase
    .from('musica_artists').select('*')
    .ilike('artist_name', `%${q}%`)
    .limit(limit);
  return (data || []) as MusicaArtist[];
}

export async function getTracksByGenre(genre: string, limit = 30): Promise<MusicaTrack[]> {
  const { data } = await supabase
    .from('musica_tracks').select(TRACK_EMBED)
    .eq('status', 'published')
    .eq('genre', genre)
    .order('play_count', { ascending: false })
    .limit(limit);
  return (data || []) as MusicaTrack[];
}

// ── Biblioteca offline ────────────────────────────────────────────
const MUSICA_DIR = `${FileSystem.documentDirectory}musica/`;
const LOCAL_KEY = 'egchat_musica_downloads';

const extForMime = (mime?: string | null): string => {
  const m = String(mime || '').toLowerCase();
  if (m.includes('mp4') || m.includes('m4a')) return 'm4a';
  if (m.includes('wav')) return 'wav';
  if (m.includes('ogg')) return 'ogg';
  if (m.includes('flac')) return 'flac';
  if (m.includes('webm')) return 'webm';
  return 'mp3';
};

export async function getLocalDownloads(): Promise<LocalDownload[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_KEY);
    const list: LocalDownload[] = raw ? JSON.parse(raw) : [];
    // Descartar entradas cuyo archivo ya no existe (p. ej. reinstalación).
    const kept: LocalDownload[] = [];
    for (const d of list) {
      const info = await FileSystem.getInfoAsync(d.localUri);
      if (info.exists) kept.push(d);
    }
    if (kept.length !== list.length) {
      await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(kept));
    }
    return kept;
  } catch {
    return [];
  }
}

export async function saveDownload(track: MusicaTrack, url: string): Promise<LocalDownload> {
  await FileSystem.makeDirectoryAsync(MUSICA_DIR, { intermediates: true });
  const localUri = `${MUSICA_DIR}${track.id}.${extForMime(track.audio_mime)}`;
  const res = await FileSystem.downloadAsync(url, localUri);
  if (res.status !== 200) {
    await FileSystem.deleteAsync(localUri, { idempotent: true });
    throw new Error('La descarga falló. Inténtalo de nuevo.');
  }
  const entry: LocalDownload = {
    trackId: track.id,
    title: track.title,
    artistId: track.artist_id,
    artistName: track.artist?.artist_name || 'Artista',
    coverUrl: track.cover_url,
    localUri,
    durationSeconds: track.duration_seconds,
    downloadedAt: new Date().toISOString(),
  };
  const list = await getLocalDownloads();
  const next = [entry, ...list.filter((d) => d.trackId !== track.id)];
  await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  return entry;
}

export async function removeLocalDownload(trackId: string): Promise<void> {
  const list = await getLocalDownloads();
  const entry = list.find((d) => d.trackId === trackId);
  if (entry) await FileSystem.deleteAsync(entry.localUri, { idempotent: true });
  await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(list.filter((d) => d.trackId !== trackId)));
}

export async function isDownloaded(trackId: string): Promise<boolean> {
  const list = await getLocalDownloads();
  return list.some((d) => d.trackId === trackId);
}

/** Pide la URL firmada (consume cuota si es nueva) y guarda el archivo local. */
export async function downloadForOffline(trackId: string): Promise<{
  entry: LocalDownload; remaining: number | null; alreadyOwned: boolean;
}> {
  const res = await requestDownload(trackId);
  const entry = await saveDownload(res.track, res.url);
  return { entry, remaining: res.remaining, alreadyOwned: res.alreadyOwned };
}
