// EG MÚSICA — contexto del reproductor
// Reutiliza el singleton audioPlayer (expo-av) que ya usa el chat.
// Añade: cola de reproducción, gate de preview 30 s para no suscriptores,
// registro de reproducciones completas (base de regalías) y estado /me.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { audioPlayer } from '../hooks/useAudioPlayer';
import * as api from './api';
import type { MusicaTrack, MusicaMe, LocalDownload } from './types';

interface PlayerValue {
  track: MusicaTrack | null;
  queue: MusicaTrack[];
  playing: boolean;
  position: number;
  duration: number;
  progress: number;
  full: boolean;
  paywall: boolean;
  loading: boolean;
  me: MusicaMe | null;
  previewSeconds: number;
  playTrack: (track: MusicaTrack, queue?: MusicaTrack[]) => Promise<void>;
  playLocal: (d: LocalDownload) => Promise<void>;
  toggle: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seek: (ratio: number) => Promise<void>;
  dismissPaywall: () => void;
  refreshMe: () => Promise<void>;
}

const Ctx = createContext<PlayerValue | null>(null);

export const useMusicPlayer = (): PlayerValue => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useMusicPlayer debe usarse dentro de MusicPlayerProvider');
  return ctx;
};

export const MusicPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [track, setTrack] = useState<MusicaTrack | null>(null);
  const [queue, setQueue] = useState<MusicaTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [full, setFull] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<MusicaMe | null>(null);

  const trackRef = useRef<MusicaTrack | null>(null);
  const queueRef = useRef<MusicaTrack[]>([]);
  const uriRef = useRef('');
  const fullRef = useRef(false);
  const previewRef = useRef(30);
  const finishedRef = useRef(false);
  const lastPosRef = useRef(0);
  const durationRef = useRef(0);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api.getMe();
      setMe(m);
      if (m.previewSeconds > 0) previewRef.current = m.previewSeconds;
    } catch {}
  }, []);

  const playTrack = useCallback(async (t: MusicaTrack, q?: MusicaTrack[]) => {
    try {
      setLoading(true);
      setPaywall(false);
      const stream = await api.getStream(t.id);
      const merged: MusicaTrack = { ...t, ...(stream.track || {}), artist: stream.track?.artist || t.artist };
      trackRef.current = merged;
      queueRef.current = q && q.length ? q : [merged];
      fullRef.current = stream.full;
      if (stream.previewSeconds > 0) previewRef.current = stream.previewSeconds;
      uriRef.current = stream.url;
      finishedRef.current = false;
      lastPosRef.current = 0;
      durationRef.current = merged.duration_seconds || 0;
      setTrack(merged);
      setQueue(queueRef.current);
      setFull(stream.full);
      setPosition(0);
      setProgress(0);
      await audioPlayer.play(stream.url);
    } catch (e: any) {
      Alert.alert('EG Música', e?.message || 'No se pudo reproducir la canción');
    } finally {
      setLoading(false);
    }
  }, []);

  const playLocal = useCallback(async (d: LocalDownload) => {
    const t: MusicaTrack = {
      id: d.trackId,
      artist_id: d.artistId,
      title: d.title,
      cover_url: d.coverUrl,
      duration_seconds: d.durationSeconds,
      artist: { id: d.artistId, artist_name: d.artistName, photo_url: null },
    };
    trackRef.current = t;
    queueRef.current = [t];
    fullRef.current = true;
    uriRef.current = d.localUri;
    finishedRef.current = false;
    lastPosRef.current = 0;
    durationRef.current = d.durationSeconds || 0;
    setTrack(t);
    setQueue([t]);
    setFull(true);
    setPaywall(false);
    setPosition(0);
    setProgress(0);
    await audioPlayer.play(d.localUri);
  }, []);

  const toggle = useCallback(async () => {
    if (!uriRef.current) return;
    // Sin suscripción, reanudar tras el preview vuelve a mostrar el muro.
    if (!fullRef.current && lastPosRef.current >= previewRef.current - 0.3) {
      setPaywall(true);
      return;
    }
    await audioPlayer.play(uriRef.current);
  }, []);

  const next = useCallback(async () => {
    const q = queueRef.current;
    const t = trackRef.current;
    if (!t || !q.length) return;
    const i = q.findIndex((x) => x.id === t.id);
    if (i >= 0 && i < q.length - 1) await playTrack(q[i + 1], q);
  }, [playTrack]);

  const prev = useCallback(async () => {
    const q = queueRef.current;
    const t = trackRef.current;
    if (!t || !q.length) return;
    const i = q.findIndex((x) => x.id === t.id);
    if (i > 0) await playTrack(q[i - 1], q);
  }, [playTrack]);

  const seek = useCallback(async (ratio: number) => {
    if (!uriRef.current) return;
    let r = Math.max(0, Math.min(1, ratio));
    if (!fullRef.current && durationRef.current > 0) {
      r = Math.min(r, previewRef.current / durationRef.current);
      if (r * durationRef.current < previewRef.current - 0.5) setPaywall(false);
    }
    await audioPlayer.seek(r);
  }, []);

  const dismissPaywall = useCallback(() => setPaywall(false), []);

  useEffect(() => {
    void refreshMe();

    const unsubProgress = audioPlayer.onProgress((s) => {
      if (s.uri !== uriRef.current) return;
      setPosition(s.position);
      setDuration(s.duration);
      setProgress(s.progress);
      durationRef.current = s.duration || durationRef.current;
      lastPosRef.current = Math.max(lastPosRef.current, s.position);
      // Gate de 30 s: corta la reproducción y muestra el muro de planes.
      if (!fullRef.current && s.playing && s.position >= previewRef.current) {
        void audioPlayer.pause();
        setPaywall(true);
      }
    });

    const unsubStatus = audioPlayer.onStatus((isPlaying) => {
      setPlaying(isPlaying);
      if (isPlaying) return;
      // Reproducción completada: el singleton emite playing=false al terminar.
      const t = trackRef.current;
      const dur = durationRef.current;
      if (t && !finishedRef.current && dur > 0 && lastPosRef.current >= dur - 1.5) {
        finishedRef.current = true;
        void api.registerPlay(t.id, Math.round(lastPosRef.current), true);
        const q = queueRef.current;
        const i = q.findIndex((x) => x.id === t.id);
        if (i >= 0 && i < q.length - 1) void playTrack(q[i + 1], q);
      }
    });

    return () => {
      unsubProgress();
      unsubStatus();
      void audioPlayer.stop();
    };
  }, [playTrack, refreshMe]);

  const value: PlayerValue = {
    track, queue, playing, position, duration, progress, full, paywall, loading, me,
    previewSeconds: previewRef.current,
    playTrack, playLocal, toggle, next, prev, seek, dismissPaywall, refreshMe,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
