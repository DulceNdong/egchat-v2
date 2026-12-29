// EG MÚSICA — subida de canción por el artista (audio + portada + metadatos).
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Image, ActivityIndicator, Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import { toast } from '../../src/components/Toast';
import * as api from '../../src/musica/api';
import { M, GENRES, fmtTime } from '../../src/musica/components';

const MAX_AUDIO = 25 * 1024 * 1024;
const MAX_COVER = 5 * 1024 * 1024;

interface Picked { uri: string; name: string; mime: string; }

export default function EgMusicaUpload() {
  const [audio, setAudio] = useState<Picked | null>(null);
  const [title, setTitle] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [explicit, setExplicit] = useState(false);
  const [cover, setCover] = useState<Picked | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const pickAudio = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if ((a.size || 0) > MAX_AUDIO) { toast.error('El audio supera 25 MB'); return; }
    setAudio({ uri: a.uri, name: a.name || `cancion_${Date.now()}.mp3`, mime: a.mimeType || 'audio/mpeg' });
    if (!title.trim()) setTitle((a.name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim());
    // Duración real del archivo para el reparto de reproducciones completas.
    try {
      const { sound, status } = await Audio.Sound.createAsync({ uri: a.uri }, { shouldPlay: false });
      if (status.isLoaded && status.durationMillis) setDuration(Math.round(status.durationMillis / 1000));
      await sound.unloadAsync();
    } catch {}
  };

  const pickCover = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if ((a.fileSize || 0) > MAX_COVER) { toast.error('La portada supera 5 MB'); return; }
    setCover({ uri: a.uri, name: a.fileName || `portada_${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg' });
  };

  const submit = async () => {
    if (!audio) { toast.error('Elige el archivo de audio'); return; }
    if (!title.trim()) { toast.error('Escribe el título de la canción'); return; }
    if (busy) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('audio', { uri: audio.uri, name: audio.name, type: audio.mime } as unknown as Blob);
      if (cover) form.append('cover', { uri: cover.uri, name: cover.name, type: cover.mime } as unknown as Blob);
      form.append('title', title.trim());
      form.append('album', album.trim());
      form.append('genre', genre);
      form.append('explicit', String(explicit));
      if (duration) form.append('duration_seconds', String(duration));
      await api.uploadTrack(form);
      toast.success('¡Canción publicada!');
      router.back();
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo subir la canción');
    } finally { setBusy(false); }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
      {/* Audio */}
      <TouchableOpacity style={s.audioBox} onPress={pickAudio} activeOpacity={0.75}>
        <Ionicons name={audio ? 'musical-note' : 'cloud-upload-outline'} size={30} color={audio ? M.accent : M.muted} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.audioTitle} numberOfLines={1}>
            {audio ? audio.name : 'Elegir archivo de audio'}
          </Text>
          <Text style={s.audioSub}>
            {audio
              ? `${audio.mime}${duration ? ` · ${fmtTime(duration)}` : ''} · toca para cambiar`
              : 'MP3, M4A, WAV, OGG o FLAC · hasta 25 MB'}
          </Text>
        </View>
        {audio && <Ionicons name="checkmark-circle" size={20} color={M.accent} />}
      </TouchableOpacity>

      <Text style={s.label}>Título *</Text>
      <TextInput
        style={s.input}
        placeholder="Nombre de la canción"
        placeholderTextColor={M.muted}
        value={title}
        onChangeText={setTitle}
        maxLength={160}
      />

      <Text style={s.label}>Álbum / EP (opcional)</Text>
      <TextInput
        style={s.input}
        placeholder="Nombre del álbum o single"
        placeholderTextColor={M.muted}
        value={album}
        onChangeText={setAlbum}
        maxLength={160}
      />

      <Text style={s.label}>Género</Text>
      <View style={s.genres}>
        {GENRES.map((g) => {
          const on = genre === g;
          return (
            <TouchableOpacity
              key={g}
              style={[s.genreChip, on && s.genreChipOn]}
              onPress={() => setGenre(on ? '' : g)}
              activeOpacity={0.75}
            >
              <Text style={[s.genreText, on && s.genreTextOn]}>{g}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.switchTitle}>Contenido explícito</Text>
          <Text style={s.switchSub}>Se marcará con una «E» junto al título</Text>
        </View>
        <Switch
          value={explicit}
          onValueChange={setExplicit}
          trackColor={{ false: M.card, true: M.accent }}
          thumbColor="#FFFFFF"
        />
      </View>

      <Text style={s.label}>Portada (opcional)</Text>
      <TouchableOpacity style={s.coverRow} onPress={pickCover} activeOpacity={0.75}>
        {cover ? (
          <Image source={{ uri: cover.uri }} style={s.coverImg} />
        ) : (
          <View style={[s.coverImg, s.coverPlaceholder]}>
            <Ionicons name="image-outline" size={24} color={M.muted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.coverTitle}>{cover ? 'Cambiar portada' : 'Elegir portada'}</Text>
          <Text style={s.coverSub}>Cuadrada · JPG, PNG o WebP · hasta 5 MB</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={M.muted} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.submit, (busy || !audio || !title.trim()) && { opacity: 0.5 }]}
        onPress={submit}
        disabled={busy || !audio || !title.trim()}
        activeOpacity={0.85}
      >
        {busy ? (
          <>
            <ActivityIndicator color="#04121C" />
            <Text style={s.submitText}>Subiendo…</Text>
          </>
        ) : (
          <>
            <Ionicons name="cloud-upload" size={18} color="#04121C" />
            <Text style={s.submitText}>Publicar canción</Text>
          </>
        )}
      </TouchableOpacity>
      <Text style={s.note}>
        Al publicar confirmas que tienes los derechos de esta música. Las regalías se pagan mensualmente a tu wallet EGPay.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  audioBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: M.surface, borderRadius: 14, borderWidth: 1, borderColor: M.border,
    borderStyle: 'dashed', padding: 16,
  },
  audioTitle: { color: M.text, fontSize: 14, fontWeight: '700' },
  audioSub: { color: M.muted, fontSize: 11, marginTop: 3 },
  label: { color: M.text, fontSize: 14, fontWeight: '700', marginTop: 20, marginBottom: 8 },
  input: {
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border,
    color: M.text, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
  },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genreChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18,
    backgroundColor: M.surface, borderWidth: 1, borderColor: M.border,
  },
  genreChipOn: { backgroundColor: 'rgba(0,200,160,0.15)', borderColor: M.accent },
  genreText: { color: M.muted, fontSize: 12, fontWeight: '600' },
  genreTextOn: { color: M.accent },
  switchRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: 20,
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border, padding: 14,
  },
  switchTitle: { color: M.text, fontSize: 14, fontWeight: '600' },
  switchSub: { color: M.muted, fontSize: 11, marginTop: 2 },
  coverRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border, padding: 12,
  },
  coverImg: { width: 64, height: 64, borderRadius: 10, backgroundColor: M.card },
  coverPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  coverTitle: { color: M.text, fontSize: 14, fontWeight: '600' },
  coverSub: { color: M.muted, fontSize: 11, marginTop: 2 },
  submit: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: M.accent, borderRadius: 14, paddingVertical: 15, marginTop: 28,
  },
  submitText: { color: '#04121C', fontWeight: '800', fontSize: 15 },
  note: { color: M.muted, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 14 },
});