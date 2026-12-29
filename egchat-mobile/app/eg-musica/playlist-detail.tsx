// EG MÚSICA — detalle de playlist: reproducir todo y quitar canciones.
import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { toast } from '../../src/components/Toast';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, TrackRow, EmptyState, MiniPlayer, fmtTime } from '../../src/musica/components';
import type { MusicaPlaylist, MusicaTrack } from '../../src/musica/types';

export default function EgMusicaPlaylistDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { playTrack } = useMusicPlayer();
  const [playlist, setPlaylist] = useState<MusicaPlaylist | null>(null);
  const [tracks, setTracks] = useState<MusicaTrack[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.getPlaylist(id);
      setPlaylist(r.playlist);
      setTracks(r.tracks);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo cargar la playlist');
    } finally { setLoading(false); }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const removeTrack = (t: MusicaTrack) => {
    if (!playlist) return;
    Alert.alert('Quitar canción', `«${t.title}» se quitará de esta playlist.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.removeFromPlaylist(playlist.id, t.id);
            void load();
          } catch (e: any) {
            toast.error(e?.message || 'No se pudo quitar');
          }
        },
      },
    ]);
  };

  if (loading) {
    return <View style={[s.root, s.center]}><ActivityIndicator color={M.accent} size="large" /></View>;
  }
  if (!playlist) {
    return (
      <View style={s.root}>
        <EmptyState icon="list-outline" title="Playlist no encontrada" />
      </View>
    );
  }

  const totalSec = tracks.reduce((a, t) => a + Number(t.duration_seconds || 0), 0);

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <View style={s.headIcon}><Ionicons name="musical-notes" size={30} color={M.accent} /></View>
          <Text style={s.headName}>{playlist.name}</Text>
          <Text style={s.headSub}>
            {tracks.length} canciones{totalSec > 0 ? ` · ${fmtTime(totalSec)}` : ''}
          </Text>
          <TouchableOpacity
            style={[s.playAll, !tracks.length && { opacity: 0.5 }]}
            disabled={!tracks.length}
            onPress={() => tracks.length && playTrack(tracks[0], tracks)}
            activeOpacity={0.85}
          >
            <Ionicons name="play" size={17} color="#04121C" />
            <Text style={s.playAllText}>Reproducir todo</Text>
          </TouchableOpacity>
        </View>

        {tracks.length ? (
          tracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              index={i}
              onPress={() => playTrack(t, tracks)}
              right={
                <TouchableOpacity onPress={() => removeTrack(t)} hitSlop={10} style={{ padding: 6 }}>
                  <Ionicons name="remove-circle-outline" size={19} color={M.muted} />
                </TouchableOpacity>
              }
            />
          ))
        ) : (
          <EmptyState
            icon="add-circle-outline"
            title="Playlist vacía"
            sub="Añade canciones desde el reproductor: botón ⋯ → Playlist."
          />
        )}
      </ScrollView>
      <MiniPlayer />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', padding: 24 },
  headIcon: {
    width: 84, height: 84, borderRadius: 18, backgroundColor: M.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: M.border,
  },
  headName: { color: M.text, fontSize: 20, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  headSub: { color: M.muted, fontSize: 12, marginTop: 4 },
  playAll: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: M.accent, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 11, marginTop: 16,
  },
  playAllText: { color: '#04121C', fontWeight: '800', fontSize: 14 },
});