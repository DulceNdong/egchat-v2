// EG MÚSICA — búsqueda de canciones y artistas + exploración por género.
import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, Image, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, GENRES, TrackRow, EmptyState, MiniPlayer, fmtCount } from '../../src/musica/components';
import type { MusicaTrack, MusicaArtist } from '../../src/musica/types';

export default function EgMusicaSearch() {
  const params = useLocalSearchParams<{ genre?: string }>();
  const { playTrack } = useMusicPlayer();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'tracks' | 'artists'>('tracks');
  const [tracks, setTracks] = useState<MusicaTrack[]>([]);
  const [artists, setArtists] = useState<MusicaArtist[]>([]);
  const [genre, setGenre] = useState(params.genre || '');
  const [genreTracks, setGenreTracks] = useState<MusicaTrack[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);

  // Búsqueda con debounce
  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setTracks([]); setArtists([]); setSearched(false);
      return;
    }
    setBusy(true);
    const h = setTimeout(async () => {
      try {
        const [t, a] = await Promise.all([api.searchTracks(query), api.searchArtists(query)]);
        setTracks(t); setArtists(a); setSearched(true);
      } catch {} finally { setBusy(false); }
    }, 350);
    return () => clearTimeout(h);
  }, [q]);

  // Exploración por género
  useEffect(() => {
    if (!genre) { setGenreTracks([]); return; }
    let alive = true;
    setBusy(true);
    api.getTracksByGenre(genre)
      .then((t) => { if (alive) setGenreTracks(t); })
      .catch(() => {})
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [genre]);

  const goArtist = (id: string) => router.push({ pathname: '/eg-musica/artist', params: { id } });
  const query = q.trim();

  return (
    <View style={s.root}>
      {/* Barra de búsqueda */}
      <View style={s.searchRow}>
        <View style={s.searchBar}>
          <Ionicons name="search" size={17} color={M.muted} />
          <TextInput
            style={s.searchInput}
            placeholder="Canciones, artistas…"
            placeholderTextColor={M.muted}
            value={q}
            onChangeText={setQ}
            autoFocus={!params.genre}
            autoCorrect={false}
          />
          {!!q && (
            <TouchableOpacity onPress={() => setQ('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={M.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tabs */}
      {query.length >= 2 && (
        <View style={s.tabs}>
          {(['tracks', 'artists'] as const).map((t) => (
            <TouchableOpacity key={t} style={[s.tab, tab === t && s.tabOn]} onPress={() => setTab(t)}>
              <Text style={[s.tabText, tab === t && s.tabTextOn]}>
                {t === 'tracks' ? `Canciones (${tracks.length})` : `Artistas (${artists.length})`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        {busy && <ActivityIndicator color={M.accent} style={{ marginTop: 24 }} />}

        {/* Resultados */}
        {query.length >= 2 && !busy && (
          tab === 'tracks' ? (
            tracks.length ? (
              tracks.map((t) => <TrackRow key={t.id} track={t} onPress={() => playTrack(t, tracks)} />)
            ) : searched ? (
              <EmptyState icon="search-outline" title="Sin resultados" sub={`No encontramos canciones para «${query}».`} />
            ) : null
          ) : (
            artists.length ? (
              artists.map((a) => (
                <TouchableOpacity key={a.id} style={s.artistRow} onPress={() => goArtist(a.id)} activeOpacity={0.7}>
                  {a.photo_url ? (
                    <Image source={{ uri: a.photo_url }} style={s.artistPhoto} />
                  ) : (
                    <View style={[s.artistPhoto, s.artistFallback]}>
                      <Ionicons name="person" size={20} color={M.muted} />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Text style={s.artistName} numberOfLines={1}>{a.artist_name}</Text>
                      {!!a.verified && <Ionicons name="checkmark-circle" size={13} color={M.accent2} />}
                    </View>
                    <Text style={s.artistSub}>{fmtCount(a.follower_count)} seguidores</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={M.muted} />
                </TouchableOpacity>
              ))
            ) : searched ? (
              <EmptyState icon="person-outline" title="Sin resultados" sub={`No encontramos artistas para «${query}».`} />
            ) : null
          )
        )}

        {/* Explorar por género */}
        {query.length < 2 && (
          <>
            <Text style={s.browseTitle}>Explorar géneros</Text>
            <View style={s.genreGrid}>
              {GENRES.map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[s.genreTile, genre === g && s.genreTileOn]}
                  onPress={() => setGenre(genre === g ? '' : g)}
                  activeOpacity={0.75}
                >
                  <Text style={[s.genreTileText, genre === g && { color: M.accent }]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {!!genre && (
              <>
                <Text style={s.genreResultsTitle}>{genre}</Text>
                {!busy && genreTracks.length === 0 && (
                  <EmptyState icon="musical-notes" title="Aún no hay canciones de este género" sub="Vuelve pronto: los artistas están subiendo música." />
                )}
                {genreTracks.map((t) => (
                  <TrackRow key={t.id} track={t} onPress={() => playTrack(t, genreTracks)} />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
      <MiniPlayer />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  searchRow: { paddingHorizontal: 16, paddingVertical: 10 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: M.text, fontSize: 15, paddingVertical: 0 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 6 },
  tab: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16,
    backgroundColor: M.surface, borderWidth: 1, borderColor: M.border,
  },
  tabOn: { backgroundColor: 'rgba(0,200,160,0.15)', borderColor: M.accent },
  tabText: { color: M.muted, fontSize: 12, fontWeight: '600' },
  tabTextOn: { color: M.accent },

  artistRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  artistPhoto: { width: 48, height: 48, borderRadius: 24, backgroundColor: M.card },
  artistFallback: { alignItems: 'center', justifyContent: 'center' },
  artistName: { color: M.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  artistSub: { color: M.muted, fontSize: 12, marginTop: 2 },

  browseTitle: { color: M.text, fontSize: 17, fontWeight: '700', paddingHorizontal: 20, marginTop: 8, marginBottom: 12 },
  genreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20 },
  genreTile: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
    backgroundColor: M.surface, borderWidth: 1, borderColor: M.border,
  },
  genreTileOn: { borderColor: M.accent, backgroundColor: 'rgba(0,200,160,0.12)' },
  genreTileText: { color: M.text, fontSize: 13, fontWeight: '600' },
  genreResultsTitle: { color: M.text, fontSize: 16, fontWeight: '700', paddingHorizontal: 20, marginTop: 24, marginBottom: 8 },
});