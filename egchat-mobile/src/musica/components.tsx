// EG MÚSICA — componentes compartidos y lenguaje visual
// Estética profesional oscura con el verde EGChat como acento.

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator, Modal, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { toast } from '../components/Toast';
import { useMusicPlayer } from './playerContext';
import * as api from './api';
import type { MusicaTrack, MusicaArtist, MusicaPlaylist } from './types';

export const GENRES = [
  'Afrobeat', 'Hip-Hop', 'R&B', 'Pop', 'Gospel', 'Bikutsi',
  'Ndombolo', 'Reggaetón', 'Electrónica', 'Tradicional', 'Jazz', 'Reggae',
];

export const M = {
  bg: '#0A0F1E',
  surface: '#121A2E',
  card: '#16203A',
  border: 'rgba(255,255,255,0.07)',
  text: '#FFFFFF',
  muted: '#8A94B0',
  accent: '#00C8A0',
  accent2: '#00B4E6',
  gold: '#F5B942',
  danger: '#FF5A76',
};

export const fmtTime = (sec?: number | null): string => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const fmtCount = (n?: number | null): string => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return String(v);
};

export const fmtXAF = (n: number): string => `${Number(n || 0).toLocaleString('es-ES')} F`;

export function Cover({ uri, size, radius = 10 }: { uri?: string | null; size: number; radius?: number }) {
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius, backgroundColor: M.card }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: M.card, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="musical-notes" size={size * 0.42} color={M.muted} />
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{title}</Text>
      {!!action && (
        <TouchableOpacity onPress={onAction} hitSlop={8}>
          <Text style={s.sectionAction}>{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function TrackRow({
  track, onPress, onMore, index, right,
}: {
  track: MusicaTrack;
  onPress: () => void;
  onMore?: () => void;
  index?: number;
  right?: React.ReactNode;
}) {
  return (
    <TouchableOpacity style={s.trackRow} onPress={onPress} activeOpacity={0.7}>
      {typeof index === 'number' && <Text style={s.trackIndex}>{index + 1}</Text>}
      <Cover uri={track.cover_url} size={48} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={s.trackTitle} numberOfLines={1}>{track.title}</Text>
          {track.explicit && <View style={s.explicitBadge}><Text style={s.explicitText}>E</Text></View>}
        </View>
        <Text style={s.trackSub} numberOfLines={1}>
          {track.artist?.artist_name || 'Artista'}
          {track.play_count != null ? ` · ${fmtCount(track.play_count)} plays` : ''}
        </Text>
      </View>
      {right}
      {onMore && (
        <TouchableOpacity onPress={onMore} hitSlop={10} style={{ padding: 6 }}>
          <Ionicons name="ellipsis-horizontal" size={18} color={M.muted} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

export function ArtistBubble({ artist, onPress }: { artist: MusicaArtist; onPress: () => void }) {
  return (
    <TouchableOpacity style={s.artistBubble} onPress={onPress} activeOpacity={0.75}>
      {artist.photo_url ? (
        <Image source={{ uri: artist.photo_url }} style={s.artistPhoto} />
      ) : (
        <View style={[s.artistPhoto, { alignItems: 'center', justifyContent: 'center', backgroundColor: M.card }]}>
          <Ionicons name="person" size={30} color={M.muted} />
        </View>
      )}
      <Text style={s.artistName} numberOfLines={1}>{artist.artist_name}</Text>
      {!!artist.verified && (
        <View style={s.verifiedRow}>
          <Ionicons name="checkmark-circle" size={11} color={M.accent2} />
          <Text style={s.verifiedText}>Verificado</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export function EmptyState({ icon, title, sub }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub?: string }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={44} color={M.muted} />
      <Text style={s.emptyTitle}>{title}</Text>
      {!!sub && <Text style={s.emptySub}>{sub}</Text>}
    </View>
  );
}

/** Barra de reproducción flotante; tocar abre el reproductor completo. */
export function MiniPlayer() {
  const p = useMusicPlayer();
  if (!p.track) return null;
  const gate = !p.full && p.position >= p.previewSeconds - 0.3;
  return (
    <TouchableOpacity style={s.mini} onPress={() => router.push('/eg-musica/player')} activeOpacity={0.9}>
      <View style={[s.miniProgress, { width: `${Math.min(100, (gate ? 1 : p.progress) * 100)}%` }]} />
      <Cover uri={p.track.cover_url} size={40} radius={8} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={s.miniTitle} numberOfLines={1}>{p.track.title}</Text>
        <Text style={s.miniSub} numberOfLines={1}>
          {gate ? 'Preview 30 s · Suscríbete' : p.track.artist?.artist_name || 'Artista'}
        </Text>
      </View>
      {p.loading ? (
        <ActivityIndicator color={M.accent} size="small" />
      ) : (
        <TouchableOpacity onPress={p.toggle} hitSlop={10} style={s.miniBtn}>
          <Ionicons name={p.playing ? 'pause' : 'play'} size={22} color={M.text} />
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={p.next} hitSlop={10} style={s.miniBtn}>
        <Ionicons name="play-skip-forward" size={20} color={M.text} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

/** Hoja modal para añadir la canción a una playlist (o crear una nueva). */
export function AddToPlaylistSheet({
  track, visible, onClose,
}: { track: MusicaTrack | null; visible: boolean; onClose: () => void }) {
  const [playlists, setPlaylists] = useState<MusicaPlaylist[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName('');
    api.getPlaylists().then((r) => setPlaylists(r.playlists)).catch(() => setPlaylists([]));
  }, [visible]);

  const add = async (playlistId: string) => {
    if (!track || busy) return;
    setBusy(true);
    try {
      await api.addToPlaylist(playlistId, track.id);
      toast.success('Añadida a la playlist');
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo añadir la canción');
    } finally { setBusy(false); }
  };

  const createAndAdd = async () => {
    const n = name.trim();
    if (!n || !track || busy) return;
    setBusy(true);
    try {
      const { playlist } = await api.createPlaylist(n);
      await api.addToPlaylist(playlist.id, track.id);
      toast.success(`Añadida a «${playlist.name}»`);
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo crear la playlist');
    } finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={s.sheetBackdrop} activeOpacity={1} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.sheetHandle} />
        <Text style={s.sheetTitle}>Añadir a playlist</Text>
        {!!track && <Text style={s.sheetSub} numberOfLines={1}>{track.title}</Text>}
        <View style={s.sheetCreateRow}>
          <TextInput
            style={s.sheetInput}
            placeholder="Nueva playlist…"
            placeholderTextColor={M.muted}
            value={name}
            onChangeText={setName}
            maxLength={80}
          />
          <TouchableOpacity
            style={[s.sheetCreateBtn, (!name.trim() || busy) && { opacity: 0.5 }]}
            onPress={createAndAdd}
            disabled={!name.trim() || busy}
          >
            <Ionicons name="add" size={20} color="#04121C" />
            <Text style={s.sheetCreateText}>Crear</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={{ maxHeight: 280 }}>
          {playlists.map((pl) => (
            <TouchableOpacity key={pl.id} style={s.sheetRow} onPress={() => add(pl.id)} disabled={busy}>
              <View style={s.sheetRowIcon}>
                <Ionicons name="list" size={18} color={M.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sheetRowTitle} numberOfLines={1}>{pl.name}</Text>
                <Text style={s.sheetRowSub}>{pl.track_count || 0} canciones</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={M.muted} />
            </TouchableOpacity>
          ))}
          {!playlists.length && (
            <Text style={s.sheetEmpty}>Aún no tienes playlists. Crea la primera arriba.</Text>
          )}
        </ScrollView>
        {busy && <ActivityIndicator color={M.accent} style={{ marginTop: 10 }} />}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 12, paddingHorizontal: 20 },
  sectionTitle: { color: M.text, fontSize: 18, fontWeight: '700' },
  sectionAction: { color: M.accent, fontSize: 13, fontWeight: '600' },

  trackRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 20 },
  trackIndex: { color: M.muted, width: 24, fontSize: 13, fontWeight: '600' },
  trackTitle: { color: M.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  trackSub: { color: M.muted, fontSize: 12, marginTop: 2 },
  explicitBadge: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 3, paddingHorizontal: 4, marginLeft: 6 },
  explicitText: { color: M.muted, fontSize: 9, fontWeight: '800' },

  artistBubble: { width: 92, alignItems: 'center', marginRight: 14 },
  artistPhoto: { width: 76, height: 76, borderRadius: 38, backgroundColor: M.card },
  artistName: { color: M.text, fontSize: 12, fontWeight: '600', marginTop: 8, textAlign: 'center' },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  verifiedText: { color: M.accent2, fontSize: 9 },

  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyTitle: { color: M.text, fontSize: 16, fontWeight: '600', marginTop: 14, textAlign: 'center' },
  emptySub: { color: M.muted, fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 19 },

  mini: {
    position: 'absolute', left: 12, right: 12, bottom: 12,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1A2440', borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: M.border, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 12,
  },
  miniProgress: { position: 'absolute', top: 0, left: 0, height: 2, backgroundColor: M.accent },
  miniTitle: { color: M.text, fontSize: 13, fontWeight: '700' },
  miniSub: { color: M.muted, fontSize: 11, marginTop: 1 },
  miniBtn: { padding: 6, marginLeft: 2 },

  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: M.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34,
    borderTopWidth: 1, borderColor: M.border,
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: M.border, marginBottom: 14 },
  sheetTitle: { color: M.text, fontSize: 17, fontWeight: '700' },
  sheetSub: { color: M.muted, fontSize: 12, marginTop: 2, marginBottom: 4 },
  sheetCreateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginBottom: 8 },
  sheetInput: {
    flex: 1, backgroundColor: M.card, borderRadius: 10, borderWidth: 1, borderColor: M.border,
    color: M.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
  },
  sheetCreateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: M.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
  },
  sheetCreateText: { color: '#04121C', fontWeight: '700', fontSize: 13 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  sheetRowIcon: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: M.card,
    alignItems: 'center', justifyContent: 'center',
  },
  sheetRowTitle: { color: M.text, fontSize: 14, fontWeight: '600' },
  sheetRowSub: { color: M.muted, fontSize: 11, marginTop: 1 },
  sheetEmpty: { color: M.muted, fontSize: 13, textAlign: 'center', paddingVertical: 20 },
});
