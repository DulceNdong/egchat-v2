// EG MÚSICA — reproductor a pantalla completa con cola y muro de planes.
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal,
  ActivityIndicator, Alert, StatusBar, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { toast } from '../../src/components/Toast';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, Cover, TrackRow, AddToPlaylistSheet, fmtTime } from '../../src/musica/components';

const COVER_SIZE = Math.min(Dimensions.get('window').width - 80, 320);

export default function EgMusicaPlayer() {
  const p = useMusicPlayer();
  const [seekW, setSeekW] = useState(0);
  const [addVisible, setAddVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const t = p.track;
  const gateRatio = !p.full && p.duration > 0 ? Math.min(1, p.previewSeconds / p.duration) : 1;
  const shownProgress = Math.min(p.progress, gateRatio);

  const onDownload = async () => {
    if (!t || downloading) return;
    setDownloading(true);
    try {
      if (await api.isDownloaded(t.id)) {
        toast.success('Ya está en tus descargas');
        return;
      }
      const { remaining } = await api.downloadForOffline(t.id);
      await p.refreshMe();
      toast.success(remaining == null ? 'Descargada para escuchar offline' : `Descargada · te quedan ${remaining}`);
    } catch (e: any) {
      const code = e?.body?.code;
      if (code === 'SUBSCRIPTION_REQUIRED') {
        Alert.alert('Suscripción requerida', e.message, [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Ver planes', onPress: () => router.push('/eg-musica/plans') },
        ]);
      } else if (code === 'QUOTA_EXCEEDED') {
        Alert.alert('Cuota agotada', e.message, [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Mejorar plan', onPress: () => router.push('/eg-musica/plans') },
        ]);
      } else {
        toast.error(e?.message || 'No se pudo descargar');
      }
    } finally { setDownloading(false); }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={M.bg} />

      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={s.headerBtn}>
          <Ionicons name="chevron-down" size={26} color={M.text} />
        </TouchableOpacity>
        <Text style={s.headerLabel}>REPRODUCIENDO</Text>
        <TouchableOpacity onPress={() => t && setAddVisible(true)} hitSlop={10} style={s.headerBtn}>
          <Ionicons name="ellipsis-horizontal" size={22} color={M.text} />
        </TouchableOpacity>
      </View>

      {!t ? (
        <View style={s.noTrack}>
          <Ionicons name="musical-notes" size={48} color={M.muted} />
          <Text style={s.noTrackText}>Elige una canción para empezar</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
          <View style={s.coverWrap}>
            <Cover uri={t.cover_url} size={COVER_SIZE} radius={18} />
          </View>

          <View style={s.meta}>
            <View style={{ flex: 1 }}>
              <Text style={s.title} numberOfLines={1}>{t.title}</Text>
              <TouchableOpacity
                onPress={() => router.push({ pathname: '/eg-musica/artist', params: { id: t.artist_id } })}
                hitSlop={6}
              >
                <Text style={s.artist} numberOfLines={1}>{t.artist?.artist_name || 'Artista'}</Text>
              </TouchableOpacity>
            </View>
            {!p.full && (
              <View style={s.previewBadge}>
                <Text style={s.previewBadgeText}>PREVIEW {p.previewSeconds}s</Text>
              </View>
            )}
          </View>

          {/* Barra de progreso */}
          <View
            style={s.seekTrack}
            onLayout={(e) => setSeekW(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => {
              if (seekW > 0) void p.seek(e.nativeEvent.locationX / seekW);
            }}
          >
            <View style={s.seekBase} />
            <View style={[s.seekFill, { width: `${shownProgress * 100}%` }]} />
            <View style={[s.seekThumb, { left: `${shownProgress * 100}%` }]} />
          </View>
          <View style={s.timeRow}>
            <Text style={s.timeText}>{fmtTime(p.position)}</Text>
            <Text style={s.timeText}>{fmtTime(p.duration || t.duration_seconds)}</Text>
          </View>

          {/* Controles */}
          <View style={s.controls}>
            <TouchableOpacity onPress={p.prev} hitSlop={12} style={s.ctrlBtn}>
              <Ionicons name="play-skip-back" size={30} color={M.text} />
            </TouchableOpacity>
            <TouchableOpacity style={s.playBtn} onPress={p.toggle} activeOpacity={0.85}>
              {p.loading
                ? <ActivityIndicator color="#04121C" size="large" />
                : <Ionicons name={p.playing ? 'pause' : 'play'} size={34} color="#04121C" />}
            </TouchableOpacity>
            <TouchableOpacity onPress={p.next} hitSlop={12} style={s.ctrlBtn}>
              <Ionicons name="play-skip-forward" size={30} color={M.text} />
            </TouchableOpacity>
          </View>

          {/* Acciones */}
          <View style={s.actions}>
            <TouchableOpacity style={s.actionBtn} onPress={onDownload} disabled={downloading}>
              {downloading
                ? <ActivityIndicator color={M.accent} size={18} />
                : <Ionicons name="download-outline" size={20} color={M.accent} />}
              <Text style={s.actionText}>Descargar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.actionBtn} onPress={() => setAddVisible(true)}>
              <Ionicons name="add-circle-outline" size={20} color={M.accent} />
              <Text style={s.actionText}>Playlist</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.actionBtn}
              onPress={() => router.push({ pathname: '/eg-musica/artist', params: { id: t.artist_id } })}
            >
              <Ionicons name="person-outline" size={20} color={M.accent} />
              <Text style={s.actionText}>Artista</Text>
            </TouchableOpacity>
          </View>

          {/* Cola */}
          {p.queue.length > 1 && (
            <>
              <Text style={s.queueTitle}>Cola · {p.queue.length} canciones</Text>
              {p.queue.map((q, i) => (
                <TrackRow
                  key={q.id}
                  track={q}
                  index={i}
                  onPress={() => p.playTrack(q, p.queue)}
                  right={q.id === t.id ? <Ionicons name="volume-high" size={16} color={M.accent} /> : undefined}
                />
              ))}
            </>
          )}
        </ScrollView>
      )}

      <AddToPlaylistSheet track={t} visible={addVisible} onClose={() => setAddVisible(false)} />

      {/* Muro de planes al terminar el preview */}
      <Modal visible={p.paywall} transparent animationType="fade" onRequestClose={p.dismissPaywall}>
        <View style={s.paywallBackdrop}>
          <View style={s.paywallCard}>
            <View style={s.paywallIcon}>
              <Ionicons name="lock-closed" size={26} color={M.gold} />
            </View>
            <Text style={s.paywallTitle}>Preview de {p.previewSeconds} s terminada</Text>
            <Text style={s.paywallSub}>
              Suscríbete para escuchar la canción completa, sin anuncios y con descargas para escuchar offline. Desde 500 F/semana.
            </Text>
            <TouchableOpacity
              style={s.paywallBtn}
              onPress={() => { p.dismissPaywall(); router.push('/eg-musica/plans'); }}
              activeOpacity={0.85}
            >
              <Text style={s.paywallBtnText}>Ver planes</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={p.dismissPaywall} hitSlop={10} style={{ padding: 10 }}>
              <Text style={s.paywallSkip}>Ahora no</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  headerBtn: { padding: 6 },
  headerLabel: { color: M.muted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },

  noTrack: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  noTrackText: { color: M.muted, fontSize: 14 },

  coverWrap: { alignItems: 'center', marginTop: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 28, marginTop: 22, gap: 10 },
  title: { color: M.text, fontSize: 21, fontWeight: '800' },
  artist: { color: M.muted, fontSize: 14, marginTop: 3 },
  previewBadge: { backgroundColor: 'rgba(245,185,66,0.15)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  previewBadgeText: { color: M.gold, fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },

  seekTrack: {
    height: 22, marginHorizontal: 28, marginTop: 18, justifyContent: 'center',
  },
  seekBase: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: M.card },
  seekFill: { position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: M.accent },
  seekThumb: {
    position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6,
    backgroundColor: M.text,
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 28, marginTop: 2 },
  timeText: { color: M.muted, fontSize: 11 },

  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34, marginTop: 18 },
  ctrlBtn: { padding: 8 },
  playBtn: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: M.accent,
    alignItems: 'center', justifyContent: 'center',
  },

  actions: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 22, paddingHorizontal: 20 },
  actionBtn: {
    flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12,
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border,
  },
  actionText: { color: M.text, fontSize: 11, fontWeight: '600' },

  queueTitle: { color: M.text, fontSize: 16, fontWeight: '700', paddingHorizontal: 20, marginTop: 28, marginBottom: 8 },

  paywallBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  paywallCard: {
    width: '100%', backgroundColor: M.surface, borderRadius: 20, padding: 24,
    alignItems: 'center', borderWidth: 1, borderColor: M.border,
  },
  paywallIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(245,185,66,0.12)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  paywallTitle: { color: M.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  paywallSub: { color: M.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  paywallBtn: {
    backgroundColor: M.accent, borderRadius: 12, paddingHorizontal: 32, paddingVertical: 13, marginTop: 18,
  },
  paywallBtnText: { color: '#04121C', fontWeight: '800', fontSize: 15 },
  paywallSkip: { color: M.muted, fontSize: 13, fontWeight: '600' },
});