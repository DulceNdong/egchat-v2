import React from 'react';
import { Stack, router } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MusicPlayerProvider } from '../../src/musica/playerContext';
import { M } from '../../src/musica/components';

export default function EgMusicaLayout() {
  return (
    <MusicPlayerProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: M.bg },
          headerTintColor: M.text,
          headerTitleStyle: { fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: M.bg },
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 4, padding: 6 }} hitSlop={8}>
              <Ionicons name="arrow-back" size={22} color={M.text} />
            </TouchableOpacity>
          ),
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="player" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="artist" options={{ title: 'Artista' }} />
        <Stack.Screen name="artist-register" options={{ title: 'Registro de Artista' }} />
        <Stack.Screen name="artist-dashboard" options={{ title: 'Mi Panel de Artista' }} />
        <Stack.Screen name="upload" options={{ title: 'Subir Canción' }} />
        <Stack.Screen name="plans" options={{ title: 'Planes EG Música' }} />
        <Stack.Screen name="playlists" options={{ title: 'Mis Playlists' }} />
        <Stack.Screen name="playlist-detail" options={{ title: 'Playlist' }} />
        <Stack.Screen name="search" options={{ title: 'Buscar' }} />
        <Stack.Screen name="downloads" options={{ title: 'Mis Descargas' }} />
      </Stack>
    </MusicPlayerProvider>
  );
}
