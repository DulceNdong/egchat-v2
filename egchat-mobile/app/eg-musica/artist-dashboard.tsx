// EG MÚSICA — panel del artista: stats, canciones, regalías y ganancias.
import React, { useCallback, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { toast } from '../../src/components/Toast';
import * as api from '../../src/musica/api';
import { useMusicPlayer } from '../../src/musica/playerContext';
import { M, Cover, SectionTitle, EmptyState, fmtCount, fmtXAF } from '../../src/musica/components';
import type { MusicaArtist, MusicaTrack, MusicaRoyalty } from '../../src/musica/types';

interface Panel {
  artist: MusicaArtist;
  tracks: MusicaTrack[];
  stats: { tracks: number; plays: number; downloads: number; followers: number };
  royalties: MusicaRoyalty[];
  earnings_paid: number;
}

export default function EgMusicaArtistDashboard() {
  const { playTrack, refreshMe } = useMusicPlayer();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await api.getArtistMe();
      setPanel(r);
    } catch (e: any) {
      if (e?.status === 404) {
        router.replace('/eg-musica/artist-register');
        return;
      }
      toast.error(e?.message || 'No se pudo cargar el panel');
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); void refreshMe(); }, [load, refreshMe]));

  const removeTrack = (t: MusicaTrack) => {
    Alert.alert('Retirar canción', `«${t.title}» dejará de estar disponible para los oyentes.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Retirar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.removeTrack(t.id);
            toast.success('Canción retirada');
            void load();
          } catch (e: any) {
            toast.error(e?.message || 'No se pudo retirar');
          }
        },
      },
    ]);
  };

  if (loading) {
    return <View style={[s.root, s.center]}><ActivityIndicator color={M.accent} size="large" /></View>;
  }
  if (!panel) {
    return (
      <View style={s.root}>
        <EmptyState icon="mic-outline" title="No tienes perfil de artista" sub="Regístrate para publicar tu música." />
      </View>
    );
  }

  const { artist, tracks, stats, royalties, earnings_paid } = panel;

  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
      {/* Cabecera */}
      <View style={s.head}>
        <Cover uri={artist.photo_url} size={56} radius={28} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.headName}>{artist.artist_name}</Text>
          <TouchableOpacity onPress={() => router.push({ pathname: '/eg-musica/artist', params: { id: artist.id } })} hitSlop={6}>
            <Text style={s.headLink}>Ver mi perfil público →</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={s.uploadBtn} onPress={() => router.push('/eg-musica/upload')} activeOpacity={0.85}>
          <Ionicons name="cloud-upload" size={16} color="#04121C" />
          <Text style={s.uploadBtnText}>Subir</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={s.statsGrid}>
        {[
          { icon: 'musical-notes' as const, label: 'Canciones', value: fmtCount(stats.tracks) },
          { icon: 'play' as const, label: 'Reproducciones', value: fmtCount(stats.plays) },
          { icon: 'download' as const, label: 'Descargas', value: fmtCount(stats.downloads) },
          { icon: 'people' as const, label: 'Seguidores', value: fmtCount(stats.followers) },
        ].map((x) => (
          <View key={x.label} style={s.statCard}>
            <Ionicons name={x.icon} size={18} color={M.accent} />
            <Text style={s.statValue}>{x.value}</Text>
            <Text style={s.statLabel}>{x.label}</Text>
          </View>
        ))}
      </View>

      {/* Ganancias */}
      <View style={s.earnings}>
        <View style={s.earningsRow}>
          <Ionicons name="wallet" size={20} color={M.gold} />
          <Text style={s.earningsLabel}>Ganancias pagadas a tu wallet</Text>
        </View>
        <Text style={s.earningsValue}>{fmtXAF(earnings_paid)}</Text>
        <Text style={s.earningsNote}>
          Cada mes se reparte el 75% de las suscripciones entre los artistas. Tu parte depende de tus reproducciones completas (×1) y descargas (×3).
        </Text>
      </View>

      {/* Regalías por período */}
      {!!royalties.length && (
        <>
          <SectionTitle title="Regalías por período" />
          {royalties.map((r) => (
            <View key={r.id} style={s.royaltyRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.royaltyPeriod}>{r.period}</Text>
                <Text style={s.royaltySub}>
                  {fmtCount(r.plays)} plays · {fmtCount(r.downloads)} descargas · {Number(r.share_pct).toFixed(1)}% de la bolsa
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.royaltyAmount}>{fmtXAF(r.amount_xaf)}</Text>
                <View style={[s.royaltyStatus, r.status === 'paid' ? s.royaltyPaid : s.royaltyPending]}>
                  <Text style={[s.royaltyStatusText, { color: r.status === 'paid' ? M.accent : M.gold }]}>
                    {r.status === 'paid' ? 'Pagado' : 'Pendiente'}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </>
      )}

      {/* Canciones */}
      <SectionTitle title={`Mis canciones (${tracks.length})`} action="Subir nueva" onAction={() => router.push('/eg-musica/upload')} />
      {tracks.length ? (
        tracks.map((t) => (
          <View key={t.id} style={s.trackRow}>
            <TouchableOpacity style={s.trackMain} onPress={() => playTrack(t, tracks)} activeOpacity={0.7}>
              <Cover uri={t.cover_url} size={46} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.trackTitle} numberOfLines={1}>{t.title}</Text>
                <Text style={s.trackSub}>
                  {fmtCount(t.play_count)} plays · {fmtCount(t.download_count)} descargas
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => removeTrack(t)} hitSlop={10} style={{ padding: 8 }}>
              <Ionicons name="trash-outline" size={18} color={M.danger} />
            </TouchableOpacity>
          </View>
        ))
      ) : (
        <EmptyState
          icon="cloud-upload-outline"
          title="Sube tu primera canción"
          sub="MP3, M4A, WAV, OGG o FLAC · hasta 25 MB. Aparecerá al instante en el catálogo."
        />
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  headName: { color: M.text, fontSize: 18, fontWeight: '800' },
  headLink: { color: M.accent, fontSize: 12, fontWeight: '600', marginTop: 3 },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: M.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9,
  },
  uploadBtnText: { color: '#04121C', fontWeight: '800', fontSize: 13 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 },
  statCard: {
    width: '48%', flexGrow: 1, gap: 4, padding: 14,
    backgroundColor: M.surface, borderRadius: 14, borderWidth: 1, borderColor: M.border,
  },
  statValue: { color: M.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  statLabel: { color: M.muted, fontSize: 11, fontWeight: '600' },

  earnings: {
    marginHorizontal: 20, marginTop: 16, padding: 16,
    backgroundColor: 'rgba(245,185,66,0.07)', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(245,185,66,0.25)',
  },
  earningsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  earningsLabel: { color: M.gold, fontSize: 12, fontWeight: '700' },
  earningsValue: { color: M.text, fontSize: 26, fontWeight: '800', marginTop: 8 },
  earningsNote: { color: M.muted, fontSize: 11, lineHeight: 16, marginTop: 8 },

  royaltyRow: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: M.border,
  },
  royaltyPeriod: { color: M.text, fontSize: 14, fontWeight: '700' },
  royaltySub: { color: M.muted, fontSize: 11, marginTop: 2 },
  royaltyAmount: { color: M.text, fontSize: 14, fontWeight: '800' },
  royaltyStatus: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  royaltyPaid: { backgroundColor: 'rgba(0,200,160,0.12)' },
  royaltyPending: { backgroundColor: 'rgba(245,185,66,0.12)' },
  royaltyStatusText: { fontSize: 10, fontWeight: '700' },

  trackRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 7 },
  trackMain: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  trackTitle: { color: M.text, fontSize: 14, fontWeight: '600' },
  trackSub: { color: M.muted, fontSize: 11, marginTop: 2 },
});