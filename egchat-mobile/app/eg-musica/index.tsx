// EG MÚSICA — landing: hero EG, tendencias, géneros, top artistas y novedades.
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Image,
  ActivityIndicator, StatusBar, RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import {
  M, GENRES, Cover, SectionTitle, TrackRow, ArtistBubble, EmptyState, MiniPlayer, fmtCount,
} from '../../src/musica/components';
import type { MusicaTrack, MusicaArtist } from '../../src/musica/types';

const LOGO = require('../../assets/logo-plate-circle.png');

export default function EgMusicaHome() {
  const insets = useSafeAreaInsets();
  const { me, refreshMe, playTrack } = useMusicPlayer();
  const [trending, setTrending] = useState<MusicaTrack[]>([]);
  const [fresh, setFresh] = useState<MusicaTrack[]>([]);
  const [artists, setArtists] = useState<MusicaArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, n, a] = await Promise.all([
        api.getTrending(12), api.getNewReleases(15), api.getFeaturedArtists(12),
      ]);
      setTrending(t); setFresh(n); setArtists(a);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useFocusEffect(useCallback(() => { void refreshMe(); }, [refreshMe]));

  const onRefresh = () => { setRefreshing(true); void load(); void refreshMe(); };
  const goArtist = (id: string) => router.push({ pathname: '/eg-musica/artist', params: { id } });
  const sub = me?.subscription;
  const empty = !loading && !trending.length && !fresh.length && !artists.length;

  return (
    <SafeAreaView style={s.root} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={M.bg} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={s.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={M.text} />
        </TouchableOpacity>
        <Image source={LOGO} style={s.headerLogo} />
        <Text style={s.headerTitle}>EG Música</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity onPress={() => router.push('/eg-musica/search')} hitSlop={10} style={s.headerBtn}>
          <Ionicons name="search" size={21} color={M.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={M.accent} />}
      >
        {/* Hero */}
        <LinearGradient
          colors={['#00C8A0', '#00B4E6']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={s.hero}
        >
          <Image source={LOGO} style={s.heroLogo} />
          <Text style={s.heroTitle}>La música de Guinea Ecuatorial y África Central</Text>
          <Text style={s.heroSub}>
            Escucha sin límites, descarga para escuchar offline y apoya a tus artistas: el 75% de tu suscripción va para ellos.
          </Text>
          <View style={s.heroBtns}>
            <TouchableOpacity style={s.heroBtnPrimary} onPress={() => router.push('/eg-musica/plans')} activeOpacity={0.85}>
              <Ionicons name="sparkles" size={15} color="#04121C" />
              <Text style={s.heroBtnPrimaryText}>{sub ? 'Mi plan' : 'Ver planes'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.heroBtnGhost}
              onPress={() => router.push(me?.isArtist ? '/eg-musica/artist-dashboard' : '/eg-musica/artist-register')}
              activeOpacity={0.85}
            >
              <Ionicons name="mic" size={15} color="#FFFFFF" />
              <Text style={s.heroBtnGhostText}>{me?.isArtist ? 'Mi panel de artista' : 'Modo artista'}</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Estado de suscripción */}
        {sub ? (
          <View style={s.subChip}>
            <Ionicons name="checkmark-circle" size={16} color={M.accent} />
            <Text style={s.subChipText}>
              Plan activo hasta {new Date(sub.ends_at).toLocaleDateString('es-ES')}
              {' · '}
              {me!.downloads.remaining == null ? 'descargas ilimitadas' : `${me!.downloads.remaining} descargas restantes`}
            </Text>
          </View>
        ) : (
          <TouchableOpacity style={s.freeChip} onPress={() => router.push('/eg-musica/plans')} activeOpacity={0.8}>
            <Ionicons name="information-circle" size={16} color={M.gold} />
            <Text style={s.freeChipText}>Estás en Free: previews de 30 s. Suscríbete para escuchar completo.</Text>
            <Ionicons name="chevron-forward" size={14} color={M.gold} />
          </TouchableOpacity>
        )}

        {/* Accesos rápidos */}
        <View style={s.quickRow}>
          {[
            { icon: 'list' as const, label: 'Playlists', route: '/eg-musica/playlists' },
            { icon: 'download' as const, label: 'Descargas', route: '/eg-musica/downloads' },
            { icon: 'diamond' as const, label: 'Planes', route: '/eg-musica/plans' },
            { icon: 'mic' as const, label: 'Artistas', route: me?.isArtist ? '/eg-musica/artist-dashboard' : '/eg-musica/artist-register' },
          ].map((q) => (
            <TouchableOpacity key={q.label} style={s.quickTile} onPress={() => router.push(q.route as any)} activeOpacity={0.75}>
              <Ionicons name={q.icon} size={20} color={M.accent} />
              <Text style={s.quickLabel}>{q.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Géneros */}
        <SectionTitle title="Géneros" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {GENRES.map((g) => (
            <TouchableOpacity
              key={g}
              style={s.genreChip}
              onPress={() => router.push({ pathname: '/eg-musica/search', params: { genre: g } })}
              activeOpacity={0.75}
            >
              <Text style={s.genreChipText}>{g}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading && <ActivityIndicator color={M.accent} style={{ marginTop: 40 }} />}

        {empty && (
          <EmptyState
            icon="musical-notes"
            title="El catálogo está en camino"
            sub="Los primeros artistas subirán su música muy pronto. ¿Eres artista? Regístrate y sé de los primeros en publicar."
          />
        )}

        {/* Tendencias */}
        {!!trending.length && (
          <>
            <SectionTitle title="Tendencias" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {trending.map((t) => (
                <TouchableOpacity key={t.id} style={s.trendCard} onPress={() => playTrack(t, trending)} activeOpacity={0.8}>
                  <Cover uri={t.cover_url} size={132} radius={12} />
                  <Text style={s.trendTitle} numberOfLines={1}>{t.title}</Text>
                  <Text style={s.trendSub} numberOfLines={1}>
                    {t.artist?.artist_name || 'Artista'} · {fmtCount(t.play_count)} plays
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Top artistas */}
        {!!artists.length && (
          <>
            <SectionTitle title="Top artistas" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {artists.map((a) => (
                <ArtistBubble key={a.id} artist={a} onPress={() => goArtist(a.id)} />
              ))}
            </ScrollView>
          </>
        )}

        {/* Novedades */}
        {!!fresh.length && (
          <>
            <SectionTitle title="Novedades" />
            {fresh.slice(0, 10).map((t, i) => (
              <TrackRow key={t.id} track={t} index={i} onPress={() => playTrack(t, fresh)} />
            ))}
          </>
        )}

        <Text style={s.footer}>EG Música · Hecho en Guinea Ecuatorial 🇬🇶</Text>
      </ScrollView>

      <MiniPlayer />
      <View style={{ height: insets.bottom }} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  headerBtn: { padding: 6 },
  headerLogo: { width: 30, height: 30, borderRadius: 15 },
  headerTitle: { color: M.text, fontSize: 18, fontWeight: '800' },

  hero: { marginHorizontal: 16, marginTop: 6, borderRadius: 20, padding: 20 },
  heroLogo: { width: 52, height: 52, borderRadius: 26, marginBottom: 12 },
  heroTitle: { color: '#04121C', fontSize: 21, fontWeight: '800', lineHeight: 27 },
  heroSub: { color: 'rgba(4,18,28,0.75)', fontSize: 13, lineHeight: 19, marginTop: 8 },
  heroBtns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  heroBtnPrimary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#04121C', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11,
  },
  heroBtnPrimaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  heroBtnGhost: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: 'rgba(4,18,28,0.5)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11,
  },
  heroBtnGhostText: { color: '#04121C', fontWeight: '700', fontSize: 13 },

  subChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: 'rgba(0,200,160,0.1)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,200,160,0.25)',
  },
  subChipText: { color: M.accent, fontSize: 12, fontWeight: '600', flex: 1 },
  freeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: 'rgba(245,185,66,0.08)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(245,185,66,0.25)',
  },
  freeChipText: { color: M.gold, fontSize: 12, fontWeight: '600', flex: 1 },

  quickRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 16 },
  quickTile: {
    flex: 1, alignItems: 'center', gap: 7, paddingVertical: 14,
    backgroundColor: M.surface, borderRadius: 14, borderWidth: 1, borderColor: M.border,
  },
  quickLabel: { color: M.text, fontSize: 11, fontWeight: '600' },

  genreChip: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20,
    backgroundColor: M.card, borderWidth: 1, borderColor: M.border,
  },
  genreChipText: { color: M.text, fontSize: 13, fontWeight: '600' },

  trendCard: { width: 132, marginRight: 14 },
  trendTitle: { color: M.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  trendSub: { color: M.muted, fontSize: 11, marginTop: 2 },

  footer: { color: M.muted, fontSize: 11, textAlign: 'center', marginTop: 36 },
});