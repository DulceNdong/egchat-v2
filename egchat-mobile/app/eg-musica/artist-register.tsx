// EG MÚSICA — registro de artista: nombre, bio, géneros, foto y portada.
import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Image, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { toast } from '../../src/components/Toast';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, GENRES } from '../../src/musica/components';

interface Picked { uri: string; name: string; mime: string; }

export default function EgMusicaArtistRegister() {
  const { me, refreshMe } = useMusicPlayer();
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [genres, setGenres] = useState<string[]>([]);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [cover, setCover] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me?.isArtist) router.replace('/eg-musica/artist-dashboard');
  }, [me?.isArtist]);

  const pickImage = async (target: 'photo' | 'cover') => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'photo' ? [1, 1] : [16, 9],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const picked: Picked = {
      uri: a.uri,
      name: a.fileName || `${target}_${Date.now()}.jpg`,
      mime: a.mimeType || 'image/jpeg',
    };
    if (target === 'photo') setPhoto(picked); else setCover(picked);
  };

  const toggleGenre = (g: string) => {
    setGenres((prev) => prev.includes(g)
      ? prev.filter((x) => x !== g)
      : prev.length >= 8 ? prev : [...prev, g]);
  };

  const submit = async () => {
    if (name.trim().length < 2) { toast.error('Escribe tu nombre artístico'); return; }
    if (busy) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('artist_name', name.trim());
      form.append('bio', bio.trim());
      form.append('genres', JSON.stringify(genres));
      if (photo) form.append('photo', { uri: photo.uri, name: photo.name, type: photo.mime } as unknown as Blob);
      if (cover) form.append('cover', { uri: cover.uri, name: cover.name, type: cover.mime } as unknown as Blob);
      await api.registerArtist(form);
      await refreshMe();
      toast.success('¡Perfil de artista creado!');
      router.replace('/eg-musica/artist-dashboard');
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo crear el perfil');
    } finally { setBusy(false); }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
      <Text style={s.intro}>
        Publica tu música, consigue seguidores y cobra regalías en tu wallet EGPay: el 75% de las suscripciones se reparte entre los artistas.
      </Text>

      <Text style={s.label}>Nombre artístico *</Text>
      <TextInput
        style={s.input}
        placeholder="Tu nombre de artista"
        placeholderTextColor={M.muted}
        value={name}
        onChangeText={setName}
        maxLength={80}
      />

      <Text style={s.label}>Biografía</Text>
      <TextInput
        style={[s.input, s.bioInput]}
        placeholder="Cuenta tu historia, tu estilo, tus logros…"
        placeholderTextColor={M.muted}
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={2000}
      />

      <Text style={s.label}>Géneros (hasta 8)</Text>
      <View style={s.genres}>
        {GENRES.map((g) => {
          const on = genres.includes(g);
          return (
            <TouchableOpacity
              key={g}
              style={[s.genreChip, on && s.genreChipOn]}
              onPress={() => toggleGenre(g)}
              activeOpacity={0.75}
            >
              <Text style={[s.genreText, on && s.genreTextOn]}>{g}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={s.label}>Foto de perfil</Text>
      <TouchableOpacity style={s.pickRow} onPress={() => pickImage('photo')} activeOpacity={0.75}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={s.pickPhoto} />
        ) : (
          <View style={[s.pickPhoto, s.pickPlaceholder]}>
            <Ionicons name="person-add-outline" size={22} color={M.muted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.pickTitle}>{photo ? 'Cambiar foto' : 'Elegir foto'}</Text>
          <Text style={s.pickSub}>Cuadrada · JPG, PNG o WebP</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={M.muted} />
      </TouchableOpacity>

      <Text style={s.label}>Portada del perfil</Text>
      <TouchableOpacity style={s.pickRow} onPress={() => pickImage('cover')} activeOpacity={0.75}>
        {cover ? (
          <Image source={{ uri: cover.uri }} style={s.pickCover} />
        ) : (
          <View style={[s.pickCover, s.pickPlaceholder]}>
            <Ionicons name="image-outline" size={22} color={M.muted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.pickTitle}>{cover ? 'Cambiar portada' : 'Elegir portada'}</Text>
          <Text style={s.pickSub}>Panorámica 16:9 · opcional</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={M.muted} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.submit, (busy || name.trim().length < 2) && { opacity: 0.5 }]}
        onPress={submit}
        disabled={busy || name.trim().length < 2}
        activeOpacity={0.85}
      >
        {busy ? <ActivityIndicator color="#04121C" /> : (
          <>
            <Ionicons name="mic" size={18} color="#04121C" />
            <Text style={s.submitText}>Crear mi perfil de artista</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  intro: { color: M.muted, fontSize: 13, lineHeight: 19, marginBottom: 8 },
  label: { color: M.text, fontSize: 14, fontWeight: '700', marginTop: 20, marginBottom: 8 },
  input: {
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border,
    color: M.text, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
  },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genreChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18,
    backgroundColor: M.surface, borderWidth: 1, borderColor: M.border,
  },
  genreChipOn: { backgroundColor: 'rgba(0,200,160,0.15)', borderColor: M.accent },
  genreText: { color: M.muted, fontSize: 12, fontWeight: '600' },
  genreTextOn: { color: M.accent },
  pickRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: M.surface, borderRadius: 12, borderWidth: 1, borderColor: M.border, padding: 12,
  },
  pickPhoto: { width: 56, height: 56, borderRadius: 28, backgroundColor: M.card },
  pickCover: { width: 88, height: 50, borderRadius: 8, backgroundColor: M.card },
  pickPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  pickTitle: { color: M.text, fontSize: 14, fontWeight: '600' },
  pickSub: { color: M.muted, fontSize: 11, marginTop: 2 },
  submit: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: M.accent, borderRadius: 14, paddingVertical: 15, marginTop: 28,
  },
  submitText: { color: '#04121C', fontWeight: '800', fontSize: 15 },
});