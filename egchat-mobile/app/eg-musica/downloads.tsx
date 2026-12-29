// EG MÚSICA — biblioteca offline: archivos locales, cuota del plan y borrado.
import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { toast } from '../../src/components/Toast';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, Cover, EmptyState, MiniPlayer, fmtTime } from '../../src/musica/components';
import type { LocalDownload } from '../../src/musica/types';

export default function EgMusicaDownloads() {
  const { me, refreshMe, playLocal } = useMusicPlayer();
  const [downloads, setDownloads] = useState<LocalDownload[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setDownloads(await api.getLocalDownloads());
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); void refreshMe(); }, [load, refreshMe]));

  const remove = (d: LocalDownload) => {
    Alert.alert('Eliminar descarga', `«${d.title}» se borrará de este dispositivo. Podrás descargarla otra vez sin consumir cuota.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await api.removeLocalDownload(d.trackId);
          void load();
        },
      },
    ]);
  };

  const sub = me?.subscription;

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        {/* Cuota del plan */}
        {sub ? (
          <View style={s.quota}>
            <Ionicons name="download" size={18} color={M.accent} />
            <Text style={s.quotaText}>
              {me!.downloads.remaining == null
                ? 'Tu plan tiene descargas ilimitadas'
                : `Descargas de tu plan: ${me!.downloads.used}/${me!.downloads.quota} usadas · quedan ${me!.downloads.remaining}`}
            </Text>
          </View>
        ) : (
          <TouchableOpacity style={s.noSub} onPress={() => router.push('/eg-musica/plans')} activeOpacity={0.8}>
            <Ionicons name="lock-closed" size={18} color={M.gold} />
            <Text style={s.noSubText}>Suscríbete para descargar música y escucharla sin conexión.</Text>
            <Ionicons name="chevron-forward" size={15} color={M.gold} />
          </TouchableOpacity>
        )}

        {loading && <ActivityIndicator color={M.accent} style={{ marginTop: 30 }} />}

        {!loading && !downloads.length && (
          <EmptyState
            icon="cloud-download-outline"
            title="Sin descargas todavía"
            sub="Descarga canciones desde el reproductor para escucharlas sin conexión, en el avión o sin datos."
          />
        )}

        {downloads.map((d) => (
          <TouchableOpacity key={d.trackId} style={s.row} onPress={() => playLocal(d)} activeOpacity={0.7}>
            <Cover uri={d.coverUrl} size={48} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.rowTitle} numberOfLines={1}>{d.title}</Text>
              <Text style={s.rowSub} numberOfLines={1}>
                {d.artistName}
                {d.durationSeconds ? ` · ${fmtTime(d.durationSeconds)}` : ''}
                {' · '}
                {new Date(d.downloadedAt).toLocaleDateString('es-ES')}
              </Text>
            </View>
            <View style={s.offlineBadge}>
              <Ionicons name="phone-portrait-outline" size={13} color={M.accent} />
            </View>
            <TouchableOpacity onPress={() => remove(d)} hitSlop={10} style={{ padding: 8 }}>
              <Ionicons name="trash-outline" size={17} color={M.muted} />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <MiniPlayer />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  quota: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    margin: 16, padding: 14, borderRadius: 12,
    backgroundColor: 'rgba(0,200,160,0.1)', borderWidth: 1, borderColor: 'rgba(0,200,160,0.25)',
  },
  quotaText: { color: M.accent, fontSize: 12, fontWeight: '600', flex: 1 },
  noSub: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    margin: 16, padding: 14, borderRadius: 12,
    backgroundColor: 'rgba(245,185,66,0.08)', borderWidth: 1, borderColor: 'rgba(245,185,66,0.25)',
  },
  noSubText: { color: M.gold, fontSize: 12, fontWeight: '600', flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  rowTitle: { color: M.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: M.muted, fontSize: 12, marginTop: 2 },
  offlineBadge: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,200,160,0.12)',
    alignItems: 'center', justifyContent: 'center', marginRight: 4,
  },
});