// EG MÚSICA — playlists propias del usuario.
import React, { useCallback, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, TextInput,
  Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { toast } from '../../src/components/Toast';
import * as api from '../../src/musica/api';
import { M, EmptyState, MiniPlayer } from '../../src/musica/components';
import type { MusicaPlaylist } from '../../src/musica/types';

export default function EgMusicaPlaylists() {
  const [playlists, setPlaylists] = useState<MusicaPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [createVisible, setCreateVisible] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.getPlaylists();
      setPlaylists(r.playlists);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron cargar las playlists');
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const create = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    try {
      const { playlist } = await api.createPlaylist(n);
      setCreateVisible(false);
      setName('');
      router.push({ pathname: '/eg-musica/playlist-detail', params: { id: playlist.id } });
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo crear la playlist');
    } finally { setBusy(false); }
  };

  const remove = (pl: MusicaPlaylist) => {
    Alert.alert('Eliminar playlist', `«${pl.name}» y su lista de canciones se eliminarán.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deletePlaylist(pl.id);
            void load();
          } catch (e: any) {
            toast.error(e?.message || 'No se pudo eliminar');
          }
        },
      },
    ]);
  };

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.newBtn} onPress={() => { setName(''); setCreateVisible(true); }} activeOpacity={0.8}>
          <View style={s.newIcon}><Ionicons name="add" size={22} color={M.accent} /></View>
          <Text style={s.newText}>Nueva playlist</Text>
        </TouchableOpacity>

        {loading && <ActivityIndicator color={M.accent} style={{ marginTop: 30 }} />}

        {!loading && !playlists.length && (
          <EmptyState
            icon="list-outline"
            title="Aún no tienes playlists"
            sub="Crea una y añade canciones desde el reproductor (botón ⋯ → Playlist)."
          />
        )}

        {playlists.map((pl) => (
          <TouchableOpacity
            key={pl.id}
            style={s.row}
            onPress={() => router.push({ pathname: '/eg-musica/playlist-detail', params: { id: pl.id } })}
            activeOpacity={0.7}
          >
            <View style={s.rowIcon}><Ionicons name="musical-notes" size={20} color={M.accent} /></View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.rowTitle} numberOfLines={1}>{pl.name}</Text>
              <Text style={s.rowSub}>{pl.track_count || 0} canciones</Text>
            </View>
            <TouchableOpacity onPress={() => remove(pl)} hitSlop={10} style={{ padding: 8 }}>
              <Ionicons name="trash-outline" size={17} color={M.muted} />
            </TouchableOpacity>
            <Ionicons name="chevron-forward" size={16} color={M.muted} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      <MiniPlayer />

      <Modal visible={createVisible} transparent animationType="fade" onRequestClose={() => setCreateVisible(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Nueva playlist</Text>
            <TextInput
              style={s.modalInput}
              placeholder="Nombre de la playlist"
              placeholderTextColor={M.muted}
              value={name}
              onChangeText={setName}
              maxLength={80}
              autoFocus
            />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setCreateVisible(false)}>
                <Text style={s.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalOk, (!name.trim() || busy) && { opacity: 0.5 }]}
                onPress={create}
                disabled={!name.trim() || busy}
              >
                {busy ? <ActivityIndicator color="#04121C" size="small" /> : <Text style={s.modalOkText}>Crear</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20 },
  newIcon: {
    width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(0,200,160,0.12)',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,200,160,0.3)',
  },
  newText: { color: M.text, fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 9 },
  rowIcon: {
    width: 48, height: 48, borderRadius: 12, backgroundColor: M.card,
    alignItems: 'center', justifyContent: 'center',
  },
  rowTitle: { color: M.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: M.muted, fontSize: 12, marginTop: 2 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  modalCard: { width: '100%', backgroundColor: M.surface, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: M.border },
  modalTitle: { color: M.text, fontSize: 17, fontWeight: '800', marginBottom: 14 },
  modalInput: {
    backgroundColor: M.card, borderRadius: 10, borderWidth: 1, borderColor: M.border,
    color: M.text, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  modalCancel: { paddingHorizontal: 16, paddingVertical: 10 },
  modalCancelText: { color: M.muted, fontWeight: '600', fontSize: 14 },
  modalOk: { backgroundColor: M.accent, borderRadius: 10, paddingHorizontal: 22, paddingVertical: 10 },
  modalOkText: { color: '#04121C', fontWeight: '800', fontSize: 14 },
});