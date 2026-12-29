// EG MÚSICA — ficha pública del artista: portada, bio, géneros, stats y canciones.
import React, { useCallback, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { toast } from '../../src/components/Toast';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, SectionTitle, TrackRow, EmptyState, MiniPlayer, fmtCount } from '../../src/musica/components';
import type { MusicaArtist, MusicaTrack } from '../../src/musica/types';

export default function EgMusicaArtist() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, playTrack } = useMusicPlayer();
  const [artist, setArtist] = useState<MusicaArtist | null>(null);
  const [tracks, setTracks] = useState<MusicaTrack[]>([]);
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [followBusy, setFollowBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.getArtist(id);
      setArtist(r.artist);
      setTracks(r.tracks);
      setFollowing(r.following);
      setFollowers(r.artist.follower_count || 0);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo cargar el artista');
    } finally { setLoading(false); }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggleFollow = async () => {
    if (!artist || followBusy) return;
    setFollowBusy(true);
    try {
      const r = await api.setFollow(artist.id, !following);
      setFollowing(r.following);
      setFollowers(r.follower_count);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo actualizar el seguimiento');
    } finally { setFollowBusy(false); }
  };

  if (loading) {
    return <View style={[s.root, s.center]}><ActivityIndicator color={M.accent} size="large" /></View>;
  }
  if (!artist) {
    return (
      <View style={s.root}>
        <EmptyState icon="person-outline" title="Artista no encontrado" sub="Puede que el perfil ya no esté disponible." />
      </View>
    );
  }

  const isMe = me?.artist?.id === artist.id;
  const totalPlays = tracks.reduce((a, t) => a + Number(t.play_count || 0), 0);

  return (
    <View style={s.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        {/* Portada */}
        {artist.cover_url ? (
          <Image source={{ uri: artist.cover_url }} style={s.cover} />
        ) : (
          <LinearGradient colors={['#1A2440', M.bg]} style={s.cover} />
        )}

        <View style={s.identity}>
          {artist.photo_url ? (
            <Image source={{ uri: artist.photo_url }} style={s.photo} />
          ) : (
            <View style={[s.photo, s.photoFallback]}>
              <Ionicons name="person" size={38} color={M.muted} />
            </View>
          )}
          <View style={s.nameRow}>
            <Text style={s.name}>{artist.artist_name}</Text>
            {!!artist.verified && <Ionicons name="checkmark-circle" size={20} color={M.accent2} />}
          </View>
          <Text style={s.stats}>
            {fmtCount(followers)} seguidores · {fmtCount(totalPlays)} reproducciones · {tracks.length} canciones
          </Text>

          {!!artist.genres?.length && (
            <View style={s.genres}>
              {artist.genres.map((g) => (
                <View key={g} style={s.genreChip}><Text style={s.genreText}>{g}</Text></View>
              ))}
            </View>
          )}

          <View style={s.btnRow}>
            <TouchableOpacity
              style={[s.playBtn, !tracks.length && { opacity: 0.5 }]}
              disabled={!tracks.length}
              onPress={() => tracks.length && playTrack(tracks[0], tracks)}
              activeOpacity={0.85}
            >
              <Ionicons name="play" size={18} color="#04121C" />
              <Text style={s.playBtnText}>Reproducir</Text>
            </TouchableOpacity>
            {isMe ? (
              <TouchableOpacity style={s.followBtn} onPress={() => router.push('/eg-musica/artist-dashboard')}>
                <Ionicons name="speedometer-outline" size={16} color={M.accent} />
                <Text style={s.followBtnText}>Mi panel</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[s.followBtn, following && s.followBtnOn]}
                onPress={toggleFollow}
                disabled={followBusy}
              >
                {followBusy
                  ? <ActivityIndicator color={M.accent} size={16} />
                  : <Ionicons name={following ? 'checkmark' : 'add'} size={16} color={following ? M.text : M.accent} />}
                <Text style={[s.followBtnText, following && { color: M.text }]}>
                  {following ? 'Siguiendo' : 'Seguir'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {!!artist.bio && <Text style={s.bio}>{artist.bio}</Text>}
        </View>

        <SectionTitle title="Canciones" />
        {tracks.length ? (
          tracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={{ ...t, artist: { id: artist.id, artist_name: artist.artist_name, photo_url: artist.photo_url, verified: artist.verified } }}
              index={i}
              onPress={() => playTrack(t, tracks)}
            />
          ))
        ) : (
          <EmptyState icon="musical-notes" title="Aún no hay canciones publicadas" />
        )}
      </ScrollView>
      <MiniPlayer />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  cover: { width: '100%', height: 180, backgroundColor: M.card },
  identity: { paddingHorizontal: 20, marginTop: -42 },
  photo: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: M.bg, backgroundColor: M.card },
  photoFallback: { alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  name: { color: M.text, fontSize: 24, fontWeight: '800', flexShrink: 1 },
  stats: { color: M.muted, fontSize: 12, marginTop: 4 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  genreChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    backgroundColor: M.card, borderWidth: 1, borderColor: M.border,
  },
  genreText: { color: M.text, fontSize: 11, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  playBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: M.accent, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 11,
  },
  playBtnText: { color: '#04121C', fontWeight: '800', fontSize: 14 },
  followBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: M.accent, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11,
  },
  followBtnOn: { borderColor: M.border, backgroundColor: M.surface },
  followBtnText: { color: M.accent, fontWeight: '700', fontSize: 13 },
  bio: { color: M.muted, fontSize: 13, lineHeight: 20, marginTop: 16 },
});